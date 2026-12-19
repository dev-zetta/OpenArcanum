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
      contents: `export {default as AuthorityOriginalMerchants} from './server/authority/AuthorityOriginalMerchants';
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

/** Snapshots below contain bounded scalar records only, never pooled ECS or
 * Manager graphs, even on an assertion failure. */
function state(f: any) {
  const script = f.engine.snapshot(),
    money = f.gold.checkpoint(),
    items = f.itemBirths.checkpoint(),
    ownership = f.ownership.checkpointStates(),
    social = f.social.snapshot()
  assert.ok(
    ownership.items.length < 256 && ownership.owners.length < 128 && social.flags.length < 128,
    'owned fixture remains bounded',
  )
  return {
    script: {
      clockMs: script.clockMs,
      rng: script.rng,
      randomProfile: script.randomProfile,
      nextCall: script.nextCall,
      off: { ...script.off },
      scheduled: script.scheduled.map((row: any) => ({
        id: row.id,
        dueMs: row.dueMs,
        event: row.event && { ...row.event },
      })),
    },
    money: {
      version: money.version,
      allocator: money.allocator,
      births: money.births.map((row: any) => ({ ...row, location: [...row.location] })),
      caches: money.caches.map((row: any) => ({ ...row })),
      quantities: money.quantities.map((row: any) => ({ ...row })),
    },
    itemAllocator: items.allocator,
    nativeBirths: items.births.length,
    owners: ownership.owners.map((row: any) => ({
      id: row.id,
      items: row.items.map((item: any) => ({ id: item.id, slot: item.slot })),
    })),
    items: ownership.items.map((row: any) => ({
      id: row.id,
      parent: row.parent,
      slot: row.slot,
      inventoryLocation: row.inventoryLocation,
      identified: row.identified,
      location: row.location && [...row.location],
      mapId: row.mapId,
    })),
    destroyed: ownership.destroyed.map((row: any) => ({ id: row.id })),
    flags: social.flags.map((row: any) => ({ ...row })),
    party: social.party.members.map((row: any) => ({ id: row.id, leaderId: row.leaderId, state: row.state })),
    reaction: social.reaction.npcs.map((row: any) => ({
      id: row.id,
      slots: row.slots.map((slot: any) => ({ pcId: slot.pcId, level: slot.level, time: slot.time })),
    })),
  }
}

async function fixture() {
  const f = await originalStockRefreshFixture(api, { near: true }),
    socket = {},
    npc = f.manager.entities.get(f.bornId)
  assert.ok(npc && npc !== f.entities.get(f.content.sourceNpcId), 'merchant uses the retained active copy')
  let current: { draft: any; effects: any } | null = null,
    pendingParty: { draft: any; leader: string; pcLeader: string } | null = null,
    epoch = 1,
    dialogueOpen = true,
    closeCalls = 0
  const options = {
    player: f.actor,
    stockId: f.content.stockId,
    ownership: f.ownership,
    gold: f.gold,
    inventory: f.host,
    refresh: f.due,
    social: f.social,
    scripts: f.scripts,
    mapEpoch: () => epoch,
    leaderId: (id: string, draft: any) =>
      pendingParty?.draft === draft && id === f.bornId
        ? pendingParty.leader
        : current?.draft === draft
          ? current.effects.leaderId(id)
          : f.social.leaderId(id),
    pcLeaderId: (id: string, draft: any) =>
      pendingParty?.draft === draft && id === f.bornId
        ? pendingParty.pcLeader
        : current?.draft === draft
          ? current.effects.pcLeaderId(id)
          : f.social.pcLeaderId(id),
    itemLabel: (id: string) => `Owned stock ${f.content.fixedItems.findIndex((row: any) => row.sourceId === id)}`,
  }
  const merchants = new api.AuthorityOriginalMerchants(options)
  const prepareOpen = (extra?: (draft: any, page: any) => void, service = merchants) => {
    let page: any
    const transaction = f.engine.prepareDraft(
      (draft: any) => {
        const effects = f.social.draft(f.actor, draft)
        current = { draft, effects }
        try {
          effects.begin(f.bornId)
          page = service.open(socket, f.actor, npc, 'Owned source merchant', draft, () => {
            closeCalls++
            effects.close(f.bornId)
            let applied = false
            draft.enlist({
              apply() {
                assert.equal(dialogueOpen, true)
                dialogueOpen = false
                applied = true
              },
              rollback() {
                if (applied) {
                  dialogueOpen = true
                  applied = false
                }
              },
            })
          })
          for (const participant of effects.prepare()) draft.enlist(participant)
          extra?.(draft, page)
        } catch (error) {
          effects.discard()
          throw error
        } finally {
          current = null
          pendingParty = null
        }
      },
      { scriptId: 'owned:merchant-B', line: 12 },
    )
    return { transaction, page }
  }
  const open = () => {
    const result = prepareOpen()
    result.transaction.commit()
    result.transaction.flushEffects()
    return result.page
  }
  return {
    ...f,
    socket,
    npc,
    merchants,
    merchantOptions: options,
    prepareOpen,
    open,
    dialogueOpen: () => dialogueOpen,
    closeCalls: () => closeCalls,
    resetDialogue: () => {
      dialogueOpen = true
    },
    setEpoch: (value: number) => {
      epoch = value
    },
    stageForcedFollower(draft: any) {
      // Source Gaylin is level24 while the owned PC is level1. Native JO's
      // ignore-capacity mode still rejects that level difference; the real
      // party force operation supplies this adverse hook branch instead.
      const party = f.social.party.draft()
      assert.equal(party.operate({ kind: 'join', npcId: f.bornId, leaderId: '0', mode: 'force' }), null)
      pendingParty = { draft, leader: party.leaderId(f.bornId), pcLeader: party.pcLeaderId(f.bornId) }
      assert.equal(pendingParty.pcLeader, '0')
      draft.enlist(party.prepare())
    },
  }
}

test('real merchant opening atomically sweeps Gold to the copied NPC, identifies source inventories, arranges and schedules saved22', async () => {
  const f = await fixture(),
    pcGold = f.gold.amount('0'),
    stockGold = f.gold.amount(f.content.stockId),
    rng = f.engine.snapshot().rng,
    stockBefore = f.ownership.ownedEntries(f.content.stockId).map((row: any) => row.id),
    copied = f.ownership.ownedEntries(f.bornId).map((row: any) => row.id)
  assert.equal(stockGold, 1143)
  assert.equal(f.npc.critter.goldId, null)
  assert.equal(f.gold.checkpoint().births.length, 0)
  const prepared = f.prepareOpen(),
    privatePage = prepared.page
  assert.equal(f.merchants.active, null)
  assert.equal(f.dialogueOpen(), true)
  assert.equal(f.closeCalls(), 1)
  assert.equal(f.gold.amount(f.content.stockId), stockGold)
  assert.equal(f.npc.critter.goldId, null)
  assert.equal(privatePage.closed, false)
  assert.equal(privatePage.merchantGold, stockGold)
  assert.equal(privatePage.items.length, 27)
  assert.match(privatePage.sessionId, /^[a-f0-9]{32}:[1-9]\d*$/)
  assert.equal(privatePage.targetId, f.bornId)
  assert.equal(privatePage.stockId, f.content.stockId)
  assert.ok(
    privatePage.items.every(
      (row: any) =>
        row.identified &&
        row.type !== 'Gold' &&
        row.inventoryArt.sourceEntry &&
        row.footprint.columns === 2 &&
        row.footprint.rows === 2,
    ),
  )
  assert.deepEqual(
    privatePage.items.map((row: any) => [row.id, row.inventoryLocation]),
    stockBefore.slice(1).map((id: string, index: number) => [id, Math.floor(index / 5) * 20 + (index % 5) * 2]),
  )
  prepared.transaction.commit()
  prepared.transaction.flushEffects()
  assert.equal(f.dialogueOpen(), false)
  assert.equal(f.merchants.active.targetId, f.bornId)
  assert.equal(f.merchants.active.pcId, '0')
  assert.ok(f.merchants.active.socket === f.socket, 'private lease retains exact owner socket')
  assert.equal(f.gold.amount('0'), pcGold)
  assert.equal(f.gold.amount(f.content.stockId), 0)
  assert.equal(f.gold.amount(f.bornId), stockGold)
  const birth = f.gold.checkpoint().births[0],
    pile = f.ownership.itemView(f.npc.critter.goldId)
  assert.equal(birth.id, f.npc.critter.goldId)
  assert.equal(birth.prototypeId, 9076)
  assert.equal(birth.mapId, 'Owned')
  assert.deepEqual(birth.location, [f.npc.base.location.x, f.npc.base.location.y])
  assert.equal(typeof birth.terrainIdentity, 'string')
  assert.equal(pile.parent, f.bornId)
  assert.equal(pile.entity.gold.quantity, stockGold)
  assert.equal(pile.destroyed, false)
  assert.equal(f.ownership.isDestroyed(stockBefore[0]), true)
  for (const id of [...copied, ...privatePage.items.map((row: any) => row.id)])
    assert.equal(f.ownership.isIdentified(id), true)
  assert.ok((f.social.readFlags(f.bornId).npcFlags & 64) !== 0, 'real NPC insertion stages CheckWield')
  const saved = f.engine.snapshot()
  assert.equal(saved.scheduled.length, 1)
  assert.notEqual(saved.rng, rng)
  assert.deepEqual(saved.scheduled[0].event, {
    kind: 'original-stock-refresh',
    nativeType: 22,
    holderId: f.content.stockId,
  })
  assert.ok(
    saved.scheduled[0].dueMs >= saved.clockMs + 43200000 && saved.scheduled[0].dueMs <= saved.clockMs + 86400000,
  )
  f.due.validateQueue(saved)
  assert.ok(
    f.hooks.some((row: any) => row.point === 2 && row.id === stockBefore[0]),
    'real source Gold Destroy2 ran',
  )
  assert.ok(
    f.hooks.some((row: any) => row.point === 21 && row.id === birth.id && row.parent === f.bornId),
    'real recipient InsertItem21 ran',
  )
  const scalarActive = Object.keys(f.merchants.active).sort()
  assert.deepEqual(scalarActive, ['pcId', 'socket', 'targetId'])
  assert.equal('items' in f.merchants.active, false)
})

test('exact private closure tolerates a stale lease and paused host metadata without changing stock, Gold, RNG or dialogue', async () => {
  const f = await fixture(),
    page = f.open(),
    before = state(f)
  f.merchants.recordRevision(1)
  f.setEpoch(99)
  f.map.world.paused = true
  const result = f.merchants.close(f.socket, f.actor, f.bornId, page.sessionId)
  assert.deepEqual(result, { kind: 'merchant', closed: true, targetId: f.bornId, sessionId: page.sessionId })
  assert.equal(f.merchants.active, null)
  assert.equal(f.dialogueOpen(), false)
  assert.equal(f.closeCalls(), 1)
  assert.deepEqual(state(f), before)
  assert.throws(() => f.merchants.close(f.socket, f.actor, f.bornId, page.sessionId), { code: 'MERCHANT_EXPIRED' })
})

test('wrong socket, token, target and replacement actor cannot consume the exact lease or mutate its source state', async () => {
  const f = await fixture(),
    page = f.open(),
    before = state(f),
    pools = f.used()
  const replacementActor = { id: f.actor.id }
  for (const [socket, actor, target, token] of [
    [{}, f.actor, f.bornId, page.sessionId],
    [f.socket, replacementActor, f.bornId, page.sessionId],
    [f.socket, f.actor, f.content.sourceNpcId, page.sessionId],
    [f.socket, f.actor, f.bornId, `${page.sessionId}0`],
  ]) {
    assert.throws(() => f.merchants.close(socket, actor, target, token), { code: 'MERCHANT_EXPIRED' })
    assert.equal(f.merchants.active.targetId, f.bornId)
    assert.deepEqual(state(f), before)
    f.assertUsed(pools)
  }
  f.merchants.close(f.socket, f.actor, f.bornId, page.sessionId)
})

test('late participant failure restores lease, dialogue, source RNG/timer, identification, ownership and Gold allocations before replay', async () => {
  const f = await fixture(),
    before = state(f),
    pools = f.used(),
    registry = f.manager.entities
  let rejectedAllocation: object | undefined
  f.setHook((point: number, id: string, draft: any) => {
    const view = f.ownership.itemView(id, draft)
    if (point === 21 && view?.entity.base.type === 'Gold' && view.parent === f.bornId) rejectedAllocation = view.entity
  })
  const failed = f.prepareOpen((draft: any) => {
    draft.enlist({
      apply() {
        throw Error('owned late merchant fault')
      },
      rollback() {},
    })
  })
  const failedToken = failed.page.sessionId
  assert.throws(() => failed.transaction.commit(), /owned late merchant fault/)
  assert.equal(f.merchants.active, null)
  assert.equal(f.dialogueOpen(), true)
  assert.equal(f.npc.critter.goldId, null)
  assert.deepEqual(state(f), before)
  f.assertUsed(pools)
  assert.ok(f.manager.entities === registry, 'rolled-back opening preserves registry identity')
  assert.ok(rejectedAllocation !== undefined, 'failed opening reached a concrete unpublished Gold allocation')
  f.setHook(undefined)
  const page = f.open(),
    born = f.gold.checkpoint().births[0]
  assert.notEqual(page.sessionId, failedToken, 'a failed private capability is never reissued')
  assert.equal(born.sequence, before.money.allocator)
  assert.equal(f.gold.checkpoint().births.length, 1)
  assert.ok(
    f.ownership.itemView(f.npc.critter.goldId).entity === rejectedAllocation,
    'fresh opening safely reuses the exact rejected pooled allocation',
  )
  assert.equal(f.gold.amount('0'), 400)
  assert.equal(f.gold.amount(f.bornId), 1143)
  assert.throws(() => f.merchants.close(f.socket, f.actor, f.bornId, failedToken), { code: 'MERCHANT_EXPIRED' })
  f.merchants.close(f.socket, f.actor, f.bornId, page.sessionId)
})

test('discarded preparation publishes no lease or source effects and reuses its logical Gold allocation on a fresh opening', async () => {
  const f = await fixture(),
    before = state(f),
    pools = f.used(),
    prepared = f.prepareOpen()
  prepared.transaction.rollback()
  assert.equal(f.merchants.active, null)
  assert.equal(f.dialogueOpen(), true)
  assert.deepEqual(state(f), before)
  f.assertUsed(pools)
  const page = f.open()
  assert.notEqual(page.sessionId, prepared.page.sessionId)
  assert.equal(f.gold.checkpoint().births[0].sequence, before.money.allocator)
  assert.equal(f.gold.checkpoint().births.length, 1)
})

test('same-draft source Off, bad inventory flags and PC ItemStolen reject without publishing source state or allocations', async () => {
  for (const reason of ['off', 'inventory', 'pc-flags'] as const) {
    const f = await fixture(),
      before = state(f),
      pools = f.used()
    let undo = () => {}
    if (reason === 'inventory') {
      const item = f.ownership.itemView(f.content.fixedItems[1].sourceId).entity
      item.base.flags.remove('Inventory')
      undo = () => item.base.flags.add('Inventory')
    }
    if (reason === 'pc-flags') {
      f.actor.critter.flags.add('ItemStolen')
      undo = () => f.actor.critter.flags.remove('ItemStolen')
    }
    if (reason === 'off')
      f.setHook((point: number, _id: string, draft: any) => {
        if (point === 2) draft.invoke({ scriptId: 'owned:off', attacheeId: f.bornId })
      })
    assert.throws(() => f.prepareOpen(), /inactive|source|Inventory|inventory|critter flags|changed|unavailable/)
    undo()
    assert.equal(f.merchants.active, null)
    assert.equal(f.dialogueOpen(), true)
    assert.deepEqual(state(f), before)
    f.assertUsed(pools)
  }
})

test('Gold hooks cannot turn a merchant Off or make it a same-draft PC follower while publishing the browse lease', async () => {
  for (const reason of ['off', 'pc-off', 'party'] as const) {
    const f = await fixture(),
      before = state(f),
      pools = f.used()
    let fired = false
    f.setHook((point: number, _id: string, draft: any) => {
      if (point !== 21 || fired) return
      fired = true
      if (reason === 'off') draft.invoke({ scriptId: 'owned:off', attacheeId: f.bornId })
      else if (reason === 'pc-off') draft.invoke({ scriptId: 'owned:off', attacheeId: f.actor.id })
      else f.stageForcedFollower(draft)
    })
    assert.throws(
      () => f.prepareOpen(),
      /inactive|party-led|party during opening|player is unavailable|Unsupported script Off target/,
    )
    assert.equal(fired, true)
    assert.equal(f.merchants.active, null)
    assert.equal(f.dialogueOpen(), true)
    assert.deepEqual(state(f), before)
    f.assertUsed(pools)
  }
})

test('source drift between prepare and commit rejects before source state, lease or retained allocation can publish', async () => {
  for (const changed of ['pc-pose', 'pc-off', 'pc-life', 'merchant-life'] as const) {
    const f = await fixture(),
      before = state(f),
      pools = f.used(),
      prepared = f.prepareOpen()
    let undo: () => void
    if (changed === 'pc-pose') {
      f.actor.base.location.x++
      undo = () => {
        f.actor.base.location.x--
      }
    } else if (changed === 'pc-off' || changed === 'pc-life') {
      const key = changed === 'pc-off' ? 'scriptOff' : 'combatLife',
        prior = Object.getOwnPropertyDescriptor(f.actor, key)
      f.actor[key] = changed === 'pc-off' ? true : 'unconscious'
      undo = () => {
        if (prior) Object.defineProperty(f.actor, key, prior)
        else delete f.actor[key]
      }
    } else {
      f.npc.base.health.damage = 1
      undo = () => {
        f.npc.base.health.damage = 0
      }
    }
    assert.throws(() => prepared.transaction.commit(), /changed|source|pose|healthy/)
    undo()
    assert.equal(f.merchants.active, null)
    assert.equal(f.dialogueOpen(), true)
    assert.deepEqual(state(f), before)
    f.assertUsed(pools)
  }
})

test('socket retirement, rejoin generation, publication mutation and teardown revoke only the private lease', async () => {
  const f = await fixture(),
    first = f.open(),
    before = state(f)
  f.merchants.retire({})
  assert.equal(f.merchants.active.targetId, f.bornId)
  f.merchants.retire(f.socket)
  assert.equal(f.merchants.active, null)
  assert.deepEqual(state(f), before)
  assert.throws(() => f.merchants.close(f.socket, f.actor, f.bornId, first.sessionId), { code: 'MERCHANT_EXPIRED' })
  f.resetDialogue()
  const next = f.open()
  assert.notEqual(next.sessionId, first.sessionId)
  f.merchants.invalidateOnMutation()
  assert.equal(f.merchants.active.targetId, f.bornId, 'an opening survives its own initial publication')
  f.merchants.recordRevision(10)
  const afterOpen = state(f)
  f.merchants.invalidateOnMutation()
  assert.equal(f.merchants.active, null)
  assert.deepEqual(state(f), afterOpen)
  f.resetDialogue()
  const final = f.open(),
    afterFinal = state(f)
  f.merchants.dispose()
  assert.equal(f.merchants.active, null)
  assert.deepEqual(state(f), afterFinal)
  assert.throws(() => f.merchants.close(f.socket, f.actor, f.bornId, final.sessionId), { code: 'MERCHANT_EXPIRED' })
})

test('real services from another identical-ID world and inherited facade services are rejected at binding admission', async () => {
  const f = await fixture(),
    other = await fixture(),
    before = state(f),
    foreign = state(other)
  for (const replacement of [
    { gold: other.gold },
    { ownership: other.ownership },
    { inventory: other.host },
    { refresh: other.due },
    { social: other.social },
    { scripts: other.scripts },
    { player: other.actor },
    { inventory: Object.create(f.host) },
    { gold: Object.create(f.gold) },
    { ownership: Object.create(f.ownership) },
    { refresh: Object.create(f.due) },
    { social: Object.create(f.social) },
    { scripts: Object.create(f.scripts) },
  ]) {
    assert.throws(
      () => new api.AuthorityOriginalMerchants({ ...f.merchantOptions, ...replacement }),
      /binding|world|owner|services|source|required/,
    )
    assert.deepEqual(state(f), before)
    assert.deepEqual(state(other), foreign)
  }
})

test('a foreign live ScriptEngine draft cannot stage an opening in a world with identical source IDs', async () => {
  const f = await fixture(),
    other = await fixture(),
    before = state(f),
    foreign = state(other),
    pools = f.used(),
    otherPools = other.used()
  assert.throws(
    () =>
      other.engine.prepareDraft((draft: any) => {
        f.merchants.open(f.socket, f.actor, f.npc, 'Owned source merchant', draft, () =>
          assert.fail('foreign draft reached dialogue close'),
        )
      }),
    /draft|world|source|engine|transaction/i,
  )
  assert.equal(f.merchants.active, null)
  assert.equal(other.merchants.active, null)
  assert.deepEqual(state(f), before)
  assert.deepEqual(state(other), foreign)
  f.assertUsed(pools)
  other.assertUsed(otherPools)
})
