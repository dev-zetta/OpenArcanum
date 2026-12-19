// SPDX-License-Identifier: GPL-3.0-or-later
// Real source loaders, Manager allocations and the sole inventory coordinator.
// Owned DLG case9 adapter tests retain the existing byte-backed Key fixture.
// They do not claim a retail Lukan encounter or full failed-delivery ground service.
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
    export {default as OriginalMerchantInventoryHost} from './server/authority/OriginalMerchantInventoryHost';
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
    export {default as AuthorityDialogueItemGifts} from './server/authority/AuthorityDialogueItemGifts';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts'; export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths';
    export {default as AuthorityOriginalStockGeneration} from './server/authority/AuthorityOriginalStockGeneration';
    export * as objects from '@openarcanum/original-formats/maps/OriginalObject';
    export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';
    export * as socialRuntime from './server/dialogue/OriginalSocialCatalog';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-dialogue-item-gifts.ts',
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

const callOrder = (events: any[]) => events.map(event => (event.kind === 'hook' ? event.point : event.kind))
function gifts(f: any, scripts = f.scripts) {
  const namedTransfers = new api.AuthorityNamedItemTransfers(f.ownership, f.nativeTransfers, f.gold.transactions)
  return new api.AuthorityDialogueItemGifts({
    ownership: f.ownership,
    namedTransfers,
    nativeTransfers: f.nativeTransfers,
    lifecycle: f.lifecycle,
    scripts,
  })
}
const negative = Object.freeze({ nameId: 4400, direction: 'npc-and-substitute-to-pc' })
const unusedParty = Object.freeze({
  directFollowers() {
    throw Error('unused direct followers')
  },
  leaderId() {
    throw Error('unused leader')
  },
  pcLeaderId() {
    throw Error('unused PC leader')
  },
  substituteInventory() {
    throw Error('unused substitute')
  },
})

test('DLG negative NAME delivers the real captured Key with source-PC parent alias and no fallback service', async t => {
  const f = await fixture(t),
    service = gifts(f),
    registry = f.manager.entities,
    size = registry.size
  f.installHook((_ctx, point) => (point === 28 || point === 21 ? api.flow.skipDefault() : api.flow.runDefault()))
  const tx = f.prepare((draft: any) => {
    service.transfer(ownerId, negative, draft, unusedParty, f.giftInvocation)
    draft.setSharedFlag('owned', 81, 1)
  })
  assert.equal(f.key.item.parent, ownerId, 'preparation retains the physical source owner')
  assert.deepEqual(callOrder(f.events), [32, 'grid', 'owned-CheckWield', 28, 21, 'key-finalizer', 'cancel', 'schedule'])
  tx.commit()
  tx.flushEffects()
  assert.equal(f.ownership.itemView(keyId).parent, '16086.json')
  assert.equal(f.ownership.itemView(keyId).invLocation, 4)
  assert.equal(f.engine.snapshot().shared.flags['owned:81'], 1, 'later DLG effect shares the transaction')
  assert.equal(f.owner.npc.flags.has('CheckWield'), true)
  assert.deepEqual([...f.key.item.flags], ['WontSell', 'Persistent', 'NoDecay'])
  assert.ok(
    f.manager.entities === registry && registry.size === size && registry.get(keyId) === f.key,
    'delivery retains the exact source allocation',
  )
  f.capture.assertCurrent(keyId)
})

test('DLG own-inventory miss uses only reached substitute reads and continues without a gift', async t => {
  const f = await fixture(t),
    service = gifts(f),
    before = scalars(f),
    calls: string[] = []
  const party = {
    directFollowers() {
      throw Error('wrong sign follower search')
    },
    leaderId(id: string) {
      assert.equal(id, ownerId)
      calls.push('leader')
      return null
    },
    substituteInventory(id: string) {
      assert.equal(id, ownerId)
      calls.push('substitute')
      return null
    },
    pcLeaderId() {
      throw Error('no selected item has no failure continuation')
    },
  }
  const tx = f.prepare((draft: any) => {
    service.transfer(ownerId, { ...negative, nameId: 4401 }, draft, party, f.giftInvocation)
    draft.setSharedFlag('owned', 82, 1)
  })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(calls, ['leader', 'substitute'])
  assert.deepEqual(callOrder(f.events), [])
  assert.deepEqual(scalars(f), before)
  assert.equal(f.engine.snapshot().shared.flags['owned:82'], 1)
})

test('DLG real carry veto reaches forced removal then unavailable full ground continuation and poisons a caught fault', async t => {
  const f = await fixture(t, false, 40),
    service = gifts(f),
    before = f.state()
  f.installHook((ctx, point) => {
    if (point === 32) {
      ctx.shared.variable(43).value = 17
      ctx.game.random(1, 100)
    }
    return api.flow.runDefault()
  })
  let caught = false
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        try {
          service.transfer(ownerId, negative, draft, unusedParty, f.giftInvocation)
        } catch (error) {
          caught = true
          assert.match(String(error), /native466E50 requires the genuine ground service/)
        }
        draft.setSharedFlag('owned', 83, 1)
      }),
    /native466E50 requires the genuine ground service|fault|poison/i,
  )
  assert.equal(caught, true)
  assert.deepEqual(callOrder(f.events), [32, 'grid', 'owned-CheckWield', 28])
  assert.deepEqual(f.state(), before)
  assert.equal(f.owner.npc.flags.has('CheckWield'), false)
  f.capture.assertCurrent(keyId)
})

test('later genuine common participant failure rolls back delivered Key, script flags, RNG and NPC maintenance', async t => {
  const f = await fixture(t),
    service = gifts(f),
    before = f.state()
  f.installHook((ctx, point) => {
    if (point === 21) {
      ctx.shared.variable(43).value = 27
      ctx.game.random(1, 100)
    }
    return api.flow.runDefault()
  })
  const tx = f.prepare((draft: any) => {
    service.transfer(ownerId, negative, draft, unusedParty, f.giftInvocation)
    draft.setSharedFlag('owned', 84, 1)
  }, true)
  assert.throws(() => tx.commit(), /owned late stock fault/)
  assert.deepEqual(f.state(), before)
  assert.equal(f.owner.npc.flags.has('CheckWield'), false)
  assert.ok(f.ownership.itemView(keyId).entity === f.key, 'rollback retains the original captured Key')
  f.capture.assertCurrent(keyId)
})

test('DLG gift rejects foreign script-world construction, foreign drafts and unsupported signed input without writes', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    service = gifts(f),
    before = f.state(),
    foreignBefore = foreign.state()
  assert.throws(() => gifts(f, foreign.scripts), /Script world|script.*world|binding|player/i)
  assert.throws(
    () => foreign.prepare((draft: any) => service.transfer(ownerId, negative, draft, unusedParty, f.giftInvocation)),
    /active draft|INVALID_INVOCATION/,
  )
  for (const effect of [
    { nameId: -4400, direction: negative.direction },
    { nameId: 0x80000000, direction: negative.direction },
    { nameId: 0, direction: negative.direction },
    { nameId: 4400, direction: 'invented' },
  ]) {
    assert.throws(
      () => f.prepare((draft: any) => service.transfer(ownerId, effect, draft, unusedParty, f.giftInvocation)),
      /absolute NAME\/direction/,
    )
  }
  assert.deepEqual(f.state(), before)
  assert.deepEqual(foreign.state(), foreignBefore)
  assert.deepEqual(callOrder(f.events), [])
})
