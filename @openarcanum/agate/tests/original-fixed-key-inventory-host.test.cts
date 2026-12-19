// SPDX-License-Identifier: GPL-3.0-or-later
// Real source loaders, Manager allocations and the sole inventory coordinator.
// Owned opcode41 hooks/maintenance test the native call order. This does not
// claim retail script gifts, NPC State/AI admission or source-world execution.
import type { ScriptInvocation } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { native, oid } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { originalStockAuthorityFixture } =
  require('./fixtures/authority-stock-refresh.cts') as import('./fixtures/authority-stock-refresh.cts').OwnedStockAuthorityFixture
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalKeyContent'; export * from './server/authority/OriginalKeyLifecycleContent';
    export {default as OriginalMerchantInventoryHost,readOriginalCapturedKeyInventoryFootprint} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/trade/OriginalInventoryGrid'; export * from './shared/scripting/ScriptApi';
    export {originalStartingInventoryEcsItemMatches} from './server/authority/OriginalStartingInventoryEcs';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {default as AuthorityNamedItemTransfers} from './server/authority/AuthorityNamedItemTransfers';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts'; export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths';
    export {default as AuthorityOriginalStockGeneration} from './server/authority/AuthorityOriginalStockGeneration';
    export * as objects from '@openarcanum/original-formats/maps/OriginalObject';
    export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';
    export * as socialRuntime from './server/dialogue/OriginalSocialCatalog';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-fixed-key-inventory-host.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const ownerGuid = 'F1000000-0000-4000-8000-000000000001',
  keyGuid = 'F1000000-0000-4000-8000-000000000002'
const ownerId = `Owned/Sector/0/0/Npc/${ownerGuid}.json`,
  keyId = `Owned/Sector/0/0/Key/${keyGuid}.json`,
  ringId = 'owned:unsupported-pc-ring'
async function fixture(t: import('node:test').TestContext, ring = false, capacity = 4000) {
  let content: any,
    keys: any,
    capture: any,
    key: any,
    owner: any,
    installed: Map<string, any>,
    capturedHost: any,
    transfers: any,
    ownership: any,
    gold: any
  const definitions = new Map<string, any>(),
    events: any[] = [],
    effects: string[] = []
  // Constructor injection only: the shared fixture creates the actual Host
  // once, before its one-time identification/grid/native profile bindings.
  // Each factory returns an exact base-class service; no subclass or prototype
  // rewriting substitutes for the production service identity checks.
  const fixtureApi = {
    ...api,
    OriginalMerchantInventoryHost: function (options: any) {
      capture = api.captureOriginalKeyLifecycle(content, { keys, entities: installed, ownership: options.ownership })
      capturedHost = new api.OriginalMerchantInventoryHost({
        ...options,
        capturedFixedKeys: capture,
        pcCarryCapacity: () => capacity,
      })
      return capturedHost
    },
    InventoryOwnership: function (map: any, actor: any, options: any) {
      if (ring) {
        // An actual unsupported owned Ring, without invented source ART or
        // lifecycle admission. Its real reciprocal PC list must stop a Key.
        actor.critter.inventory = [...actor.critter.inventory, { id: ringId, slot: actor.critter.inventory.length }]
        actor.critter.inventoryIndex++
      }
      ownership = new api.InventoryOwnership(map, actor, options)
      return ownership
    },
    AuthorityGold: function (options: any) {
      gold = new api.AuthorityGold(options)
      return gold
    },
    AuthorityItemLifecycle: function (options: any) {
      return new api.AuthorityItemLifecycle({
        ...options,
        reviewItem: (entity: any) => entity.base.type !== 'Key' && options.reviewItem?.(entity) === true,
        invokeHook(point: number, id: string, triggerer: string, draft: any, invocation: any) {
          events.push({
            kind: 'hook',
            point,
            id,
            triggerer,
            extra: null,
            parent: options.ownership.itemView(keyId, draft)?.parent,
          })
          return options.invokeHook(point, id, triggerer, draft, invocation)
        },
      })
    },
    AuthorityWholeItemTransfer: function (options: any) {
      transfers = new api.AuthorityWholeItemTransfer({
        ...options,
        insertionHost(id: string, recipient: string, draft: any) {
          events.push({ kind: 'grid', recipient })
          return options.insertionHost(id, recipient, draft)
        },
        invokeHook(point: number, id: string, triggerer: string, extra: string | null, draft: any, invocation: any) {
          events.push({
            kind: 'hook',
            point,
            id,
            triggerer,
            extra,
            parent: options.ownership.itemView(keyId, draft)?.parent,
          })
          return options.invokeHook(point, id, triggerer, extra, draft, invocation)
        },
        finalizeKeyInsertion(id: string, recipient: string, draft: any) {
          events.push({ kind: 'key-finalizer', id, recipient, parent: options.ownership.itemView(id, draft)?.parent })
          capturedHost.assertKeyInsertionFinalizerNoop(id, recipient, draft)
        },
        cancelDecay(id: string, draft: any, invocation: any) {
          events.push({ kind: 'cancel', id })
          return options.cancelDecay(id, draft, invocation)
        },
        scheduleDecay(id: string, delay: number, draft: any, invocation: any) {
          events.push({ kind: 'schedule', id, delay })
          return options.scheduleDecay(id, delay, draft, invocation)
        },
      })
      return transfers
    },
    AuthorityScripts: function (...args: any[]) {
      const prior = args[2]
      args[2] = {
        contentIdentity: prior.contentIdentity,
        resolve: (id: string) => definitions.get(id) ?? prior.resolve(id),
      }
      args[4] = (effect: any) => {
        if (typeof effect.text === 'string') effects.push(effect.text)
      }
      args[7] = {
        ...args[7],
        itemTransfers: new api.AuthorityNamedItemTransfers(ownership, transfers, gold.transactions),
      }
      return Reflect.construct(api.AuthorityScripts, args)
    },
  }
  const f = await originalStockAuthorityFixture(fixtureApi, {
    async installWorld({ source, documents, manager, map, entities, attach }: any) {
      map.engine = { events: map.world.events }
      const files = source.files as Map<string, Buffer>,
        put = (name: string, value: unknown) => {
          const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
          files.set(name, bytes)
          return { path: name, sha256: createHash('sha256').update(bytes).digest('hex') }
        }
      // Native item key = number + 20*(subtype + 50*itemType): these AIDs
      // have number/subtype0 and itemType6, hence MES6000 for both dispositions.
      const visualSources: any = {
        itemGround: put('key/item_ground.mes', Buffer.from('{6000}{owned-key-ground.ART}')),
        itemInventory: put('key/item_inven.mes', Buffer.from('{6000}{owned-key-inventory.ART}')),
        arts: [],
      }
      const artOptions = {
          mes: new Map([
            ['art/item/item_ground.mes', new Map([[6000, 'owned-key-ground.ART']])],
            ['art/item/item_inven.mes', new Map([[6000, 'owned-key-inventory.ART']])],
          ]),
        },
        visuals = new Map<number, any>()
      for (const [aid, width, height] of [
        [0x60000006, 5, 9],
        [0x60001006, 33, 32],
      ]) {
        const resolved = formats.resolveOriginalVisualArt(aid, artOptions),
          bytes = artwork([{ width, height }]),
          art = formats.parseArt(bytes, resolved.sourceEntry)
        visuals.set(
          aid,
          formats.applyOriginalVisualArtPresentation(resolved, {
            sourceFlags: art.header.flags,
            storedRotations: art.storedRotations,
            framesPerRotation: art.header.framesPerRotation,
            paletteSlots: art.palettes.map(p => p.slot),
            sourceSha256: art.sha256,
          }).visual,
        )
        visualSources.arts.push({ rawId: aid, sourceEntry: resolved.sourceEntry, file: put(`key/${aid}.ART`, bytes) })
      }
      const resolveArt = (aid: number) => visuals.get(aid >>> 0),
        prototype = native('Key', 12080, 'owned/host-key.pro', 'prototype', {
          CURRENT_AID: 0x60000006,
          AID: 0x60000006,
          ITEM_INV_AID: 0x60001006,
          DESTROYED_AID: -1,
          LIGHT_AID: -1,
          ITEM_PARENT: oid(0),
          ITEM_FLAGS: 0,
          ITEM_WEIGHT: 1,
          ITEM_MAGIC_WEIGHT_ADJ: 0,
          ITEM_WORTH: 0,
          SCRIPTS_IDX: null,
          SPELL_FLAGS: 0,
          ITEM_SPELL_1: 10000,
          ITEM_SPELL_2: 10000,
          ITEM_SPELL_3: 10000,
          ITEM_SPELL_4: 10000,
          ITEM_SPELL_5: 10000,
          HP_PTS: 200,
          BLIT_SCALE: 100,
          BLIT_ALPHA: 255,
          BLIT_COLOR: 16777215,
        })
      const mobile = native(
        'Key',
        12080,
        'owned/host-key.mob',
        'mobile',
        {
          LOCATION: { kind: 'int64', low: 20, high: 21 },
          FLAGS: 0x1004,
          OFFSET_X: 38,
          OFFSET_Y: -1,
          ITEM_PARENT: oid(2, ownerGuid),
          ITEM_INV_LOCATION: 0,
          ITEM_FLAGS: 0x22002,
          KEY_KEY_ID: 90,
          NAME: 4400,
        },
        keyGuid,
      )
      const raw = formats.projectOriginalEntity(mobile.record, prototype.record, {
        mapName: map.id,
        resolveArt,
      }).document
      assert.equal(
        formats.projectOriginalEntity(mobile.record, prototype.record, { mapName: map.id, resolveArt }).relativePath,
        keyId,
      )
      raw.Item!.parent = ownerId
      documents.set(
        '12080',
        formats.projectOriginalEntity(prototype.record, prototype.record, {
          mapName: map.id,
          prototype: true,
          resolveArt,
        }).document,
      )
      documents.set('17000', {
        Base: { type: 'Npc', prototype: 17000, location: [20, 21], offset: [0, 0], flags: [] },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [], goldId: null },
        Npc: { flags: [] },
      })
      await manager.loadPrototype('12080', '12080')
      await manager.loadPrototype('17000', '17000')
      owner = attach(
        await manager.newEntity(ownerId, {
          Base: { prototype: 17000 },
          Critter: { inventory: [{ id: keyId, slot: 0 }], inventoryIndex: 1 },
        }),
        ownerId,
      )
      key = attach(await manager.newEntity(keyId, structuredClone(raw)), keyId)
      entities.set(ownerId, owner)
      entities.set(keyId, key)
      if (ring) {
        documents.set('13080', {
          Base: { type: 'KeyRing', prototype: 13080, location: [3, 4], offset: [0, 0], flags: [] },
          Item: { parent: null, invLocation: 0, flags: [] },
          KeyRing: { flags: [], keys: [] },
        })
        await manager.loadPrototype('13080', '13080')
        const entity = attach(
          await manager.newEntity(ringId, {
            Base: { type: 'KeyRing', prototype: 13080, location: [3, 4], offset: [0, 0], flags: ['Inventory'] },
            Item: { parent: '16086.json', invLocation: 6, flags: [] },
            KeyRing: { flags: [], keys: [] },
          }),
          ringId,
        )
        entities.set(ringId, entity)
      }
      source.reader.world.push(
        { sourcePath: ownerId, mapId: 'Owned', type: 'Npc', prototype: 17000, role: 'source' },
        { sourcePath: keyId, mapId: 'Owned', type: 'Key', prototype: 12080, role: 'source' },
      )
      const facts = {
        format: 'openarcanum-original-key-object-facts',
        version: 1,
        sourcePath: keyId,
        type: 'Key',
        prototypeId: 12080,
        mobile: mobile.record,
        prototype: prototype.record,
        effectiveFields: formats.resolveOriginalEntityFields(mobile.record, prototype.record),
      }
      const keyDocument = {
        format: 'openarcanum-original-keys',
        version: 1,
        profile: 'fixed-source-keys-v1',
        sourceProfile: 'archive-editor-mob-v1',
        prototypes: [
          {
            prototypeId: 12080,
            source: put('key/key.pro', prototype.bytes),
            facts: put('key/pro-facts.json', prototype.record),
          },
        ],
        items: [{ sourceId: keyId, source: put('key/key.mob', mobile.bytes), facts: put('key/mob-facts.json', facts) }],
      }
      const reader = {
        world: source.reader.world,
        readBytes: async (name: string) => files.get(name),
        readJson: async (name: string) => JSON.parse(files.get(name)!.toString()),
      }
      keys = await api.loadOriginalKeyContent(keyDocument, reader)
      content = await api.loadOriginalKeyLifecycleContent(
        {
          format: 'openarcanum-original-key-lifecycle',
          version: 1,
          profile: 'fixed-source-key-lifecycle-v1',
          sourceProfile: 'archive-editor-mob-v1',
          keys: put('key/OriginalKeys.json', keyDocument),
          visualSources,
        },
        { ...reader, keys },
      )
      installed = entities
    },
  })
  // Explicit authored NPC maintenance over the actual Flags allocation. It
  // participates in the same real engine transaction, without claiming that
  // the owned NPC has the retail social/AI catalogue or equipment behavior.
  const maintenance = new WeakMap<object, { before: Set<string>; next: Set<string>; applied: boolean }>()
  f.setSocial(
    {
      stageNpcCheckWield(id: string, draft: any) {
        assert.equal(id, ownerId)
        events.push({ kind: 'owned-CheckWield', id })
        if (maintenance.has(draft)) return
        const flags = owner.npc.flags,
          before = flags._set as Set<string>,
          state = { before, next: new Set([...before, 'CheckWield']), applied: false }
        maintenance.set(draft, state)
        const exact = (expected: Set<string>) =>
          assert.ok(
            owner.npc.flags === flags && flags._set === expected,
            'owned NPC maintenance retains its exact Flags allocation',
          )
        draft.enlist({
          apply() {
            exact(state.before)
            Object.defineProperty(flags, '_set', {
              value: state.next,
              writable: true,
              configurable: true,
              enumerable: true,
            })
            state.applied = true
          },
          preflightRollback() {
            if (state.applied) exact(state.next)
          },
          rollback() {
            if (state.applied) {
              exact(state.next)
              Object.defineProperty(flags, '_set', {
                value: state.before,
                writable: true,
                configurable: true,
                enumerable: true,
              })
              state.applied = false
            }
          },
        })
      },
      finalizeDraft() {},
    },
    { carryCapacity: () => capacity },
  )
  const define = (id: string, handler: (ctx: any) => unknown) =>
    definitions.set(id, api.defineScript({ id, name: id, realm: 'server', entryPoints: { 0: handler } }))
  define('owned:key-gift', ctx => {
    ctx.shared.variable(31).value++
    ctx.at(41)
    ctx.game.actions.transferItem(4400, ctx.attachee, ctx.playerObject)
    ctx.shared.variable(32).value++
    return api.flow.runDefault()
  })
  const giftInvocation: ScriptInvocation = { ...f.invocation, scriptId: 'owned:key-gift', attacheeId: ownerId }
  const prepareGift = () => f.engine.prepare(giftInvocation)
  const installHook = (handler: (ctx: any, point: number, draft: any) => unknown) => {
    let currentPoint = 0,
      currentDraft: any
    define('owned:key-hook', ctx => handler(ctx, currentPoint, currentDraft))
    f.setHook((point: number, id: string, draft: any) => {
      currentPoint = point
      currentDraft = draft
      const event = events.at(-1)
      const invocation: ScriptInvocation = {
        ...giftInvocation,
        scriptId: 'owned:key-hook',
        attachmentPoint: point,
        attacheeId: id,
        triggererId: event?.triggerer ?? '0',
        extraId: event?.extra ?? null,
      }
      return draft.invoke(invocation)
    })
  }
  t.after(() => {
    f.scripts.dispose()
    f.itemBirths.clear()
    f.gold.clear()
  })
  const stage = (draft: any) => {
    const removal = f.ownership.stageForcedRemoval(keyId, ownerId, draft),
      insertion = f.host.nativeItemInsertionHost(keyId, '0', draft)
    assert.equal(insertion.keyRingPresent(), false)
    assert.equal(insertion.readIncomingWeight(), 1)
    const result = api.checkOriginalInventoryInsertion(insertion)
    assert.equal(result.code, 0)
    assert.equal(result.inventoryLocation, 4, '2x1 source icon uses the first free real PC cells')
    f.ownership.stageItemInsertion(keyId, '16086.json', result.inventoryLocation, draft, removal)
    f.host.assertKeyInsertionFinalizerNoop(keyId, '0', draft)
    f.host.assertHeldNativeItemDecayNoop(keyId, draft)
    return result.inventoryLocation
  }
  return {
    ...f,
    key,
    owner,
    capture,
    keyContent: content,
    stage,
    events,
    effects,
    define,
    installHook,
    prepareGift,
    giftInvocation,
  }
}
function scalars(f: any) {
  const row = f.ownership.itemView(keyId),
    state = f.engine.snapshot()
  return {
    parent: row.parent,
    grid: row.invLocation,
    location: [...row.location],
    identified: f.ownership.isIdentified(keyId),
    sourceCount: f.ownership.ownedEntries(ownerId).length,
    pcCount: f.ownership.ownedEntries('0').length,
    rng: state.rng,
    scheduled: state.scheduled.length,
  }
}

test('fixed Key uses source inventory ART, native weight and identification without merchant membership', async t => {
  const f = await fixture(t),
    source = f.capture.source(f.key)
  assert.equal(f.host.reviewNativeItem(f.key), true)
  assert.equal(f.host.itemGridSource(f.key), 0)
  assert.equal(f.host.weight(f.key), 1)
  assert.equal(f.host.footprint(f.key).columns, 2)
  assert.equal(f.host.footprint(f.key).rows, 1)
  assert.equal(source.inventoryArt.rawId, 0x60001006)
  assert.equal(source.inventoryArt.width, 33)
  assert.equal(source.groundArt.width, 5)
  assert.equal(f.host.identificationSource(f.key).join(','), 'WontSell,Persistent,NoDecay')
  assert.equal(f.ownership.isIdentified(keyId), false)
  const tx = f.prepare((draft: any) => {
    f.stage(draft)
    f.ownership.identifyItems([keyId], draft)
    f.host.assertInventoryRepairNoop('0', draft)
    assert.equal(f.host.barterItemFacts(keyId, draft), null)
    assert.equal(f.host.saleItemFacts(keyId, draft), null)
    assert.equal(
      f.host.pcSaleRows(draft).some((row: any) => row.id === keyId),
      false,
    )
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.ownership.itemView(keyId).parent, '16086.json')
  assert.equal(f.ownership.isIdentified(keyId), true)
  assert.equal(f.key.item.flags.has('NoDecay'), true)
  assert.equal(f.key.item.flags.has('Identified'), true)
  f.capture.assertCurrent(keyId)
})

test('fixed Key held pose/grid and identification survive same-world rewind and fresh services restore', async t => {
  const f = await fixture(t),
    before = f.state(),
    initial = scalars(f),
    tx = f.prepare((draft: any) => {
      f.stage(draft)
      f.ownership.identifyItems([keyId], draft)
    })
  tx.commit()
  tx.flushEffects()
  const saved = f.state()
  assert.equal(f.ownership.itemView(keyId).invLocation, 4)
  assert.equal(f.key.base.offset.x, 38)
  assert.equal(f.key.base.offset.y, -1)
  const rewind = f.restore(before)
  rewind.apply()
  rewind.publish()
  assert.deepEqual(scalars(f), initial)
  const replay = f.restore(saved)
  replay.apply()
  replay.publish()
  assert.equal(f.ownership.itemView(keyId).parent, '16086.json')
  const fresh = await fixture(t),
    restore = fresh.restore(saved)
  restore.apply()
  restore.publish()
  assert.equal(fresh.ownership.itemView(keyId).parent, '16086.json')
  assert.equal(fresh.ownership.itemView(keyId).invLocation, 4)
  assert.equal(fresh.ownership.isIdentified(keyId), true)
  assert.equal(fresh.key.base.location.x, 21)
  assert.equal(fresh.key.base.location.y, 20)
  fresh.capture.assertCurrent(keyId)
})

test('Key insertion rejects stock/NPC recipients and the common source profile rejects an unsupported reciprocal PC Ring', async t => {
  const f = await fixture(t),
    before = scalars(f)
  for (const recipient of [f.content.stockId, ownerId])
    assert.throws(
      () => f.prepare((draft: any) => f.host.nativeItemInsertionHost(keyId, recipient, draft)),
      /controlled PC|outside/,
    )
  assert.deepEqual(scalars(f), before)
  // Full PC repair/footprint admission rejects the actual unreviewed Ring even
  // before insertion. Do not bypass that guard merely to reach a later lookup.
  await assert.rejects(fixture(t, true), /footprint|reviewed startup|KeyRing|unsupported/)
})

test('late source replacement prevents the sole item commit and leaves retained Key/PC ownership unchanged', async t => {
  const f = await fixture(t),
    before = scalars(f),
    tx = f.prepare((draft: any) => {
      draft.random(1, 100)
      f.stage(draft)
    }),
    item = f.key.item
  f.key.item = { ...item }
  assert.throws(() => tx.commit(), /Key|source|metadata|changed/)
  f.key.item = item
  assert.deepEqual(scalars(f), before)
  assert.ok(f.ownership.items.get(keyId).entity === f.key, 'source fault retains exact Key record')
  f.capture.assertCurrent(keyId)
})

test('ordinary insufficient-carry insertion veto can commit read guards with the Key still held by its source NPC', async t => {
  const f = await fixture(t, false, 40),
    before = scalars(f),
    tx = f.prepare((draft: any) => {
      const insertion = f.host.nativeItemInsertionHost(keyId, '0', draft)
      assert.equal(api.checkOriginalInventoryInsertion(insertion).code, 1)
    })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(scalars(f), before)
  f.capture.assertCurrent(keyId)
})

test('later nested removal and default participant faults roll back Key grid, identification and RNG', async t => {
  const f = await fixture(t),
    before = scalars(f)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.stage(draft)
        f.ownership.stageForcedRemoval(keyId, '16086.json', draft)
      }),
    /Incomplete item removal|finish held|finalizer requires|reciprocal|removed/,
  )
  assert.deepEqual(scalars(f), before)
  const tx = f.prepare((draft: any) => {
    draft.random(1, 100)
    f.stage(draft)
    f.ownership.identifyItems([keyId], draft)
  }, true)
  assert.throws(() => tx.commit(), /owned late stock fault/)
  assert.deepEqual(scalars(f), before)
  assert.ok(f.ownership.itemView(keyId).entity === f.key, 'nested failure retains exact Key allocation')
  f.capture.assertCurrent(keyId)
})

test('Host rejects cloned, ducktyped and foreign-world fixed-Key capabilities before consuming metadata', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    options = Reflect.get(f.host, 'options')
  let reads = 0
  const fake = {
    contentIdentity: f.capture.contentIdentity,
    source() {
      reads++
      return f.capture.source(f.key)
    },
    assertCurrent() {},
    review() {
      return { apply() {}, rollback() {}, preflightRollback() {} }
    },
  }
  for (const provider of [{ ...f.capture }, fake, foreign.capture]) {
    assert.throws(
      () => new api.OriginalMerchantInventoryHost({ ...options, capturedFixedKeys: provider }),
      /captured|capture|ownership|binding|fixed.Key/i,
    )
  }
  assert.equal(reads, 0)
  f.capture.assertCurrent(keyId)
  foreign.capture.assertCurrent(keyId)
})

const callOrder = (events: any[]) => events.map(event => (event.kind === 'hook' ? event.point : event.kind))
test('real opcode41 gift uses native hook/finalizer order, preserves allocation and source flags, and rewinds one transaction', async t => {
  const f = await fixture(t),
    before = f.state(),
    registry = f.manager.entities,
    count = registry.size
  f.installHook((_ctx, point) => (point === 28 || point === 21 ? api.flow.skipDefault() : api.flow.runDefault()))
  const tx = f.prepareGift()
  assert.equal(tx.runDefault, true)
  assert.equal(f.key.item.parent, ownerId)
  assert.equal(f.owner.npc.flags.has('CheckWield'), false)
  assert.deepEqual(callOrder(f.events), [32, 'grid', 'owned-CheckWield', 28, 21, 'key-finalizer', 'cancel', 'schedule'])
  // Native466E00/467860 notifies Remove28 with the old effective parent;
  // held insertion replaces it before Insert21 without an intermediate drop.
  assert.deepEqual(
    f.events
      .filter(event => event.kind === 'hook')
      .map(({ point, id, triggerer, extra, parent }) => ({ point, id, triggerer, extra, parent })),
    [
      { point: 32, id: '0', triggerer: ownerId, extra: keyId, parent: ownerId },
      { point: 28, id: keyId, triggerer: ownerId, extra: null, parent: ownerId },
      { point: 21, id: keyId, triggerer: '0', extra: null, parent: '16086.json' },
    ],
  )
  const finalizer = f.events.find(event => event.kind === 'key-finalizer')
  assert.deepEqual(
    { id: finalizer.id, recipient: finalizer.recipient, parent: finalizer.parent },
    { id: keyId, recipient: '0', parent: '16086.json' },
  )
  assert.equal(f.events.at(-1).delay, 172800000)
  tx.commit()
  f.capture.assertCurrent(keyId)
  assert.ok(f.ownership.itemView(keyId).entity === f.key, 'opcode41 delivers the exact captured fixed allocation')
  assert.ok(
    f.manager.entities === registry && registry.get(keyId) === f.key,
    'script gift preserves the exact shared registry and item',
  )
  assert.equal(registry.size, count)
  assert.equal(f.ownership.itemView(keyId).invLocation, 4)
  assert.deepEqual(
    [f.key.base.location.x, f.key.base.location.y, f.key.base.offset.x, f.key.base.offset.y],
    [21, 20, 38, -1],
  )
  assert.deepEqual([...f.key.item.flags], ['WontSell', 'Persistent', 'NoDecay'])
  assert.equal(f.owner.npc.flags.has('CheckWield'), true)
  tx.rollback()
  assert.deepEqual(f.state(), before)
  assert.equal(f.owner.npc.flags.has('CheckWield'), false)
  f.capture.assertCurrent(keyId)
})

test('opcode41 ordinary Transfer32 veto commits nested script effects and continues the following row', async t => {
  const f = await fixture(t),
    before = scalars(f)
  f.installHook((ctx, point) => {
    assert.equal(point, 32)
    ctx.shared.variable(43).value++
    ctx.ui.message('owned permission evaluated', '0')
    return api.flow.skipDefault()
  })
  const tx = f.prepareGift()
  assert.equal(tx.runDefault, true)
  assert.deepEqual(callOrder(f.events), [32])
  assert.equal(f.effects.length, 0)
  assert.deepEqual(scalars(f), before)
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(scalars(f), before)
  const variables = f.engine.snapshot().shared.variables
  assert.equal(variables['owned:31'], 1)
  assert.equal(variables['owned:32'], 1)
  assert.equal(variables['owned:43'], 1)
  assert.deepEqual(f.effects, ['owned permission evaluated'])
  assert.equal(f.owner.npc.flags.has('CheckWield'), false)
})

test('opcode41 carry veto retains hook effects without removal, finalizer or eager list publication', async t => {
  const f = await fixture(t, false, 40),
    before = scalars(f)
  f.installHook((ctx, point) => {
    assert.equal(point, 32)
    ctx.shared.variable(43).value = 17
    return api.flow.runDefault()
  })
  const tx = f.prepareGift()
  assert.deepEqual(callOrder(f.events), [32, 'grid'])
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(scalars(f), before)
  assert.equal(f.engine.snapshot().shared.variables['owned:43'], 17)
  assert.equal(f.owner.npc.flags.has('CheckWield'), false)
  f.capture.assertCurrent(keyId)
})

test('post-Insert21 finalizer uses the original recipient and rejects a nested ground outcome atomically', async t => {
  const f = await fixture(t),
    before = f.state()
  f.installHook((ctx, point, draft) => {
    if (point === 21) {
      ctx.shared.variable(43).value = 17
      ctx.game.random(1, 100)
      const token = f.lifecycle.forceRemove(keyId, '0', draft, f.giftInvocation)
      f.ownership.finishDrop(keyId, token, { mapId: 'Owned', location: [22, 23] }, draft)
    }
    return api.flow.runDefault()
  })
  assert.throws(() => f.prepareGift(), /fixed Key finalizer requires the retained Key held by the controlled PC/)
  const finalizer = f.events.find(event => event.kind === 'key-finalizer')
  assert.deepEqual(
    { id: finalizer.id, recipient: finalizer.recipient, parent: finalizer.parent },
    { id: keyId, recipient: '0', parent: null },
  )
  assert.deepEqual(f.state(), before)
  assert.equal(f.owner.npc.flags.has('CheckWield'), false)
  assert.equal(f.effects.length, 0)
  f.capture.assertCurrent(keyId)
})

test('script gift no-match replay continues without hooks and saved held-Key state restores into fresh services', async t => {
  const f = await fixture(t),
    original = f.state(),
    tx = f.prepareGift()
  tx.commit()
  tx.flushEffects()
  const saved = f.state()
  f.events.length = 0
  const repeat = f.prepareGift()
  repeat.commit()
  repeat.flushEffects()
  assert.deepEqual(f.events, [])
  assert.equal(f.ownership.itemView(keyId).parent, '16086.json')
  assert.equal(f.ownership.ownedEntries(ownerId).length, 0)
  const rewind = f.restore(original)
  rewind.apply()
  rewind.publish()
  assert.equal(f.ownership.itemView(keyId).parent, ownerId)
  const replay = f.restore(saved)
  replay.apply()
  replay.publish()
  f.capture.assertCurrent(keyId)
  const fresh = await fixture(t),
    restored = fresh.restore(saved)
  restored.apply()
  restored.publish()
  fresh.capture.assertCurrent(keyId)
  assert.equal(fresh.ownership.itemView(keyId).parent, '16086.json')
  assert.equal(fresh.ownership.itemView(keyId).invLocation, 4)
  assert.deepEqual([...fresh.key.item.flags], ['WontSell', 'Persistent', 'NoDecay'])
  assert.deepEqual(
    [fresh.key.base.location.x, fresh.key.base.location.y, fresh.key.base.offset.x, fresh.key.base.offset.y],
    [21, 20, 38, -1],
  )
})

test('Key lifecycle admission does not authorize Key Destroy2 or a non-PC script gift', async t => {
  const f = await fixture(t),
    before = f.state()
  assert.throws(
    () => f.prepare((draft: any) => f.lifecycle.destroy(keyId, draft, f.giftInvocation)),
    /destruction has no reviewed ordinary lifecycle/,
  )
  assert.deepEqual(f.state(), before)
  assert.deepEqual(callOrder(f.events), [2])
  f.events.length = 0
  f.define('owned:key-npc-recipient', ctx => {
    ctx.game.actions.transferItem(4400, ctx.attachee, { id: f.content.sourceNpcId })
    return api.flow.runDefault()
  })
  assert.throws(
    () => f.engine.prepare({ ...f.giftInvocation, scriptId: 'owned:key-npc-recipient' }),
    /holder is outside|controlled PC/,
  )
  assert.deepEqual(callOrder(f.events), [32, 'grid'])
  assert.deepEqual(f.state(), before)
  f.capture.assertCurrent(keyId)
})

test('fixed-Key ground pickup and ground/destroyed/third-party checkpoints are rejected without publishing', async t => {
  const f = await fixture(t),
    before = f.state()
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        const token = f.ownership.stageForcedRemoval(keyId, ownerId, draft)
        f.ownership.finishDrop(keyId, token, { mapId: 'Owned', location: [22, 23] }, draft)
        f.nativeTransfers.transfer(keyId, '0', draft, f.giftInvocation)
      }),
    /fixed Key ground pickup requires/,
  )
  assert.deepEqual(f.state(), before)
  for (const kind of ['ground', 'destroyed', 'third-party'] as const) {
    const saved = structuredClone(before),
      item = saved.ownership.items.find((row: any) => row.id === keyId),
      owner = saved.ownership.owners.find((row: any) => row.id === ownerId)
    owner.items = []
    owner.inventoryIndex = 0
    item.parent = null
    item.inventoryLocation = -1
    if (kind === 'ground' || kind === 'destroyed')
      item.nativePose = { mapId: 'Owned', location: [22, 23], offset: [0, 0] }
    if (kind === 'ground') item.groundLocation = [22, 23]
    if (kind === 'destroyed') saved.ownership.destroyed.push({ id: keyId, location: [22, 23] })
    if (kind === 'third-party') {
      const stock = saved.ownership.owners.find((row: any) => row.id === f.content.stockId)
      item.parent = stock.id
      item.inventoryLocation = 100
      stock.items.push({ id: keyId, slot: stock.items.length })
      stock.inventoryIndex++
    }
    assert.throws(
      () => f.restore(saved),
      kind === 'destroyed' ? /Invalid destroyed item/ : /fixed Key checkpoint is outside source owner or held-PC scope/,
      kind,
    )
    assert.deepEqual(f.state(), before)
    f.capture.assertCurrent(keyId)
  }
})

test('late real coordinator failure rolls back opcode41 delivery, owned maintenance, script fields and RNG', async t => {
  const f = await fixture(t),
    before = f.state()
  f.installHook((ctx, point) => {
    if (point === 21) {
      ctx.shared.variable(43).value = 27
      ctx.game.random(1, 100)
    }
    return api.flow.runDefault()
  })
  const tx = f.prepare((draft: any) => {
    draft.invoke(f.giftInvocation)
  }, true)
  assert.throws(() => tx.commit(), /owned late stock fault/)
  assert.deepEqual(f.state(), before)
  assert.equal(f.owner.npc.flags.has('CheckWield'), false)
  assert.equal(f.effects.length, 0)
  assert.ok(f.ownership.itemView(keyId).entity === f.key, 'failed opcode41 gift keeps the exact source Key')
  f.capture.assertCurrent(keyId)
})

test('held Key footprint uses the original same-world lifecycle capability rather than its legacy bound-method facade', async t => {
  const f = await fixture(t),
    wrapped = Reflect.get(f.host, 'options').capturedFixedKeys,
    source = f.capture.source(f.key),
    read = () => api.readOriginalCapturedKeyInventoryFootprint(f.host, f.key, f.ownership)
  assert.equal(wrapped === f.capture, false, 'legacy common inventory paths retain their established bound facade')
  assert.throws(() => api.assertCapturedOriginalKeyLifecycle(wrapped, f.ownership), /uncaptured or foreign-world/)
  api.assertCapturedOriginalKeyLifecycle(f.capture, f.ownership)
  assert.deepEqual([source.inventoryArt.width, source.inventoryArt.height], [33, 32])
  assert.deepEqual(read(), { columns: 2, rows: 1 })
  assert.equal(Object.isFrozen(read()), true)
  let reviews = 0
  const reviewed = api.readOriginalCapturedKeyInventoryFootprint(f.host, f.key, f.ownership, <T,>(body: () => T): T => {
    reviews++
    body()
    return { columns: 1, rows: 1 } as unknown as T
  })
  assert.equal(reviews, 2, 'both actual captured source and current assertions cross the metadata fence')
  assert.deepEqual(
    reviewed,
    { columns: 2, rows: 1 },
    'a fence return value cannot replace actual byte-backed Key geometry',
  )
  f.capture.assertCurrent(keyId)
})

test('held Key footprint rejects foreign ownership, matching foreign allocation and copied Host before granting geometry', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  let reviews = 0
  const review = <T,>(body: () => T): T => {
    reviews++
    return body()
  }
  assert.throws(
    () => api.readOriginalCapturedKeyInventoryFootprint(f.host, f.key, other.ownership, review),
    /another world/,
  )
  assert.equal(reviews, 0, 'foreign world fails before a metadata supplier can run')
  assert.throws(
    () => api.readOriginalCapturedKeyInventoryFootprint(f.host, other.key, f.ownership),
    /allocation was substituted/,
  )
  assert.throws(
    () => api.readOriginalCapturedKeyInventoryFootprint({ ...f.host }, f.key, f.ownership),
    /source host expired|another world/,
  )
  assert.deepEqual(api.readOriginalCapturedKeyInventoryFootprint(f.host, f.key, f.ownership), { columns: 2, rows: 1 })
  assert.deepEqual(api.readOriginalCapturedKeyInventoryFootprint(other.host, other.key, other.ownership), {
    columns: 2,
    rows: 1,
  })
})

test('held Key geometry freshly reviews current Key facts and canonical identity and closes with the metadata facet', async t => {
  const f = await fixture(t),
    read = () => api.readOriginalCapturedKeyInventoryFootprint(f.host, f.key, f.ownership),
    nativeKeyId = f.key.key.keyId,
    prototype = f.manager.prototypes.get('12080')
  assert.deepEqual(read(), { columns: 2, rows: 1 })
  f.key.key.keyId = nativeKeyId + 1
  try {
    assert.throws(
      read,
      (error: unknown) =>
        error instanceof Error &&
        (error as { code?: unknown }).code === 'UNSUPPORTED_ORIGINAL_KEYS' &&
        error.message === 'Original keys: captured fixed key identity/descriptors changed',
    )
  } finally {
    f.key.key.keyId = nativeKeyId
  }
  assert.deepEqual(read(), { columns: 2, rows: 1 }, 'a later honest read freshly reviews the actual Key source')
  await f.manager.loadPrototype('12080', '12080')
  try {
    assert.throws(read, /prototype|Key|source/)
  } finally {
    f.manager.prototypes.set('12080', prototype)
  }
  assert.deepEqual(read(), { columns: 2, rows: 1 })
  f.capture.assertCurrent(keyId)
  f.host.disposeItemSpellSources()
  assert.throws(read, /source host expired|another world/)
  f.capture.assertCurrent(keyId)
})
