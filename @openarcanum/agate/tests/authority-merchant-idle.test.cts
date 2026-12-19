// SPDX-License-Identifier: GPL-3.0-or-later
// Real AuthorityServer simulation/publication over owned native source bytes.
// Loader/socket/retail source-B admission is covered by the separate witness.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path'),
  Module = require('node:module')
const { originalStockRefreshFixture } =
  require('./fixtures/authority-stock-refresh.cts') as import('./fixtures/authority-stock-refresh.cts').OwnedStockRefreshFixture
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {AuthorityServer} from './server/authority/AuthorityServer';
    export {default as AuthorityOriginalNpcAi} from './server/authority/AuthorityOriginalNpcAi';
    export {default as AuthorityAi} from './server/authority/AuthorityAi';
    export {default as AuthorityCombat} from './server/authority/AuthorityCombat';
    export {default as OriginalCalendar, loadOriginalCalendar} from './server/authority/OriginalCalendar';
    export {default as AuthorityOriginalMerchants} from './server/authority/AuthorityOriginalMerchants';
    export {default as AuthorityOriginalStockRefresh} from './server/authority/AuthorityOriginalStockRefresh';
    export {default as AuthorityOriginalStockGeneration} from './server/authority/AuthorityOriginalStockGeneration';
    export {default as OriginalMerchantInventoryHost} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/authority/AuthorityWorldScope'; export * from './shared/scripting/ScriptApi';
    export * from './shared/trade/Merchant';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts'; export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths';
    export {default as OriginalConversationState} from './server/authority/OriginalConversationState';
    export {default as CharacterProgression} from './server/authority/CharacterProgression';
    export * as objects from '@openarcanum/original-formats/maps/OriginalObject';
    export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';
    export * as socialRuntime from './server/dialogue/OriginalSocialCatalog';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-merchant.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

async function fixture(t: import('node:test').TestContext, boundHeartbeat = false) {
  const f = await originalStockRefreshFixture(api, { near: true, born: false })
  const server = new api.AuthorityServer({ dataPath: path.resolve(__dirname, '../../..'), mapId: 'Owned', tickMs: 100 })
  // Install the same real world-owned services as loadWorld. The fixture owns
  // its native source census; this test does not bypass any service validators.
  Object.assign(server, {
    map: f.map,
    player: f.actor,
    scripts: f.scripts,
    ownership: f.ownership,
    npcBirths: f.npcBirths,
    originalSocial: f.social,
    progression: f.progression,
    gold: f.gold,
    itemBirths: f.itemBirths,
    stockRefresh: f.due,
  })
  server.maps.set('Owned', f.map)
  server.ai = new api.AuthorityAi(f.map, null)
  server.ais.set('Owned', server.ai)
  server.combat = new api.AuthorityCombat(f.map, f.actor, f.progression, null, null, {})
  const bytes = Buffer.from('{4}{1885}\n{5}{15}\n'),
    { createHash } = require('node:crypto') as typeof import('node:crypto')
  const content = await api.loadOriginalCalendar(
    {
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: 'rules/gameinit.mes',
      source: { path: 'owned/gameinit.mes', sha256: createHash('sha256').update(bytes).digest('hex') },
    },
    {
      async readBytes() {
        return bytes
      },
    },
  )
  server.calendar = new api.OriginalCalendar(content)
  const nativeAi = new api.AuthorityOriginalNpcAi({
    content: f.generator,
    map: f.map,
    player: f.actor,
    scripts: f.scripts,
    calendar: server.calendar,
    ownership: f.ownership,
    sourceCatalog: f.socialCatalog,
    lifecycle: (entity: any) => ({
      dead: !server.combat.alive(entity.sourcePath),
      unconscious: false,
      dialogue: Reflect.get(server, 'activeConversation')?.targetId === entity.sourcePath,
      busy: server.combat.isBusy(entity.sourcePath),
      turnBased: false,
    }),
    hasNavigation: () => false,
    hasFollowers: (entity: any) =>
      f.social.party
        .snapshot()
        .members.some(
          (row: any) => row.leaderId === entity.sourcePath || (row.id === entity.sourcePath && row.leaderId !== null),
        ),
    critterFlags2: (entity: any) =>
      f.social.readFlags(entity === f.actor ? entity.id : entity.sourcePath).critterFlags2,
    readNpcFlags: (graph: any, draft: any) => f.social.readFlags(graph.npc.sourcePath, draft).npcFlags,
    stageNpcFlags: (graph: any, before: number, after: number, draft: any) =>
      f.social.stageNativeAiFlags(graph.npc.sourcePath, before, after, draft),
    pcReaction: (graph: any) => f.social.generatedNpcReaction(graph.npc.sourcePath),
    copiedInventory: (graph: any, draft: any) => f.host.assertCopiedInventory(graph, draft),
  })
  // Set the authored fixture's native AI before its first retained birth, so
  // every callback uses the real kernel, adapter, script draft and social flags.
  Reflect.get(f.npcBirths, 'options').originalAi = nativeAi
  const context = (clockGameMs: number) => ({
    clockGameMs,
    nearestDistance: 1,
    day: server.calendar.isDay(),
    generatorDisabled: false,
    sourceRect: { x: 0, y: 0, width: 3, height: 4 },
    viewports: [],
    visibility: 'approved-interest-regions-v1',
  })
  Reflect.set(server, 'generatorContext', context)
  f.engine.prepareAdvance(250).commit()
  const advance = server.calendar.prepareAdvance(f.engine.clockMs)
  advance.apply()
  advance.publish()
  advance.discard()
  assert.equal(f.npcBirths.tick(context(f.engine.clockMs)), true)
  const bornId = f.npcBirths.projection().objects[0].id,
    npc = f.manager.entities.get(bornId),
    socket = {}
  assert.ok(npc && npc !== f.entities.get(f.content.sourceNpcId), 'real retained copied merchant')
  let hookDelta = 0,
    hookCalls = 0
  if (boundHeartbeat) {
    const delegate = f.engine.resolver.resolve.bind(f.engine.resolver)
    f.engine.resolver.resolve = (id: string) =>
      id === 'owned:merchant-gold-heartbeat'
        ? api.defineScript({
            id,
            name: 'Owned Gold-only heartbeat',
            realm: 'server',
            entryPoints: {
              0(ctx: any) {
                hookCalls++
                ctx.game.adjustGold(ctx.attachee, hookDelta)
              },
            },
          })
        : delegate(id)
    f.engine.registerAttachment(`${bornId}#19`, { scriptId: 'owned:merchant-gold-heartbeat' })
    // Warm its empty declared data once so the later Gold-only invocation can
    // be proved to leave every ScriptEngine field except the clock unchanged.
    const warm = f.engine.prepare({
      scriptId: 'owned:merchant-gold-heartbeat',
      attachmentId: `${bornId}#19`,
      attachmentPoint: 19,
      attacheeId: bornId,
      triggererId: bornId,
      playerId: '0',
    })
    warm.commit()
    warm.flushEffects()
    hookCalls = 0
  } else assert.equal(f.engine.binding(`${bornId}#19`)?.scriptId ?? null, null)
  const merchants = new api.AuthorityOriginalMerchants({
    player: f.actor,
    stockId: f.content.stockId,
    ownership: f.ownership,
    gold: f.gold,
    inventory: f.host,
    refresh: f.due,
    social: f.social,
    scripts: f.scripts,
    mapEpoch: () => server.mapEpoch,
    leaderId: (id: string) => f.social.leaderId(id),
    pcLeaderId: (id: string) => f.social.pcLeaderId(id),
    itemLabel: (id: string) => id,
  })
  Reflect.set(server, 'merchants', merchants)
  let page: any,
    closeCalls = 0
  const opening = f.engine.prepareDraft((draft: any) => {
    const effects = f.social.draft(f.actor, draft)
    try {
      effects.begin(bornId)
      page = merchants.open(socket, f.actor, npc, 'Owned source merchant', draft, () => {
        closeCalls++
        effects.close(bornId)
      })
      for (const participant of effects.prepare()) draft.enlist(participant)
    } catch (error) {
      effects.discard()
      throw error
    }
  })
  opening.commit()
  opening.flushEffects()
  server.publish()
  merchants.recordRevision(server.revision)
  assert.equal(page.closed, false)
  assert.equal(page.targetId, bornId)
  assert.equal(closeCalls, 1)
  server.scriptTickAt = 0
  t.after(async () => {
    await server.stop()
  })
  return {
    ...f,
    server,
    npc,
    bornId,
    merchants,
    socket,
    page,
    hookCalls: () => hookCalls,
    enableGoldHook: () => {
      hookDelta = -1
    },
  }
}

function scriptWithoutClock(f: any): string {
  const saved = f.engine.snapshot()
  // This is a bounded, cycle-free ScriptSnapshot, never a pooled object graph.
  assert.ok(Object.keys(saved.attachments).length < 128 && saved.scheduled.length < 8)
  return JSON.stringify({ ...saved, clockMs: 0 })
}

test('real server idle simulation preserves an open private merchant through several near native AI deadlines', async t => {
  const f = await fixture(t),
    revision = f.server.revision,
    mutationRevision = f.server.mutationRevision,
    rng = f.engine.snapshot().rng,
    money = f.gold.amount(f.bornId),
    stock = f.ownership.ownedEntries(f.content.stockId).map((row: any) => row.id),
    script = scriptWithoutClock(f),
    initialClock = f.engine.clockMs
  for (let tick = 1; tick <= 5; tick++) {
    f.server.advanceSimulation(tick * 100)
    assert.equal(f.server.stopped, false)
    assert.equal(f.merchants.active?.targetId, f.bornId)
    assert.equal(f.server.revision, revision)
    assert.equal(f.server.mutationRevision, mutationRevision)
    assert.equal(f.npcBirths.snapshot().retained[0].ai.callbacks, tick)
    assert.equal(f.gold.amount(f.bornId), money)
    assert.equal(f.engine.snapshot().rng, rng)
    assert.equal(scriptWithoutClock(f), script)
  }
  assert.equal(f.engine.clockMs, initialClock + 4000)
  assert.equal(f.server.calendar.snapshot().clockGameMs, f.engine.clockMs)
  assert.deepEqual(
    f.ownership.ownedEntries(f.content.stockId).map((row: any) => row.id),
    stock,
  )
  assert.equal(f.server.lastCommand === null, true, 'private page never enters the public command record')
  const closed = f.merchants.close(f.socket, f.actor, f.bornId, f.page.sessionId)
  assert.equal(closed.closed, true)
  assert.equal(f.merchants.active === null, true, 'exact close retires the lease')
})

test('real server bound Gold-only heartbeat retires merchant even when script state, RNG and NPC flags are unchanged', async t => {
  const f = await fixture(t, true),
    revision = f.server.mutationRevision,
    money = f.gold.amount(f.bornId),
    pcMoney = f.gold.amount('0'),
    flags = f.social.readFlags(f.bornId).npcFlags,
    script = scriptWithoutClock(f),
    rng = f.engine.snapshot().rng
  f.enableGoldHook()
  f.server.advanceSimulation(100)
  assert.equal(f.server.stopped, false)
  assert.equal(f.hookCalls(), 1)
  assert.equal(f.merchants.active === null, true, 'Gold heartbeat retires the lease')
  assert.ok(f.server.mutationRevision > revision)
  assert.equal(f.npcBirths.snapshot().retained[0].ai.callbacks, 1)
  assert.equal(f.gold.amount(f.bornId), money - 1)
  assert.equal(f.gold.amount('0'), pcMoney)
  assert.equal(f.social.readFlags(f.bornId).npcFlags, flags)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.equal(
    scriptWithoutClock(f),
    script,
    'native Gold participant is a mutation despite an identical script candidate',
  )
  assert.equal(f.server.lastCommand === null, true)
})

test('real retained NPC AI uses its saved birth deadline and recurs through the actual server adapter', async t => {
  const f = await fixture(t, true),
    initialClock = f.engine.clockMs,
    money = f.gold.amount(f.bornId),
    registry = f.manager.entities,
    size = registry.size
  const retained = () => {
    const saved = f.npcBirths.snapshot()
    assert.equal(saved.version, 4)
    assert.equal(saved.retained.length, 1)
    const row = saved.retained.find((value: any) => value.birth.id === f.bornId)
    assert.ok(row?.active && row.ai, 'actual retained birth owns its native AI image')
    assert.equal(row.ai.objectId, f.bornId)
    assert.equal(row.ai.sourceId, row.birth.sourceId)
    assert.equal(row.ai.version, 2)
    assert.equal(row.ai.profile, 'source-gaylin79-330-66')
    assert.deepEqual(Object.keys(row.ai).sort(), [
      'callbacks',
      'clockGameMs',
      'contentIdentity',
      'nextDueGameMs',
      'objectId',
      'profile',
      'sourceId',
      'version',
    ])
    return row
  }
  const initial = retained()
  assert.equal(initial.ai.callbacks, 0)
  assert.equal(f.hookCalls(), 0)
  assert.equal(initial.ai.clockGameMs, initial.birth.createdAtGameMs)
  assert.equal(initial.ai.nextDueGameMs, initial.birth.initialAiDueGameMs)
  assert.equal(initialClock, initial.birth.createdAtGameMs)
  assert.ok(initial.ai.nextDueGameMs - initialClock >= 250 && initial.ai.nextDueGameMs - initialClock <= 5000)
  let acceptedAt = Reflect.get(f.server, 'scriptTickAt') as number
  const advanceTo = (target: number) => {
    assert.ok(Number.isSafeInteger(target) && target >= f.engine.clockMs)
    for (let frame = 0; f.engine.clockMs < target; frame++) {
      assert.ok(frame < 4, 'saved native deadline fits the original 5000 game-ms maximum')
      const deltaGameMs = Math.min(2000, target - f.engine.clockMs)
      // This unchanged fixture uses the ordinary ScriptEngine clock, whose
      // accepted fractional real timestamps are scaled and rounded once.
      acceptedAt += deltaGameMs / 8
      const expected = f.engine.clockMs + deltaGameMs
      f.server.advanceSimulation(acceptedAt)
      assert.equal(f.server.stopped, false)
      assert.equal(f.scripts.fault === null, true)
      assert.equal(f.engine.clockMs, expected)
      assert.equal(f.server.calendar.snapshot().clockGameMs, expected)
      assert.equal(f.manager.entities === registry, true, 'same actual registry')
      assert.equal(registry.size, size)
      assert.equal(registry.get(f.bornId) === f.npc, true, 'same retained allocation')
    }
  }
  const firstDue = initial.ai.nextDueGameMs
  advanceTo(firstDue - 1)
  assert.equal(retained().ai.callbacks, 0)
  assert.equal(f.hookCalls(), 0)
  advanceTo(firstDue)
  const first = retained()
  assert.equal(first.ai.callbacks, 1)
  assert.equal(first.ai.clockGameMs, firstDue)
  assert.equal(f.hookCalls(), 1, 'actual bound Heartbeat19 ran through the world adapter')
  assert.ok(first.ai.nextDueGameMs - firstDue >= 250 && first.ai.nextDueGameMs - firstDue <= 5000)
  f.server.advanceSimulation(acceptedAt)
  assert.equal(f.server.stopped, false)
  assert.equal(retained().ai.callbacks, 1)
  assert.equal(f.hookCalls(), 1)
  advanceTo(first.ai.nextDueGameMs - 1)
  assert.equal(retained().ai.callbacks, 1)
  assert.equal(f.hookCalls(), 1)
  advanceTo(first.ai.nextDueGameMs)
  const second = retained()
  assert.equal(second.ai.callbacks, 2)
  assert.equal(second.ai.clockGameMs, first.ai.nextDueGameMs)
  assert.equal(f.hookCalls(), 2)
  assert.equal(f.gold.amount(f.bornId), money, 'real heartbeat kept its declared zero Gold delta')
  assert.ok(
    second.ai.nextDueGameMs - second.ai.clockGameMs >= 250 && second.ai.nextDueGameMs - second.ai.clockGameMs <= 5000,
  )
})
