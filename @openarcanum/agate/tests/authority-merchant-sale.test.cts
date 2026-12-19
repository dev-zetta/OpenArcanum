// SPDX-License-Identifier: GPL-3.0-or-later
// Real retained authority services and loader-branded authored native bytes.
// These are service regressions, not retail source/Wine execution receipts.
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
    export {default as AuthorityOriginalMerchants} from './server/authority/AuthorityOriginalMerchants';
    export {default as AuthorityOriginalStockRefresh} from './server/authority/AuthorityOriginalStockRefresh';
    export {default as AuthorityOriginalStockGeneration} from './server/authority/AuthorityOriginalStockGeneration';
    export {default as OriginalMerchantInventoryHost} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantBuyContent';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/authority/AuthorityWorldScope'; export * from './shared/scripting/ScriptApi';
    export * from './server/trade/OriginalBarterRules'; export * from './shared/trade/Merchant';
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
      sourcefile: 'owned-authority-merchant-sale.ts',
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
function state(f: any): string {
  const saved = { ...f.state(), social: f.social.snapshot() }
  assert.ok(
    saved.ownership.items.length < 256 && saved.ownership.owners.length < 128 && saved.scripts.scheduled.length < 8,
  )
  const result = JSON.stringify(saved)
  assert.ok(result.length < 256000, 'detached transaction state stays bounded')
  return result
}
function offers(page: any, direction: 'buy' | 'sell' = 'buy'): { offerId: string; itemId: string; price: number }[] {
  assert.equal(page.closed, false)
  const rows = direction === 'buy' ? page.offers : page.sellOffers
  assert.ok(Array.isArray(rows) && rows.length <= 64, 'private offer count is bounded')
  return rows
}
async function fixture(t: import('node:test').TestContext) {
  // Authored fixed Food uses serialized10080 -> native basic10060. The
  // remaining refs include the independently born Food used below.
  const basics = [10060, 10057, 14062, 15065]
  const f = await originalStockRefreshFixture(api, {
    near: true,
    prepareRecipeSource(source) {
      source.rewriteBytes(source.descriptor.recipes.buySource, () =>
        Buffer.from(`{1}{ALL}\n{5}{${basics.join(' ')}}\n`, 'ascii'),
      )
    },
  })
  const descriptor = {
    format: 'openarcanum-original-merchant-buy-content',
    version: 1,
    profile: 'source-gaylin-merchant-buy-v1',
    sourceProfile: 'installed-inventory-ascii-v1',
    recipeContentIdentity: f.catalog.identity,
    inventorySource: 5,
    buySource: structuredClone(f.recipeSource.descriptor.recipes.buySource),
    prototypes: basics.map(id =>
      structuredClone(f.recipeSource.descriptor.prototypes.find((row: any) => row.basicPrototypeId === id)),
    ),
  }
  const buyContent = await api.loadOriginalMerchantBuyContent(descriptor, f.recipeSource.reader, f.catalog)
  assert.ok(buyContent, 'actual source-byte loader mints the buy-list brand')
  api.assertOriginalMerchantBuyContent(buyContent, f.catalog)
  const npc = f.manager.entities.get(f.bornId),
    socket: any = { data: { joined: true, role: 'owner' } }
  f.social.bindScriptEngine(f.engine)
  const delegate = f.engine.resolver.resolve.bind(f.engine.resolver)
  f.engine.resolver.resolve = (id: string) =>
    id === 'owned:sale-mark'
      ? api.defineScript({
          id,
          name: 'Owned native permission effect',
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
  const merchants = new api.AuthorityOriginalMerchants({
    player: f.actor,
    stockId: f.content.stockId,
    ownership: f.ownership,
    gold: f.gold,
    inventory: f.host,
    refresh: f.due,
    social: f.social,
    scripts: f.scripts,
    nativeTransfers: f.nativeTransfers,
    buyContent,
    buyRecipes: f.catalog,
    mapEpoch: () => epoch,
    leaderId: (id: string, draft: any) => f.social.draft(f.actor, draft).leaderId(id),
    pcLeaderId: (id: string, draft: any) => f.social.draft(f.actor, draft).pcLeaderId(id),
    itemLabel: (id: string) => `Owned item ${id}`,
  })
  const open = () => {
    let page: any
    const tx = f.engine.prepareDraft((draft: any) => {
      const social = f.social.draft(f.actor, draft)
      social.begin(f.bornId)
      page = merchants.open(socket, f.actor, npc, 'Owned merchant', draft, () => social.close(f.bornId))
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
  const sell = (page: any, offer = offers(page, 'sell')[0]!) =>
    merchants.sell(socket, f.actor, f.bornId, page.sessionId, offer.offerId)
  const acquire = () => {
    const page = open(),
      offer = offers(page)[0]!,
      item = f.ownership.itemView(offer.itemId).entity,
      bought = buy(page, offer)
    assert.equal(bought.outcome.ok, true)
    return { page: bought.page, id: offer.itemId, item, purchasePrice: offer.price }
  }
  return {
    ...f,
    buyContent,
    descriptor,
    npc,
    socket,
    merchants,
    open,
    buy,
    sell,
    acquire,
    close: (page: any) => merchants.close(socket, f.actor, f.bornId, page.sessionId),
    setEpoch: (value: number) => {
      epoch = value
    },
    mark: (draft: any) => draft.invoke({ scriptId: 'owned:sale-mark', attacheeId: f.bornId, playerId: '0' }),
  }
}
function checkpoint(f: any) {
  return {
    ...f.state(),
    npcBirths: f.npcBirths.snapshot(),
    authorityScripts: f.scripts.snapshot(),
    social: f.social.snapshot(),
  }
}
/** Real NPC->item->Gold universes and one common registration, mirroring the
 * authoritative restore boundary. No caller-authored recipient/source Map. */
function prepareRestore(f: any, saved: any) {
  const sectorsDraft = new api.AuthoritySectorPlacement()
  let npcs: any,
    items: any,
    money: any,
    registration: any,
    world: any,
    item: any,
    currency: any,
    scripts: any,
    social: any,
    sectors: any
  try {
    npcs = f.npcBirths.stageRestore(saved.npcBirths, saved.authorityScripts.engine.clockMs)
    items = f.itemBirths.stageRestore(saved.items, saved.ownership)
    money = f.gold.stageRestore(saved.gold, saved.ownership)
    registration = f.gold.transactions.prepareRegistration([
      ...npcs.allocations,
      ...items.allocations,
      ...money.allocations,
    ])
    world = npcs.prepare(registration, sectorsDraft)
    item = items.prepare(registration, sectorsDraft, world.universe)
    currency = money.prepare(sectorsDraft, item.universe, registration)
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
    const holders = new Set(
      saved.ownership.destroyed
        .map((row: any) => currency.universe.records.get(row.id)?.initialOwner)
        .filter((id: unknown) => typeof id === 'string' && f.ownership.owners.get(id)?.entity.base.type === 'Npc'),
    )
    social = f.social.prepareRestore(saved.social, f.social.checkpointCheckWield(holders), world.socialUniverse)
    f.ownership.validateCheckpointWeight(saved.ownership, f.progression.carryCapacity(), currency.universe)
    sectors = sectorsDraft.prepare()
  } catch (error) {
    scripts?.transaction.rollback()
    currency?.discard()
    money?.discard()
    items?.discard()
    npcs?.discard()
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
  let applied = 0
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
        money.discard()
        items.discard()
        npcs.discard()
        throw error
      }
    },
    publish() {
      assert.equal(applied, steps.length)
      preflight()
      for (const participant of social.participants) participant.publish?.()
      world.publish?.()
      scripts.transaction.flushEffects()
      registration.publish()
      currency.discard()
    },
  }
}

test('buy, native sale and rebuy preserve the exact allocation with reverse conserving Gold and native grid/carrying', async t => {
  const f = await fixture(t),
    acquired = f.acquire(),
    offer = offers(acquired.page, 'sell').find(row => row.itemId === acquired.id)!,
    beforeGold = f.gold.amount('0') + f.gold.amount(f.bornId)
  assert.ok(offer)
  assert.equal(offer.price, 20)
  assert.equal(acquired.page.pcItems.length, 1)
  assert.equal(acquired.page.pcItems[0].id, acquired.id)
  assert.equal(acquired.page.pcItems[0].inventoryLocation, 4)
  const carried = f.ownership.actorInventory()
  assert.equal(carried.code, undefined)
  assert.equal(carried.carrying.weight, 45)
  f.hooks.length = 0
  const sold = f.sell(acquired.page, offer),
    view = f.ownership.itemView(acquired.id)
  assert.deepEqual(sold.outcome, { ok: true, quotedPrice: 20, paid: 20, worth: 37 })
  assert.equal(sold.publicationFault, undefined)
  assert.equal(view.entity === acquired.item, true, 'sale keeps the retained allocation')
  assert.equal(view.parent, f.content.stockId)
  assert.equal(view.invLocation, 0)
  assert.equal(view.projectedInventory, true)
  assert.equal(f.ownership.isIdentified(acquired.id), true)
  assert.equal(f.gold.amount('0'), 332)
  assert.equal(f.gold.amount(f.bornId), 1211)
  assert.equal(f.gold.amount('0') + f.gold.amount(f.bornId), beforeGold)
  assert.equal(f.ownership.actorInventory().carrying.weight, 40)
  assert.equal(sold.page.pcItems.length, 0)
  assert.equal(sold.page.sellOffers.length, 0)
  assert.equal(
    sold.page.items.some((row: any) => row.id === acquired.id),
    true,
  )
  // Remove28 retains the selling PC as effective parent until insertion.
  assert.deepEqual(
    f.hooks.slice(0, 3).map((row: any) => [row.point, row.id, row.parent]),
    [
      [32, f.content.stockId, null],
      [28, acquired.id, f.actor.sourcePath],
      [21, acquired.id, f.content.stockId],
    ],
  )
  const replacement = offers(sold.page).find(row => row.itemId === acquired.id)!,
    rebought = f.buy(sold.page, replacement)
  assert.equal(rebought.outcome.ok, true)
  assert.equal(rebought.outcome.paid, 88)
  assert.equal(f.ownership.itemView(acquired.id).entity === acquired.item, true)
  assert.equal(f.ownership.itemView(acquired.id).parent, f.actor.sourcePath)
  assert.equal(f.ownership.itemView(acquired.id).invLocation, 4)
  assert.equal(f.gold.amount('0'), 244)
  assert.equal(f.gold.amount(f.bornId), 1299)
  assert.throws(() => f.sell(acquired.page, offer), { code: 'MERCHANT_EXPIRED' })
  f.ownership.validateCurrent()
  f.gold.validateCurrent()
})

for (const cash of [2, 0])
  test(`native sale accepts merchant-cash clamp${cash} with exact payment and zero-cash no Gold/reaction mutation`, async t => {
    const f = await fixture(t),
      acquired = f.acquire()
    f.close(acquired.page)
    const funds = f.gold.amount(f.bornId),
      drain = f.engine.prepareDraft((draft: any) =>
        f.gold.transfer(f.bornId, f.actor.id, funds - cash, draft, f.invocation),
      )
    drain.commit()
    drain.flushEffects()
    const page = f.open(),
      offer = offers(page, 'sell').find(row => row.itemId === acquired.id)!,
      pc = f.gold.amount('0'),
      total = pc + cash,
      beforeCurrency = JSON.stringify(f.gold.checkpoint()),
      beforeSocial = JSON.stringify(f.social.snapshot()),
      rng = f.engine.snapshot().rng
    assert.equal(page.merchantGold, cash)
    assert.equal(offer.price, cash)
    f.hooks.length = 0
    const sold = f.sell(page, offer)
    assert.deepEqual(sold.outcome, { ok: true, quotedPrice: 20, paid: cash, worth: 37 })
    assert.equal(f.gold.amount(f.bornId), 0)
    assert.equal(f.gold.amount('0'), pc + cash)
    assert.equal(f.gold.amount('0') + f.gold.amount(f.bornId), total)
    assert.equal(f.ownership.itemView(acquired.id).entity === acquired.item, true)
    assert.equal(f.ownership.itemView(acquired.id).parent, f.content.stockId)
    assert.equal(f.ownership.isIdentified(acquired.id), true)
    assert.equal(f.engine.snapshot().rng, rng)
    if (cash === 0) {
      assert.equal(JSON.stringify(f.gold.checkpoint()), beforeCurrency)
      assert.equal(JSON.stringify(f.social.snapshot()), beforeSocial)
      assert.equal(
        f.hooks.some((row: any) => f.ownership.itemView(row.id)?.entity.base.type === 'Gold'),
        false,
        'zero-price sale invokes no Gold lifecycle or Insert21',
      )
    }
  })

test('foreign and cross-direction sale capabilities cannot run hooks or mutate delivery and stale tokens never replay', async t => {
  const f = await fixture(t),
    acquired = f.acquire(),
    sale = offers(acquired.page, 'sell')[0]!,
    buy = offers(acquired.page)[0]!,
    before = state(f),
    hooks = f.hooks.length,
    pools = f.used()
  for (const [socket, actor, target, token, id] of [
    [{}, f.actor, f.bornId, acquired.page.sessionId, sale.offerId],
    [f.socket, { id: '0' }, f.bornId, acquired.page.sessionId, sale.offerId],
    [f.socket, f.actor, f.content.sourceNpcId, acquired.page.sessionId, sale.offerId],
    [f.socket, f.actor, f.bornId, `${acquired.page.sessionId}0`, sale.offerId],
    [f.socket, f.actor, f.bornId, acquired.page.sessionId, buy.offerId],
  ]) {
    assert.throws(() => f.merchants.sell(socket, actor, target, token, id), { code: 'MERCHANT_EXPIRED' })
    assert.equal(state(f), before)
    assert.equal(f.hooks.length, hooks)
    f.assertUsed(pools)
  }
  assert.throws(() => f.buy(acquired.page, sale), { code: 'MERCHANT_EXPIRED' })
  assert.equal(
    f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, acquired.page.sessionId, sale.offerId, 'sell'),
    true,
  )
  assert.equal(
    f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, acquired.page.sessionId, sale.offerId, 'buy'),
    false,
  )
  assert.equal(f.sell(acquired.page, sale).outcome.ok, true)
  assert.throws(() => f.sell(acquired.page, sale), { code: 'MERCHANT_EXPIRED' })
})

test('nonempty native BuyObject17 explicitly rejects sale without executing a substitute script', async t => {
  const f = await fixture(t),
    acquired = f.acquire(),
    sale = offers(acquired.page, 'sell')[0]!,
    hooks = f.hooks.length
  f.engine.registerAttachment(`${f.bornId}#17`, { scriptId: 'owned:sale-mark', flags: 0, counters: [0, 0, 0, 0] })
  const before = state(f),
    pools = f.used()
  assert.equal(
    f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, acquired.page.sessionId, sale.offerId, 'sell'),
    false,
  )
  assert.throws(() => f.sell(acquired.page, sale), /BuyObject|slot17|attachment|source/i)
  assert.equal(state(f), before)
  f.assertUsed(pools)
  assert.equal(f.hooks.length, hooks)
  assert.equal(
    f.engine.snapshot().shared.variables['owned:5'],
    undefined,
    'unsupported slot is never invoked as a fake retail callback',
  )
})

test('legitimate sale Transfer32 veto retains preceding script effects and expires authority without Gold settlement', async t => {
  const f = await fixture(t),
    acquired = f.acquire(),
    offer = offers(acquired.page, 'sell')[0]!,
    pc = f.gold.amount('0'),
    npc = f.gold.amount(f.bornId),
    rng = f.engine.snapshot().rng
  let calls = 0
  f.setHook((point: number, id: string, draft: any) => {
    if (point === 32 && id === f.content.stockId) {
      calls++
      f.mark(draft)
      return false
    }
  })
  const rejected = f.sell(acquired.page, offer)
  assert.deepEqual(rejected.outcome, { ok: false, reason: 'script-veto', hooksRan: true })
  assert.equal(rejected.page, undefined)
  assert.equal(calls, 1)
  assert.equal(f.engine.snapshot().shared.variables['owned:5'], 1)
  assert.notEqual(f.engine.snapshot().rng, rng)
  assert.equal(f.gold.amount('0'), pc)
  assert.equal(f.gold.amount(f.bornId), npc)
  assert.equal(f.ownership.itemView(acquired.id).entity === acquired.item, true)
  assert.equal(f.ownership.itemView(acquired.id).parent, f.actor.sourcePath)
  assert.equal(f.merchants.active === null, true)
  assert.throws(() => f.sell(acquired.page, offer), { code: 'MERCHANT_EXPIRED' })
})

test('late source and Gold faults roll back real sale delivery, quantities, shared state and the exact current lease', async t => {
  const f = await fixture(t),
    acquired = f.acquire(),
    offer = offers(acquired.page, 'sell')[0]!,
    before = state(f),
    pools = f.used()
  const health = acquired.item.base.health,
    damage = health.damage
  health.damage = damage + 1
  assert.equal(
    f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, acquired.page.sessionId, offer.offerId, 'sell'),
    false,
  )
  assert.throws(() => f.sell(acquired.page, offer), /source|fields|changed/i)
  health.damage = damage
  assert.equal(state(f), before)
  f.setHook((point: number, id: string, draft: any) => {
    if (point !== 21 || f.ownership.itemView(id, draft)?.entity.base.type !== 'Gold') return
    assert.equal(f.ownership.itemView(acquired.id, draft).parent, f.content.stockId)
    f.mark(draft)
    draft.enlist({
      apply() {
        assert.equal(f.gold.amount('0'), 332)
        assert.equal(f.gold.amount(f.bornId), 1211)
        throw Error('owned late sale payment fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => f.sell(acquired.page, offer), /owned late sale payment fault/)
  assert.equal(state(f), before)
  f.assertUsed(pools)
  assert.equal(f.ownership.itemView(acquired.id).entity === acquired.item, true)
  assert.equal(
    f.merchants.offerUnchanged(f.socket, f.actor, f.bornId, acquired.page.sessionId, offer.offerId, 'sell'),
    true,
  )
  f.setHook(undefined)
  assert.equal(f.sell(acquired.page, offer).outcome.ok, true)
})

test('a late identification boundary faults atomically for an actual previously-unidentified source5 PC item', async t => {
  const f = await fixture(t)
  let id = ''
  const born = f.engine.prepareDraft((draft: any) => {
    id = f.itemBirths.create(10057, 'Owned', [10, 11], draft)
    assert.equal(f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation).ok, true)
  })
  born.commit()
  born.flushEffects()
  assert.equal(f.ownership.isIdentified(id), false)
  const page = f.open(),
    offer = offers(page, 'sell').find(row => row.itemId === id)!,
    before = state(f),
    item = f.ownership.itemView(id).entity,
    pools = f.used()
  assert.ok(offer)
  assert.equal(f.ownership.isIdentified(id), false)
  let applied = false
  f.setHook((point: number, itemId: string, draft: any) => {
    if (point !== 21 || itemId !== id) return
    draft.enlist({
      apply() {
        applied = true
        assert.equal(f.ownership.itemView(id).parent, f.content.stockId)
        assert.equal(f.ownership.isIdentified(id), true)
        throw Error('owned late sale identify fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => f.sell(page, offer), /owned late sale identify fault/)
  assert.equal(applied, true)
  assert.equal(state(f), before)
  f.assertUsed(pools)
  assert.equal(f.ownership.itemView(id).entity === item, true)
  assert.equal(f.ownership.isIdentified(id), false)
  f.setHook(undefined)
  assert.equal(f.sell(page, offer).outcome.ok, true)
  assert.equal(f.ownership.isIdentified(id), true)
})

test('same-world rewind and fresh restore preserve bought and sold source lineage, icon locations and both Gold ledgers', async t => {
  const source = await fixture(t),
    acquired = source.acquire(),
    purchased = checkpoint(source),
    sale = offers(acquired.page, 'sell')[0]!,
    sold = source.sell(acquired.page, sale),
    saved = checkpoint(source),
    location = source.ownership.itemView(acquired.id).invLocation
  assert.equal(sold.outcome.ok, true)
  source.merchants.retire(source.socket)
  const rewind = prepareRestore(source, purchased)
  rewind.apply()
  rewind.publish()
  assert.equal(source.ownership.itemView(acquired.id).entity === acquired.item, true)
  assert.equal(source.ownership.itemView(acquired.id).parent, source.actor.sourcePath)
  assert.equal(source.gold.amount('0'), 312)
  assert.equal(source.gold.amount(source.bornId), 1231)
  const replay = prepareRestore(source, saved)
  replay.apply()
  replay.publish()
  assert.equal(source.ownership.itemView(acquired.id).entity === acquired.item, true)
  assert.equal(source.ownership.itemView(acquired.id).parent, source.content.stockId)
  assert.equal(source.ownership.itemView(acquired.id).invLocation, location)
  assert.equal(source.gold.amount('0'), 332)
  assert.equal(source.gold.amount(source.bornId), 1211)
  const fresh = await fixture(t)
  fresh.open()
  fresh.merchants.retire(fresh.socket)
  const restored = prepareRestore(fresh, saved)
  restored.apply()
  restored.publish()
  assert.equal(
    fresh.ownership.itemView(acquired.id).entity === acquired.item,
    false,
    'fresh world retains its own source allocation',
  )
  assert.equal(fresh.ownership.itemView(acquired.id).parent, fresh.content.stockId)
  assert.equal(fresh.ownership.itemView(acquired.id).invLocation, location)
  assert.equal(fresh.gold.amount('0'), 332)
  assert.equal(fresh.gold.amount(fresh.bornId), 1211)
  assert.equal(fresh.ownership.actorInventory().carrying.weight, 40)
  const reopened = fresh.open()
  assert.equal(reopened.pcItems.length, 0)
  assert.equal(
    offers(reopened).some(row => row.itemId === acquired.id),
    true,
  )
})

/** Real command/publication boundary with stable joined audiences. The source
 * services, ledgers, templates and retained allocations are the fixture's. */
function facade(f: any, t: import('node:test').TestContext) {
  const server = new api.AuthorityServer({
      dataPath: path.resolve(__dirname, '../../..'),
      mapId: 'Owned',
      tickMs: 100,
    }),
    emitted: { audience: string; name: string; value: any }[] = [],
    observer = {
      data: { joined: true, role: 'observer' },
      emit(name: string, value: any) {
        emitted.push({ audience: 'observer', name, value })
      },
    }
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
      type: 'sell-merchant',
      targetId: f.bornId,
      sessionId: page.sessionId,
      offerId: offer.offerId,
      expectedRevision: server.revision,
      ...extra,
    })
  return { server, observer, emitted, command }
}

test('authenticated sale intentions bind revision and direction while both public audiences exclude goods, wallets and offers', async t => {
  const f = await fixture(t),
    acquired = f.acquire(),
    offer = offers(acquired.page, 'sell')[0]!,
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
    const rejected = await wire.command(id, acquired.page, offer, extra, socket)
    assert.equal(rejected.ok, false)
    assert.equal(rejected.code, code)
    assert.equal(rejected.merchantUnchanged === true, false)
    assert.equal(state(f), before)
    assert.equal(f.hooks.length, hooks)
  }
  const wrongDirection = await wire.command(6, acquired.page, offers(acquired.page)[0]!)
  assert.equal(wrongDirection.code, 'MERCHANT_EXPIRED')
  assert.equal(state(f), before)
  assert.equal(f.hooks.length, hooks)
  const accepted = await wire.command(7, acquired.page, offer)
  assert.equal(accepted.ok, true)
  assert.equal(accepted.status, 'completed')
  assert.equal(accepted.result.kind, 'merchant')
  assert.equal(accepted.result.pcGold, 332)
  assert.equal(accepted.result.merchantGold, 1211)
  assert.equal(accepted.result.pcItems.length, 0)
  assert.notEqual(accepted.result.sessionId, acquired.page.sessionId)
  assert.equal(f.ownership.itemView(acquired.id).entity === acquired.item, true)
  assert.equal(f.ownership.itemView(acquired.id).parent, f.content.stockId)
  assert.equal(wire.server.lastCommand.type, 'sell-merchant')
  assert.deepEqual(wire.server.lastCommand.result, { kind: 'merchant' })
  const snapshots = wire.emitted.filter(row => row.name === 'authority:snapshot')
  assert.equal(snapshots.length, 4, 'initial view and committed sale each publish to the owner and observer')
  for (const row of snapshots) {
    assert.deepEqual(row.value.resources, { epoch: 1, clockMs: 0, sequence: 0, actors: [] })
    const text = JSON.stringify(row.value)
    assert.ok(text.length < 256000, 'public receipt stays bounded')
    for (const hidden of [
      acquired.id,
      offer.offerId,
      acquired.page.sessionId,
      accepted.result.sessionId,
      'merchantGold',
      'pcGold',
      'sellOffers',
      'pcItems',
    ])
      assert.equal(text.includes(hidden), false, `${row.audience} snapshot excludes private sale facts`)
  }
  assert.equal((await wire.command(7, acquired.page, offer)).code, 'REPLAYED_COMMAND')
  assert.equal((await wire.command(8, acquired.page, offer)).code, 'MERCHANT_EXPIRED')
  assert.equal(f.gold.amount('0'), 332)
  assert.equal(f.gold.amount(f.bornId), 1211)
})

test('postcommit sale publication failure retires the replacement lease without rolling back goods or accepting a replay', async t => {
  const f = await fixture(t),
    acquired = f.acquire(),
    offer = offers(acquired.page, 'sell')[0]!,
    wire = facade(f, t)
  wire.server.publish()
  f.merchants.recordRevision(wire.server.mutationRevision)
  const projectBlood = wire.server.nativeBloodRecords
  wire.server.nativeBloodRecords = () => {
    throw Error('owned postcommit sale publication fault')
  }
  const result = await wire.command(1, acquired.page, offer)
  assert.equal(result.ok, false)
  assert.equal(result.code, 'SALE_COMMITTED')
  assert.match(result.message, /committed|completed|succeeded/i)
  assert.equal(result.merchantUnchanged === true, false)
  assert.equal(f.merchants.active === null, true)
  assert.equal(f.ownership.itemView(acquired.id).entity === acquired.item, true)
  assert.equal(f.ownership.itemView(acquired.id).parent, f.content.stockId)
  assert.equal(f.ownership.isDestroyed(acquired.id), false)
  assert.equal(f.ownership.isIdentified(acquired.id), true)
  assert.equal(f.gold.amount('0'), 332)
  assert.equal(f.gold.amount(f.bornId), 1211)
  assert.equal(
    f.ownership.ownedEntries(f.actor.sourcePath).some((row: any) => row.id === acquired.id),
    false,
  )
  assert.equal(f.ownership.ownedEntries(f.content.stockId).filter((row: any) => row.id === acquired.id).length, 1)
  const committed = state(f),
    pools = f.used()
  wire.server.nativeBloodRecords = projectBlood
  assert.equal((await wire.command(1, acquired.page, offer)).code, 'REPLAYED_COMMAND')
  assert.equal((await wire.command(2, acquired.page, offer)).code, 'MERCHANT_EXPIRED')
  assert.equal(state(f), committed)
  f.assertUsed(pools)
})
