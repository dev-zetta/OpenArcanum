// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Source world and retail PRO/scripts. Private data is supplied locally.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const job = () => new Promise<void>(resolve => setImmediate(resolve))
const canonical = (v: any): any =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map(k => [k, canonical(v[k])]),
        )
      : v
const sections = (v: any) =>
  Object.fromEntries(
    Object.keys(v)
      .filter(k => k !== 'savedAt')
      .sort()
      .map(k => [
        k,
        crypto
          .createHash('sha256')
          .update(JSON.stringify(canonical(v[k])))
          .digest('hex'),
      ]),
  )
const failure = (e: unknown): unknown =>
  e instanceof Error
    ? { message: e.message, stack: e.stack, ...(e.cause ? { cause: failure(e.cause) } : {}) }
    : String(e)
// Rewinding a committed birth intentionally retains its non-executable lifetime.
// Existing rows and links must still restore exactly; stale handles cannot be reused.
function assertRestoredWithRetiredBirths(
  saved: any,
  restored: any,
  key: string,
  future: readonly any[],
  references: any,
): void {
  const a = sections(restored),
    b = sections(saved)
  for (const key of Object.keys(b))
    if (key !== 'objectReferences' && key !== 'sourceGroundOrder') assert.equal(a[key], b[key], key)
  const before = saved.objectReferences,
    after = restored.objectReferences,
    oldKeys = new Set(before.rows.map((r: any) => r.key))
  assert.deepEqual(
    after.rows.filter((r: any) => oldKeys.has(r.key)),
    before.rows,
  )
  const extra = after.rows.filter((r: any) => !oldKeys.has(r.key))
  assert.equal(extra.length, future.length)
  assert.ok(extra.some((r: any) => r.key === key))
  assert.deepEqual(extra.map((r: any) => r.key).sort(), future.map((r: any) => r.key).sort())
  for (const row of extra) {
    const previous = future.find((r: any) => r.key === row.key)
    assert.ok(previous)
    for (const k of ['memberKey', 'originKind', 'originKey', 'mapId', 'type', 'typeId', 'prototypeId'])
      assert.equal(row[k], previous[k], k)
    assert.equal(row.sourceRowKey, null)
    assert.equal(row.active, false)
    assert.equal(references.resolve(row.handle), null)
    assert.ok(row.incarnation >= before.nextIncarnation)
    assert.ok(row.incarnation > previous.incarnation)
    assert.notDeepEqual(row.handle, previous.handle)
  }
  assert.equal(after.nextIncarnation, Math.max(...extra.map((r: any) => r.incarnation)) + 1)
  const omit = (v: any, keys: string[]) => Object.fromEntries(Object.entries(v).filter(([k]) => !keys.includes(k)))
  assert.deepEqual(omit(after, ['rows', 'pool', 'nextIncarnation']), omit(before, ['rows', 'pool', 'nextIncarnation']))
  assert.deepEqual(after.pool.headers.slice(0, before.pool.headers.length), before.pool.headers)
  assert.equal(after.pool.headers.length, before.pool.headers.length + extra.length)
  assert.equal(after.pool.liveCount, before.pool.liveCount + extra.length)
  assert.ok(after.pool.nextGeneration > before.pool.nextGeneration)
  assert.deepEqual(
    omit(after.pool, ['headers', 'liveCount', 'nextGeneration']),
    omit(before.pool, ['headers', 'liveCount', 'nextGeneration']),
  )
  const ground = restored.sourceGroundOrder,
    oldGround = saved.sourceGroundOrder
  assert.deepEqual(omit(ground, ['rows']), omit(oldGround, ['rows']))
  assert.deepEqual(
    ground.rows.filter((r: any) => oldKeys.has(r.key)),
    oldGround.rows,
  )
  assert.deepEqual(
    ground.rows.filter((r: any) => !oldKeys.has(r.key)),
    extra.map((row: any) => ({
      key: row.key,
      sourceRowKey: null,
      incarnation: row.incarnation,
      handle: row.handle,
      active: false,
      pose: null,
      screenOffset: null,
      ordering: null,
    })),
  )
}
test('retail technical manuals run original Insert/Remove/Use through genuine Source inventory and restore', {
  skip: process.env.OPENARCANUM_SOURCE_MANUALS !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual Source PC16086, original manual PROs/ART, original30017/30018/2913..2920 scripts, native inventory/speed owners and owner-private inventory/book presentations. Birth-only original prototypes; no recovered placed manual MOB, learned-degree purchase, NPC manuals, other effect families or Wine parity claimed.',
    },
    diagnostics: string[] = [],
    presentations: any[] = []
  let server: any, client: any
  try {
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_MANUAL_API!)),
      data = path.resolve(process.env.OPENARCANUM_SOURCE_MANUAL_DATA!),
      manifest = path.resolve(process.env.OPENARCANUM_SOURCE_MANUAL_SCRIPTS!),
      input = process.env.OPENARCANUM_SOURCE_MANUAL_CHECKPOINT
    server = api.createAuthorityServer({
      dataPath: data,
      scriptManifestPath: manifest,
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: {
        profile: 'declared-source-native-combat-v1',
        actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
      },
    })
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    client = new api.AuthorityClient(
      { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
      {
        onSnapshot() {},
        onError(e: unknown) {
          diagnostics.push(String(e))
        },
        onPresentation(event: any) {
          presentations.push(event)
        },
      },
    )
    await client.start()
    assert.equal((await client.pause('0')).ok, true)
    await job()
    const engine = server.scripts.engine,
      commit = (tx: any) => {
        tx.commit()
        tx.flushEffects()
        server.publish()
      }
    const current = () => server.createCheckpoint(),
      inventory = async () => {
        const r = await client.inventory('0')
        assert.equal(r.ok, true, JSON.stringify(r))
        assert.ok(r.result.expertise)
        return r.result
      }
    const mutate = async (fn: () => Promise<any>) => {
      assert.equal((await client.resume('0')).ok, true)
      const r = await fn()
      assert.equal(r.ok, true, JSON.stringify(r))
      assert.equal((await client.pause('0')).ok, true)
      await job()
      return r
    }
    const count = Number(
      process.env.OPENARCANUM_SOURCE_MANUAL_COUNT ?? (process.env.OPENARCANUM_SOURCE_MANUAL_QUICK === '1' ? 1 : 8),
    )
    assert.ok(Number.isInteger(count) && count >= 1 && count <= 8)
    const ids: string[] = [],
      specs = [
        [15188, 169, 1],
        [15189, 171, 3],
        [15190, 168, 0],
        [15191, 170, 2],
        [15192, 175, 7],
        [15193, 173, 5],
        [15194, 174, 6],
        [15195, 172, 4],
      ].slice(0, count)
    const expected = Array(8).fill(0)
    for (const spec of specs) expected[spec[2]!] = 8
    report.verifiedManualCount = specs.length
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(current()), sections(saved))
      report.freshRestoreSections = 54
      for (const [basic] of specs) {
        const born = saved.originalItems.births.find((row: any) => row.basicPrototypeId === basic)
        assert.ok(born)
        ids.push(born.id)
      }
      assert.deepEqual((await inventory()).expertise.values, expected)
      report.freshExpertisePreserved = true
    } else {
      const at = [server.player.base.location.x, server.player.base.location.y]
      for (const [basic, effect, discipline] of specs) {
        let id = ''
        commit(
          engine.prepareDraft((draft: any) => {
            id = server.itemBirths.create(basic, 'Arcanum1-024-fixed', at, draft)
          }),
        )
        await job()
        ids.push(id)
        assert.equal(engine.peekBinding(id + '#21').scriptId, 'arcanum:30017')
        assert.equal(engine.peekBinding(id + '#28').scriptId, 'arcanum:30018')
        assert.equal(engine.peekBinding(id + '#21').counters[1], effect)
        const before = sections(current())
        await job()
        assert.throws(
          () =>
            engine.prepareDraft((draft: any) => {
              draft.invoke({
                scriptId: 'arcanum:30017',
                attachmentId: id + '#21',
                attachmentPoint: 21,
                attacheeId: id,
                triggererId: '0',
                playerId: '0',
              })
              throw Error('owned late manual fault')
            }),
          /owned late manual fault/,
        )
        assert.deepEqual(sections(current()), before)
        await job()
        await mutate(() => client.pickup('0', id, server.revision))
        const held = await inventory(),
          item = held.items.find((r: any) => r.id === id)
        assert.equal(item.use.profile, 'original-manual-use-v1')
        assert.equal(held.expertise.values[discipline!], 8)
        assert.equal(engine.peekBinding(id + '#21').counters[0], 8)
        assert.equal(current().originalExpertiseEffects.effects.filter((r: any) => r.id === effect).length, 8)
        await job()
        const oldEvents = presentations.length,
          used = await mutate(() => client.useItem('0', id, '0', server.revision))
        assert.equal(used.result.defaultAction, 'run')
        assert.equal(Object.hasOwn(used.result, 'document'), false)
        const book = presentations.slice(oldEvents).find(e => e.type === 'written')
        assert.ok(book)
        assert.equal(book.targetId, '0')
        assert.equal(book.document.kind, 'book')
        assert.ok(book.document.startLine > 0)
      }
      report.allEightPublicPickupAndRead = specs.length === 8
      report.allOriginalHeadersRetained = true
      report.nativeInsertFaultsRolledBack54Sections = specs.length
    }
    const held = await inventory()
    assert.deepEqual(held.expertise.values, expected)
    assert.equal(api.readPrivateExpertise(held.expertise).values.length, 8)
    let saved = current()
    await job()
    assert.equal(saved.version, 81)
    assert.equal(saved.originalExpertiseEffects.effects.length, specs.length * 8)
    assert.equal(Object.keys(sections(saved)).length, 54)
    for (const [basic, effect] of specs) {
      assert.equal(
        saved.originalItems.births.some((r: any) => r.basicPrototypeId === basic),
        true,
      )
      let count = -1
      commit(
        engine.prepareDraft((draft: any) => {
          count = api.readAuthorityResourceSourceEffectCount(server.resources, server.player, effect, draft)
        }),
      )
      await job()
      assert.equal(count, 8)
    }
    report.canonicalEffectCounts = true
    const bad = structuredClone(saved)
    bad.originalExpertiseEffects.sourceIdentity = '0'.repeat(64)
    assert.throws(() => server.validateCheckpoint(bad))
    assert.deepEqual(sections(current()), sections(saved))
    await job()
    const wrongRule = structuredClone(saved)
    wrongRule.originalExpertiseEffects.effects[0].id = 77
    assert.throws(() => server.validateCheckpoint(wrongRule))
    assert.deepEqual(sections(current()), sections(saved))
    await job()
    report.forgedSourcesAndUnsupportedEffectsRefused = true
    if (!input) {
      await mutate(() => client.buyAttribute('0', 'intelligence', server.revision))
      assert.equal(current().character.attributes.intelligence, 9)
      await job()
      const at = [server.player.base.location.x, server.player.base.location.y]
      let extra = ''
      commit(
        engine.prepareDraft((draft: any) => {
          extra = server.itemBirths.create(15188, 'Arcanum1-024-fixed', at, draft)
        }),
      )
      await job()
      await mutate(() => client.pickup('0', extra, server.revision))
      assert.equal((await inventory()).expertise.values[1], 17)
      assert.equal(engine.peekBinding(ids[0] + '#21').counters[0], 8)
      assert.equal(engine.peekBinding(extra + '#21').counters[0], 9)
      await mutate(() => client.drop('0', ids[0], server.revision))
      assert.equal((await inventory()).expertise.values[1], 9)
      await mutate(() => client.drop('0', extra, server.revision))
      assert.equal((await inventory()).expertise.values[1], 0)
      const savedKeys = new Set(saved.objectReferences.rows.map((r: any) => r.key)),
        future = current().objectReferences.rows.filter((r: any) => !savedKeys.has(r.key))
      assert.ok(future.length > 0 && future.length <= 8)
      const extraEntity = server.ownership.itemView(extra).entity,
        extraReference = future.find((r: any) => server.liveReferences.resolve(r.handle)?.entity === extraEntity)
      assert.ok(extraReference)
      report.futureBirthsBeforeRewind = future.map((r: any) => ({
        key: r.key,
        originKind: r.originKind,
        type: r.type,
        prototypeId: r.prototypeId,
      }))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      server.assertHealthyWorld()
      const restored = current()
      assertRestoredWithRetiredBirths(saved, restored, extraReference.key, future, server.liveReferences)
      saved = restored
      await job()
      report.retiredFutureManualIsInactiveAndUnlinked = true
      report.publicIntelligencePurchaseAndStacking = true
      report.removalUsesSavedIntelligence = true
    }
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]!,
        discipline = specs[i]![2]!
      await mutate(() => client.drop('0', id, server.revision))
      const view = await inventory()
      assert.equal(view.expertise.values[discipline], 0)
    }
    assert.deepEqual((await inventory()).expertise.values, Array(8).fill(0))
    assert.equal(current().originalExpertiseEffects.effects.length, 0)
    await job()
    report.allEightOriginalRemoveHooks = specs.length === 8
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    server.assertHealthyWorld()
    assert.deepEqual(sections(current()), sections(saved))
    await job()
    assert.deepEqual((await inventory()).expertise.values, expected)
    report.sameServerRestoreSections = 54
    assert.deepEqual(diagnostics, [])
    report.completed = true
    report.versions = { world: 81, protocol: api.AUTHORITY_PROTOCOL_VERSION, rules: api.CHECKPOINT_RULES_VERSION }
    report.ids = ids
    if (process.env.OPENARCANUM_SOURCE_MANUAL_REPORT) {
      report.checkpoint = process.env.OPENARCANUM_SOURCE_MANUAL_REPORT.replace(/\.json$/, '.checkpoint.json')
      fs.writeFileSync(report.checkpoint, JSON.stringify(current(), null, 2) + '\n', { flag: 'wx' })
    }
  } catch (e) {
    report.error = failure(e)
    throw e
  } finally {
    client?.close()
    let cleanup: unknown
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      report.cleanTeardown = true
    } catch (e) {
      cleanup = e
      report.cleanupError = failure(e)
    }
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_MANUAL_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_MANUAL_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
    if (cleanup && !report.error) throw cleanup
  }
})
