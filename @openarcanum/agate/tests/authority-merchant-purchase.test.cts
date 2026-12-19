// SPDX-License-Identifier: GPL-3.0-or-later
// Actual authority/NPC/social/Gold/ownership services over owned native source
// bytes. Retail source-B/wire/render admission is verified separately.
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
      contents: `export {AuthorityServer, PROTOCOL_VERSION} from './server/authority/AuthorityServer';
    export {default as AuthorityAi} from './server/authority/AuthorityAi';
    export {default as AuthorityCritterTerrainState} from './server/authority/AuthorityCritterTerrainState';
    export {default as AuthorityResources} from './server/authority/AuthorityResources';
    export {nativeItemTemplateDeclaration} from './server/authority/AuthorityNativeItemPublication';
    export * from './server/trade/OriginalBarterRules';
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
      sourcefile: 'owned-authority-merchant-purchase.ts',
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

/** These are bounded JSON snapshots, never ECS/entity/Map graphs. */
function state(f: any): string {
  const saved = f.state(),
    social = f.social.snapshot()
  assert.ok(
    saved.ownership.items.length < 256 &&
      saved.ownership.owners.length < 128 &&
      saved.scripts.scheduled.length < 8 &&
      social.flags.length < 128,
  )
  const value = JSON.stringify({ ...saved, social })
  assert.ok(value.length < 256000, 'owned transaction snapshot is bounded')
  return value
}
function offers(page: any): { offerId: string; itemId: string; price: number }[] {
  assert.equal(page.closed, false)
  assert.ok(Array.isArray(page.offers) && page.offers.length <= 27)
  return page.offers
}

function nativeCheckpoint(f: any) {
  return {
    ...f.state(),
    npcBirths: f.npcBirths.snapshot(),
    authorityScripts: f.scripts.snapshot(),
    social: f.social.snapshot(),
  }
}

/** Match the real authority's NPC -> item -> Gold candidate lineage and
 * participant ordering. The old generation-only fixture restore predates lazy
 * NPC currency and cannot authorize its recipient through a fabricated Map. */
function prepareNativeRestore(f: any, saved: any) {
  const clock = saved.authorityScripts.engine.clockMs,
    sectorsDraft = new api.AuthoritySectorPlacement()
  let npcResources: any,
    itemResources: any,
    moneyResources: any,
    registration: any,
    world: any,
    item: any,
    currency: any,
    scripts: any,
    social: any,
    sectors: any
  try {
    npcResources = f.npcBirths.stageRestore(saved.npcBirths, clock)
    itemResources = f.itemBirths.stageRestore(saved.items, saved.ownership)
    moneyResources = f.gold.stageRestore(saved.gold, saved.ownership)
    registration = f.gold.transactions.prepareRegistration([
      ...npcResources.allocations,
      ...itemResources.allocations,
      ...moneyResources.allocations,
    ])
    world = npcResources.prepare(registration, sectorsDraft)
    item = itemResources.prepare(registration, sectorsDraft, world.universe)
    currency = moneyResources.prepare(sectorsDraft, item.universe, registration)
    scripts = f.scripts.prepareRestore(
      saved.authorityScripts,
      (id: string) => {
        const born = item.getObject(id)
        if (born !== undefined) return born
        const pile = currency.getObject(id)
        return pile === undefined ? f.engine.host.getObject(id) : pile
      },
      world.scripts,
    )
    f.due.validateQueue(scripts.transaction.candidate)
    const removedNpcHolders = new Set(
      saved.ownership.destroyed
        .map((row: any) => currency.universe.records.get(row.id)?.initialOwner)
        .filter((id: unknown) => typeof id === 'string' && f.ownership.owners.get(id)?.entity.base.type === 'Npc'),
    )
    social = f.social.prepareRestore(
      saved.social,
      f.social.checkpointCheckWield(removedNpcHolders),
      world.socialUniverse,
    )
    f.ownership.validateCheckpointWeight(saved.ownership, f.progression.carryCapacity(), currency.universe)
    sectors = sectorsDraft.prepare()
  } catch (error) {
    scripts?.transaction.rollback()
    currency?.discard()
    moneyResources?.discard()
    itemResources?.discard()
    npcResources?.discard()
    throw error
  }
  const steps = [
    registration,
    currency.ownership,
    sectors,
    world,
    item.metadata,
    currency.currency,
    ...social.participants,
    { apply: () => f.scripts.restore(scripts), rollback: () => f.scripts.rollbackRestore(scripts) },
  ]
  let applied = 0,
    published = false
  const preflight = () => {
    registration.preflight()
    currency.ownership.preflight(true)
    sectors.preflight(true)
    world.preflightRollback?.()
    item.metadata.preflight(true)
    currency.currency.preflight(true)
    for (const participant of social.participants) participant.preflightRollback?.()
    scripts.transaction.preflightRollback()
    scripts.metadata.preflight(true)
  }
  return {
    apply() {
      try {
        for (const step of steps) {
          step.apply()
          applied++
        }
        world.assertApplied()
        f.itemBirths.validateCurrent()
        f.gold.validateCurrent()
        f.ownership.validateCurrent()
        preflight()
      } catch (error) {
        if (applied === steps.length) preflight()
        while (applied) steps[--applied].rollback()
        scripts.transaction.rollback()
        currency.discard()
        moneyResources.discard()
        itemResources.discard()
        npcResources.discard()
        throw error
      }
    },
    publish() {
      assert.equal(published, false)
      assert.equal(applied, steps.length)
      preflight()
      for (const participant of social.participants) participant.publish?.()
      world.publish?.()
      scripts.transaction.flushEffects()
      registration.publish()
      currency.discard()
      published = true
    },
  }
}

async function fixture(t: import('node:test').TestContext) {
  const f = await originalStockRefreshFixture(api, { near: true }),
    npc = f.manager.entities.get(f.bornId),
    socket = { data: { joined: true, role: 'owner' } }
  assert.ok(npc, 'retained generated source merchant exists')
  f.social.bindScriptEngine(f.engine)
  const delegate = f.engine.resolver.resolve.bind(f.engine.resolver)
  f.engine.resolver.resolve = (id: string) =>
    id === 'owned:purchase-mark'
      ? api.defineScript({
          id,
          name: 'Owned permission hook effect',
          realm: 'server',
          entryPoints: {
            0(ctx: any) {
              ctx.shared.variable(5).value++
              ctx.game.random(1, 100)
            },
          },
        })
      : delegate(id)
  let epoch = 1
  const merchantOptions = {
    player: f.actor,
    stockId: f.content.stockId,
    ownership: f.ownership,
    gold: f.gold,
    inventory: f.host,
    refresh: f.due,
    social: f.social,
    scripts: f.scripts,
    nativeTransfers: f.nativeTransfers,
    mapEpoch: () => epoch,
    leaderId: (id: string, draft: any) => f.social.draft(f.actor, draft).leaderId(id),
    pcLeaderId: (id: string, draft: any) => f.social.draft(f.actor, draft).pcLeaderId(id),
    itemLabel: (id: string) => `Owned source item ${f.content.fixedItems.findIndex((row: any) => row.sourceId === id)}`,
  }
  const merchants = new api.AuthorityOriginalMerchants(merchantOptions)
  const open = () => {
    let page: any
    const tx = f.engine.prepareDraft((draft: any) => {
      const social = f.social.draft(f.actor, draft)
      social.begin(f.bornId)
      page = merchants.open(socket, f.actor, npc, 'Owned source merchant', draft, () => social.close(f.bornId))
    })
    tx.commit()
    tx.flushEffects()
    return page
  }
  t.after(() => {
    merchants.dispose()
    f.npcBirths.dispose()
    f.scripts.dispose()
  })
  const buy = (page: any, offer = offers(page)[0]!) =>
    merchants.buy(socket, f.actor, f.bornId, page.sessionId, offer.offerId)
  const mark = (draft: any) => draft.invoke({ scriptId: 'owned:purchase-mark', attacheeId: f.bornId, playerId: '0' })
  return {
    ...f,
    npc,
    socket,
    merchants,
    merchantOptions,
    open,
    buy,
    mark,
    setEpoch: (value: number) => {
      epoch = value
    },
  }
}

test('real source purchase delivers the exact retained item, settles source price and replaces private offers atomically', async t => {
  const f = await fixture(t),
    page = f.open(),
    offer = offers(page)[0]!,
    item = f.ownership.itemView(offer.itemId).entity,
    stockIds = f.ownership.ownedEntries(f.content.stockId).map((row: any) => row.id),
    beforePose = [item.base.location.x, item.base.location.y],
    rng = f.engine.snapshot().rng
  // Authored original fields: worth37, Haggle10, retail90, reaction33:
  // trunc((37 + trunc(90*90*37/10000))*134/100) = 88.
  assert.equal(offer.price, 88)
  assert.equal(page.pcGold, 400)
  assert.equal(page.merchantGold, 1143)
  assert.equal(offers(page).length, 27)
  assert.ok(offers(page).every(row => /^[a-f0-9]{32}$/.test(row.offerId)))
  f.hooks.length = 0
  const bought = f.buy(page, offer)
  assert.equal(bought.outcome.ok, true)
  assert.equal(bought.outcome.initialPrice, 88)
  assert.equal(bought.outcome.paid, 88)
  assert.equal(bought.outcome.worth, 37)
  assert.equal(bought.publicationFault, undefined)
  assert.notEqual(bought.page.sessionId, page.sessionId)
  assert.equal(bought.page.targetId, f.bornId)
  assert.equal(bought.page.stockId, f.content.stockId)
  assert.equal(bought.page.pcGold, 312)
  assert.equal(bought.page.merchantGold, 1231)
  assert.equal(bought.page.items.length, 26)
  assert.equal(offers(bought.page).length, 26)
  assert.equal(
    bought.page.items.some((row: any) => row.id === offer.itemId),
    false,
  )
  assert.equal(
    offers(bought.page).some(row => row.offerId === offer.offerId),
    false,
  )
  const delivered = f.ownership.itemView(offer.itemId)
  assert.equal(delivered.entity === item, true, 'purchase preserves the exact retained source allocation')
  assert.equal(delivered.parent, f.actor.sourcePath)
  assert.equal(delivered.destroyed, false)
  assert.equal(delivered.projectedInventory, true)
  assert.equal(f.ownership.isIdentified(offer.itemId), true)
  assert.deepEqual([item.base.location.x, item.base.location.y], beforePose)
  assert.deepEqual(
    f.ownership.ownedEntries(f.content.stockId).map((row: any) => row.id),
    stockIds.filter((id: string) => id !== offer.itemId),
  )
  // Native Remove28 observes the old effective parent; insertion clears and
  // replaces it afterward. List removal alone does not detach the item.
  assert.deepEqual(
    f.hooks.slice(0, 3).map((row: any) => [row.point, row.id, row.parent]),
    [
      [32, '0', null],
      [28, offer.itemId, f.content.stockId],
      [21, offer.itemId, f.actor.sourcePath],
    ],
  )
  assert.ok(
    f.hooks.some((row: any, index: number) => index >= 3 && row.point === 21 && row.parent === f.actor.sourcePath),
    'payment follows delivered goods',
  )
  assert.equal(f.gold.amount('0') + f.gold.amount(f.bornId), 1543)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.equal(f.merchants.active?.targetId, f.bornId)
  const inventory = f.ownership.actorInventory()
  assert.equal(inventory.code, undefined)
  assert.equal(
    inventory.items.some((row: any) => row.id === offer.itemId),
    true,
  )
  assert.throws(() => f.buy(page, offer), { code: 'MERCHANT_EXPIRED' })
})

test('Transfer32 reaction changes replacement offers while the exact delivered item charges its captured offer price', async t => {
  const f = await fixture(t),
    page = f.open(),
    offer = offers(page)[0]!,
    remaining = offers(page)[1]!,
    item = f.ownership.itemView(offer.itemId).entity,
    pcGold = f.gold.amount('0'),
    merchantGold = f.gold.amount(f.bornId)
  const diagnostic = {
    dialogueId: 1,
    sourceEntry: 'owned/trade.dlg',
    sourceProfile: 'owned-social-v1',
    sourceSha256: 'a'.repeat(64),
    recordId: 1,
    source: { offset: 0, line: 1, column: 1 },
    fieldIndex: 6,
    fieldOffset: 0,
  }
  let permissionCalls = 0,
    changedQuote = 0
  f.setHook((point: number, id: string, draft: any) => {
    if (point !== 32 || id !== f.actor.id) return
    permissionCalls++
    assert.equal(f.ownership.itemView(offer.itemId, draft).parent, f.content.stockId)
    assert.equal(f.social.barterFacts(f.bornId, draft).effectiveReaction, 33)
    f.social.draft(f.actor, draft).effect(f.bornId, { kind: 'reaction-delta', delta: 20, diagnostic })
    const pending = f.social.barterFacts(f.bornId, draft)
    assert.equal(pending.effectiveReaction, 53)
    changedQuote = api.originalPcBuyQuote({ item: f.host.barterItemFacts(offer.itemId, draft), ...pending })
    assert.equal(changedQuote, 65)
    assert.notEqual(changedQuote, offer.price)
    assert.equal(f.gold.amount('0', draft), pcGold)
    assert.equal(f.gold.amount(f.bornId, draft), merchantGold)
  })
  const bought = f.buy(page, offer),
    delivered = f.ownership.itemView(offer.itemId),
    next = offers(bought.page).find(row => row.itemId === remaining.itemId)
  assert.equal(permissionCalls, 1)
  assert.equal(bought.outcome.ok, true)
  assert.equal(bought.outcome.initialPrice, offer.price)
  assert.equal(bought.outcome.paid, offer.price)
  assert.equal(bought.outcome.worth, 37)
  assert.equal(delivered.entity === item, true, 'permission effects preserve the exact retained delivery')
  assert.equal(delivered.parent, f.actor.sourcePath)
  assert.equal(delivered.destroyed, false)
  assert.equal(delivered.projectedInventory, true)
  assert.equal(f.gold.amount('0'), pcGold - offer.price)
  assert.equal(f.gold.amount(f.bornId), merchantGold + offer.price)
  assert.equal(f.gold.amount('0') + f.gold.amount(f.bornId), pcGold + merchantGold)
  assert.equal(f.social.barterFacts(f.bornId).effectiveReaction, 53)
  assert.ok(next, 'remaining retained item receives a replacement offer')
  assert.equal(remaining.price, 88)
  assert.equal(next.price, changedQuote)
  assert.notEqual(next.price, remaining.price)
  assert.notEqual(bought.page.sessionId, page.sessionId)
  assert.notEqual(next.offerId, remaining.offerId)
  assert.equal(
    bought.page.items.some((row: any) => row.id === offer.itemId),
    false,
  )
  assert.throws(() => f.buy(page, offer), { code: 'MERCHANT_EXPIRED' })
})

test('foreign socket, actor, merchant, lease and offer cannot debit, invoke hooks or consume current offers', async t => {
  const f = await fixture(t),
    page = f.open(),
    offer = offers(page)[0]!,
    before = state(f),
    hooks = f.hooks.length,
    pools = f.used()
  for (const [socket, actor, target, token, offerId] of [
    [{}, f.actor, f.bornId, page.sessionId, offer.offerId],
    [f.socket, { id: '0' }, f.bornId, page.sessionId, offer.offerId],
    [f.socket, f.actor, f.content.sourceNpcId, page.sessionId, offer.offerId],
    [f.socket, f.actor, f.bornId, `${page.sessionId}0`, offer.offerId],
    [f.socket, f.actor, f.bornId, page.sessionId, 'f'.repeat(32)],
  ]) {
    assert.throws(() => f.merchants.buy(socket, actor, target, token, offerId), { code: 'MERCHANT_EXPIRED' })
    assert.equal(state(f), before)
    assert.equal(f.hooks.length, hooks)
    f.assertUsed(pools)
  }
  assert.equal(f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, page.sessionId, offer.offerId), true)
  const result = f.buy(page, offer)
  assert.equal(result.outcome.ok, true)
  assert.equal(f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, page.sessionId, offer.offerId), false)
})

test('repeated real purchases consume fresh offers once and insufficient funds run no hooks or committed draft', async t => {
  const f = await fixture(t)
  let page = f.open()
  for (let index = 0; index < 4; index++) {
    const prior = page,
      offer = offers(page)[0]!,
      bought = f.buy(page, offer)
    assert.equal(bought.outcome.ok, true)
    page = bought.page
    assert.notEqual(page.sessionId, prior.sessionId)
    assert.equal(page.pcGold, 400 - (index + 1) * 88)
  }
  assert.equal(f.gold.amount('0'), 48)
  assert.equal(f.ownership.ownedEntries(f.actor.sourcePath).length, 6)
  const before = state(f),
    hooks = f.hooks.length,
    pools = f.used(),
    offer = offers(page)[0]!,
    result = f.buy(page, offer)
  assert.deepEqual(result.outcome, { ok: false, reason: 'insufficient-funds', hooksRan: false })
  assert.equal(result.page, undefined)
  assert.equal(state(f), before)
  assert.equal(f.hooks.length, hooks)
  f.assertUsed(pools)
  assert.equal(f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, page.sessionId, offer.offerId), true)
})

test('a legitimate transfer veto commits preceding same-draft script effects, expires the lease and makes no payment', async t => {
  const f = await fixture(t),
    page = f.open(),
    offer = offers(page)[0]!,
    rng = f.engine.snapshot().rng,
    stock = f.ownership.ownedEntries(f.content.stockId).map((row: any) => row.id)
  let permissionCalls = 0
  f.setHook((point: number, id: string, draft: any) => {
    if (point === 32 && id === '0') {
      permissionCalls++
      f.mark(draft)
      return false
    }
  })
  const result = f.buy(page, offer)
  assert.deepEqual(result.outcome, { ok: false, reason: 'script-veto', hooksRan: true })
  assert.equal(result.page, undefined)
  assert.equal(permissionCalls, 1)
  assert.equal(f.engine.snapshot().shared.variables['owned:5'], 1)
  assert.notEqual(f.engine.snapshot().rng, rng)
  assert.equal(f.gold.amount('0'), 400)
  assert.equal(f.gold.amount(f.bornId), 1143)
  assert.equal(f.ownership.itemView(offer.itemId).parent, f.content.stockId)
  assert.deepEqual(
    f.ownership.ownedEntries(f.content.stockId).map((row: any) => row.id),
    stock,
  )
  assert.equal(f.merchants.active === null, true, 'a veto may retain effects but never retain its old price capability')
  assert.equal(f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, page.sessionId, offer.offerId), false)
  assert.throws(() => f.buy(page, offer), { code: 'MERCHANT_EXPIRED' })
})

test('faults after goods and after payment roll back retained delivery, Gold, hook state, RNG and the lease together', async t => {
  for (const point of ['post-goods', 'post-payment'] as const) {
    const f = await fixture(t),
      page = f.open(),
      offer = offers(page)[0]!,
      before = state(f),
      pools = f.used(),
      item = f.ownership.itemView(offer.itemId).entity
    let witnessed = false
    f.setHook((hook: number, id: string, draft: any) => {
      if (hook !== 21 || f.ownership.itemView(id, draft)?.entity.base.type !== 'Gold') return
      f.mark(draft)
      assert.equal(f.ownership.itemView(offer.itemId, draft).parent, f.actor.sourcePath)
      if (point === 'post-goods') {
        witnessed = true
        throw Error('owned after goods fault')
      }
      draft.enlist({
        apply() {
          witnessed = true
          assert.equal(f.ownership.itemView(offer.itemId).parent, f.actor.sourcePath)
          assert.equal(f.gold.amount('0'), 312)
          assert.equal(f.gold.amount(f.bornId), 1231)
          throw Error('owned after payment fault')
        },
        rollback() {},
      })
    })
    assert.throws(() => f.buy(page, offer), /owned after (goods|payment) fault/)
    assert.equal(witnessed, true)
    assert.equal(state(f), before)
    f.assertUsed(pools)
    assert.equal(f.ownership.itemView(offer.itemId).entity === item, true, 'rollback retains the original source item')
    assert.equal(f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, page.sessionId, offer.offerId), true)
    f.setHook(undefined)
    assert.equal(f.buy(page, offer).outcome.ok, true)
  }
})

test('current source pose, life, epoch and quote changes invalidate offers before goods or payment', async t => {
  for (const change of ['pose', 'off', 'life', 'epoch', 'worth'] as const) {
    const f = await fixture(t),
      page = f.open(),
      offer = offers(page)[0]!,
      before = state(f),
      hooks = f.hooks.length
    let undo: () => void
    if (change === 'pose') {
      f.actor.base.location.x++
      undo = () => {
        f.actor.base.location.x--
      }
    } else if (change === 'off') {
      f.actor.scriptOff = true
      undo = () => {
        delete f.actor.scriptOff
      }
    } else if (change === 'life') {
      f.npc.combatLife = 'dead'
      undo = () => {
        delete f.npc.combatLife
      }
    } else if (change === 'epoch') {
      f.setEpoch(2)
      undo = () => f.setEpoch(1)
    } else {
      const entity = f.ownership.itemView(offer.itemId).entity,
        worth = entity.item.worth
      entity.item.worth++
      undo = () => {
        entity.item.worth = worth
      }
    }
    assert.equal(f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, page.sessionId, offer.offerId), false)
    assert.throws(() => f.buy(page, offer), /source|changed|inactive|unavailable|price|quote|differs|fields/)
    undo()
    assert.equal(state(f), before)
    assert.equal(f.hooks.length, hooks)
  }
})

test('same and fresh native inventory restores preserve purchased source identity, PC placement and conserving Gold', async t => {
  const source = await fixture(t),
    beforePage = source.open(),
    before = nativeCheckpoint(source),
    first = offers(beforePage)[0]!,
    item = source.ownership.itemView(first.itemId).entity,
    bought = source.buy(beforePage, first),
    saved = nativeCheckpoint(source),
    location = source.ownership.itemView(first.itemId).invLocation
  assert.equal(bought.outcome.ok, true)
  source.merchants.retire(source.socket)
  const rewind = prepareNativeRestore(source, before)
  rewind.apply()
  rewind.publish()
  assert.equal(source.ownership.itemView(first.itemId).parent, source.content.stockId)
  assert.equal(source.gold.amount('0'), 400)
  const replay = prepareNativeRestore(source, saved)
  replay.apply()
  replay.publish()
  assert.equal(source.ownership.itemView(first.itemId).entity === item, true)
  assert.equal(source.ownership.itemView(first.itemId).parent, source.actor.sourcePath)
  assert.equal(source.ownership.itemView(first.itemId).invLocation, location)
  assert.equal(source.gold.amount('0'), 312)
  assert.equal(source.gold.amount(source.bornId), 1231)
  const fresh = await fixture(t),
    freshPage = fresh.open()
  fresh.merchants.retire(fresh.socket)
  const restored = prepareNativeRestore(fresh, saved)
  restored.apply()
  restored.publish()
  assert.equal(
    fresh.ownership.itemView(first.itemId).entity === item,
    false,
    'fresh host reconstructs its own retained allocation',
  )
  assert.equal(fresh.ownership.itemView(first.itemId).parent, fresh.actor.sourcePath)
  assert.equal(fresh.ownership.itemView(first.itemId).invLocation, location)
  assert.equal(fresh.gold.amount('0'), 312)
  assert.equal(fresh.gold.amount(fresh.bornId), 1231)
  assert.equal(
    fresh.merchants.offerUnchanged(
      fresh.socket,
      fresh.actor,
      fresh.bornId,
      freshPage.sessionId,
      offers(freshPage)[0]!.offerId,
    ),
    false,
  )
  const reopened = fresh.open()
  assert.equal(
    reopened.items.some((row: any) => row.id === first.itemId),
    false,
  )
  assert.equal(reopened.pcGold, 312)
})

function facade(f: any, t: import('node:test').TestContext) {
  const server = new api.AuthorityServer({
      dataPath: path.resolve(__dirname, '../../..'),
      mapId: 'Owned',
      tickMs: 100,
    }),
    observer = {
      data: { joined: true, role: 'observer' },
      emit(name: string, value: any) {
        emitted.push({ audience: 'observer', name, value })
      },
    },
    emitted: { audience: string; name: string; value: any }[] = []
  Object.assign(f.socket, {
    emit(name: string, value: any) {
      emitted.push({ audience: 'owner', name, value })
    },
  })
  const publishedVitals: unknown[] = [],
    emptyResources = { epoch: 1, clockMs: 0, sequence: 0, actors: [] },
    resources = new api.AuthorityResources({
      map: f.map,
      player: f.actor,
      progression: f.progression,
      ownedRules: null,
      assertDraft: (draft: any) => f.scripts.engine.assertDraft(draft),
      publishVitals(changes: readonly unknown[]) {
        assert.ok(publishedVitals.length + changes.length <= 16, 'bounded real postcommit vitals collector')
        publishedVitals.push(...changes)
      },
    })
  assert.deepEqual(resources.publicView(), emptyResources, 'this merchant fixture admits no combat/resource actors')
  t.after(() => {
    try {
      assert.deepEqual(resources.publicView(), emptyResources)
      assert.equal(publishedVitals.length, 0, 'barter emits no resource changes')
    } finally {
      resources.clear()
    }
    assert.throws(() => resources.publicView(), /resource owner ended/)
  })
  Object.assign(server, {
    map: f.map,
    player: f.actor,
    scripts: f.scripts,
    resources,
    ownership: f.ownership,
    gold: f.gold,
    itemBirths: f.itemBirths,
    npcBirths: f.npcBirths,
    originalSocial: f.social,
    progression: f.progression,
    stockRefresh: f.due,
  })
  for (const [mapId, map] of f.map.authorityWorld.maps) {
    server.maps.set(mapId, map)
    server.ais.set(mapId, new api.AuthorityAi(map, null, new Map([[f.actor.id, f.actor]])))
  }
  server.ai = server.ais.get('Owned')
  const terrain = new api.AuthorityCritterTerrainState({ manager: f.manager, maps: server.maps, player: f.actor })
  Reflect.set(server, 'critterTerrainState', terrain)
  t.after(() => {
    terrain.dispose()
    for (const ai of server.ais.values()) ai.dispose()
  })
  Reflect.set(server, 'merchants', f.merchants)
  Reflect.set(server, 'merchantInventoryHost', f.host)
  const definitions: any[] = [],
    fixed = new Map<string, string>(),
    templates = new Map<number, string>()
  for (const row of f.content.fixedItems) {
    const declaration = api.nativeItemTemplateDeclaration(row.raw)
    definitions.push(declaration)
    fixed.set(row.sourceId, declaration.templateHash)
  }
  for (const row of f.catalog.templates) {
    const declaration = api.nativeItemTemplateDeclaration(row.sourceRaw)
    definitions.push(declaration)
    templates.set(row.prototypeId, declaration.templateHash)
  }
  const gold = api.nativeItemTemplateDeclaration(Reflect.get(f.gold, 'options').template.raw)
  definitions.push(gold)
  Reflect.set(server, 'nativeItemDefinitions', definitions)
  Reflect.set(server, 'nativeFixedTemplateHashes', fixed)
  Reflect.set(server, 'nativeItemTemplateHashes', templates)
  Reflect.set(server, 'nativeGoldTemplateHash', gold.templateHash)
  server.io = {
    sockets: {
      sockets: new Map([
        ['owner', f.socket],
        ['observer', observer],
      ]),
    },
    to() {
      return {
        emit(name: string, value: any) {
          emitted.push({ audience: 'private-owner', name, value })
        },
      }
    },
  }
  const command = (id: number, page: any, offer: any, extra: Record<string, unknown> = {}, socket = f.socket) =>
    server.command(socket, {
      version: api.PROTOCOL_VERSION,
      id,
      actorId: '0',
      type: 'buy-merchant',
      targetId: f.bornId,
      sessionId: page.sessionId,
      offerId: offer.offerId,
      expectedRevision: server.revision,
      ...extra,
    })
  return { server, observer, emitted, command }
}

test('authenticated server buy command validates exact intentions and publishes no offer, price, wallet or held item identity', async t => {
  const f = await fixture(t),
    page = f.open(),
    offer = offers(page)[0]!,
    wire = facade(f, t)
  wire.server.publish()
  f.merchants.recordRevision(wire.server.mutationRevision)
  const before = state(f),
    hooks = f.hooks.length
  for (const [id, extra, socket, code] of [
    [1, {}, wire.observer, 'FORBIDDEN'],
    [2, { actorId: 'other-pc' }, f.socket, 'FORBIDDEN'],
    [3, { price: 1 }, f.socket, 'INVALID_COMMAND'],
    [4, { quantity: 1 }, f.socket, 'INVALID_COMMAND'],
    [5, { expectedRevision: 0 }, f.socket, 'STALE_REVISION'],
  ] as const) {
    const rejected = await wire.command(id, page, offer, extra, socket)
    assert.equal(rejected.ok, false)
    assert.equal(rejected.code, code)
    assert.equal(rejected.merchantUnchanged === true, false)
    assert.equal(state(f), before)
    assert.equal(f.hooks.length, hooks)
  }
  const accepted = await wire.command(6, page, offer)
  assert.equal(accepted.ok, true)
  assert.equal(accepted.status, 'completed')
  assert.equal(accepted.result.kind, 'merchant')
  assert.equal(accepted.result.pcGold, 312)
  assert.equal(accepted.result.merchantGold, 1231)
  assert.notEqual(accepted.result.sessionId, page.sessionId)
  assert.equal(f.merchants.active?.targetId, f.bornId)
  assert.equal(wire.server.lastCommand.type, 'buy-merchant')
  assert.deepEqual(wire.server.lastCommand.result, { kind: 'merchant' })
  const snapshots = wire.emitted.filter(row => row.name === 'authority:snapshot')
  assert.equal(snapshots.length, 4, 'opening and purchase publish once to each joined audience')
  for (const row of snapshots) {
    assert.deepEqual(row.value.resources, { epoch: 1, clockMs: 0, sequence: 0, actors: [] })
    const text = JSON.stringify(row.value)
    assert.ok(text.length < 256000, 'public receipt stays bounded')
    for (const hidden of [
      offer.offerId,
      page.sessionId,
      accepted.result.sessionId,
      offer.itemId,
      'merchantGold',
      'pcGold',
      'offers',
    ]) {
      assert.equal(text.includes(hidden), false, `${row.audience} snapshot excludes private purchase facts`)
    }
  }
  assert.equal((await wire.command(6, page, offer)).code, 'REPLAYED_COMMAND')
  assert.equal((await wire.command(7, page, offer)).code, 'MERCHANT_EXPIRED')
  assert.equal(f.gold.amount('0'), 312)
  assert.equal(f.gold.amount(f.bornId), 1231)
})

test('server marks insufficient funds unchanged only for the exact current no-hook offer and never for an expired generation', async t => {
  const f = await fixture(t)
  let page = f.open()
  for (let index = 0; index < 4; index++) page = f.buy(page).page
  const offer = offers(page)[0]!,
    wire = facade(f, t)
  wire.server.publish()
  f.merchants.recordRevision(wire.server.mutationRevision)
  const before = state(f),
    hooks = f.hooks.length,
    result = await wire.command(1, page, offer)
  assert.equal(result.ok, false)
  assert.equal(result.merchantUnchanged, true)
  assert.equal(result.revision, wire.server.revision)
  assert.equal(state(f), before)
  assert.equal(f.hooks.length, hooks)
  assert.equal(f.merchants.active?.targetId, f.bornId)
  f.merchants.retire(f.socket)
  const expired = await wire.command(2, page, offer)
  assert.equal(expired.ok, false)
  assert.equal(expired.code, 'MERCHANT_EXPIRED')
  assert.equal(expired.merchantUnchanged === true, false)
})

test('a failed public snapshot after purchase reports committed once and retires the unacknowledged replacement lease', async t => {
  const f = await fixture(t),
    page = f.open(),
    offer = offers(page)[0]!,
    item = f.ownership.itemView(offer.itemId).entity,
    wire = facade(f, t)
  wire.server.publish()
  f.merchants.recordRevision(wire.server.mutationRevision)
  const projectBlood = wire.server.nativeBloodRecords
  wire.server.nativeBloodRecords = () => {
    throw Error('owned postcommit snapshot failure')
  }
  const result = await wire.command(1, page, offer)
  assert.equal(result.ok, false)
  assert.equal(result.code, 'PURCHASE_COMMITTED')
  assert.match(result.message, /committed|completed|succeeded/i)
  assert.equal(result.merchantUnchanged === true, false)
  assert.equal(f.merchants.active === null, true, 'the client cannot recover the unpublished replacement capability')
  assert.equal(
    f.ownership.itemView(offer.itemId).entity === item,
    true,
    'publication failure does not replace or roll back the delivered allocation',
  )
  assert.equal(f.ownership.itemView(offer.itemId).parent, f.actor.sourcePath)
  assert.equal(f.ownership.isDestroyed(offer.itemId), false)
  assert.equal(f.gold.amount('0'), 312)
  assert.equal(f.gold.amount(f.bornId), 1231)
  assert.equal(f.ownership.ownedEntries(f.actor.sourcePath).filter((row: any) => row.id === offer.itemId).length, 1)
  assert.equal(
    f.ownership.ownedEntries(f.content.stockId).some((row: any) => row.id === offer.itemId),
    false,
  )
  assert.equal(f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, page.sessionId, offer.offerId), false)
  const committed = state(f),
    pools = f.used()
  wire.server.nativeBloodRecords = projectBlood
  assert.equal((await wire.command(1, page, offer)).code, 'REPLAYED_COMMAND')
  const expired = await wire.command(2, page, offer)
  assert.equal(expired.code, 'MERCHANT_EXPIRED')
  assert.equal(expired.merchantUnchanged === true, false)
  assert.equal(state(f), committed)
  f.assertUsed(pools)
  assert.equal(f.gold.amount('0'), 312)
  assert.equal(f.gold.amount(f.bornId), 1231)
})
