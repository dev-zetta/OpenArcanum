// SPDX-License-Identifier: GPL-3.0-or-later
// Real AssetLoader filesystem reads plus genuine native-byte Source bindings.
// Independently encoded palette1 ART and native source MOB/PRO; no retail payload or Server/goal acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcCohortPlannerWorld } =
  require('./fixtures/original-npc-cohort-planner-world.cts') as import('./fixtures/original-npc-cohort-planner-world.cts').OriginalNpcCohortPlannerWorldFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalNpcEquipmentContent'",
        "export * from './server/authority/OriginalNpcDefenderEquipment'",
        "export {readOriginalNpcRecoveryZeroPoison} from './server/authority/OriginalNpcRecoveryQueries'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs,assertAuthorityOriginalNpcPlannerCanDispose} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs,captureOriginalNpcMotionInputSourceBaseline} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceRestore,prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        "export {default as SourceWorld} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {readOwnershipTerrainFlags} from './server/authority/InventoryOwnership'",
        "export {default as Flags} from './shared/Flags'",
        "export {default as Sector} from './shared/map/Sector'",
        "export {preparePartyPlacement} from './server/authority/AuthorityPartyPlacement'",
        "export {readAuthorityResourceRevision} from './server/authority/AuthorityResources'",
        "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {default as Aid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as Campaign} from './server/authority/OriginalCampaignState'",
        "export * from './server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
        "export {default as Resources, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
        "export {default as Social} from './server/authority/OriginalConversationState'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as ScriptEngine} from './shared/scripting/ScriptEngine'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression, LEVEL_EXPERIENCE} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground} from './server/authority/AuthoritySourceGroundOrder'",
        "export * from './server/authority/OriginalGroundSources'",
        "export * from './server/authority/OriginalGroundReferences'",
        "export * from './server/authority/OriginalRuntimeReferences'",
        "export * from './server/authority/OriginalSourceHistory'",
        "export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld'",
        "export {default as Doors} from './server/authority/DoorInteractions'",
        "export {default as ObjectLights} from './server/authority/AuthorityObjectLights'",
        "export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'",
        "export * from './server/authority/OriginalObjectLightContent'",
        "export {default as EyeCandyPool} from './server/authority/AuthorityEyeCandyPool'",
        "export {loadOriginalSpellEyeCandyContent, readOriginalSpellEyeCandyNativeFacts} from './server/authority/OriginalSpellEyeCandyContent'",
        "export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit'",
        "export {originalCurrentAidRotation, originalCurrentAidCritterRace} from './shared/entity/OriginalCurrentAid'",
        "export * from '@openarcanum/original-formats/art/OriginalEyeCandyArt'",
        "export * as formats from '@openarcanum/original-formats'",
        "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
        "export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'",
        "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export * as social from './server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-npc-motion-tests.ts',
      loader: 'ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext, ownedRegistry = false) {
  const f = await createOriginalNpcCohortPlannerWorld(t, api, {
      deferBackend: true,
      sourcePool: false,
      sourceBlitScale: 100,
      npcInventory: true,
      plannerFire: true,
      plannerSparse: 'partial',
      ownedRegistry,
    }),
    expected = (actor: any) => ({ sources: f.sources, manager: f.manager, map: f.map, actor }),
    human = api.captureOriginalNpcEquipmentContent(expected(f.lukan)),
    half = api.captureOriginalNpcEquipmentContent(expected(f.henchman))
  t.after(() => {
    human.dispose()
    half.dispose()
  })
  return { ...f, expected, human, half }
}
// These tests use genuine Source, Inventory, Reference and Script owners.
// Scalar Source ports below are explicit fixture reads; only the full Native
// replay establishes the real projectile's Source input lease integration.
function defenderEquipment(f: any, actor: any, metadata: any) {
  const fields: Record<number, string> = {
      1: 'CURRENT_AID',
      0x14: 'SPELL_FLAGS',
      0x57: 'ITEM_FLAGS',
      0x5b: 'ITEM_WORTH',
      0x5d: 'ITEM_INV_AID',
      0x5f: 'ITEM_USE_AID_FRAGMENT',
      0x60: 'ITEM_MAGIC_TECH_COMPLEXITY',
      0x96: 'ARMOR_FLAGS',
      0xd3: 'GENERIC_FLAGS',
    },
    source = (entity: any) =>
      entity === actor ? metadata.actorSource : api.readOriginalNpcEquipmentItem(metadata, entity),
    read = {
      intField(entity: any, id: number) {
        const row = source(entity)
        assert.equal(!!row, true)
        return id === 0x14f ? row.typeId : row.fields[fields[id]!] | 0
      },
      intArrayField(entity: any, id: number, index: number) {
        assert.equal(entity === actor && id === 0xdc, true)
        const cell = api.social.originalSocialIntCell(
          api.social.originalSocialActor(f.source.value, actor.sourcePath),
          'CRITTER_STAT_BASE_IDX',
          index,
        )
        assert.equal(cell.kind, 'value')
        return cell.value
      },
      location(entity: any) {
        return { low: entity.base.location.x, high: entity.base.location.y }
      },
    }
  return {
    bindings: {
      sources: f.sources,
      manager: f.manager,
      map: f.map,
      actor,
      player: f.player,
      scripts: f.engine,
      ownership: f.ownership,
      resources: f.resources,
      metadata,
      references: f.references,
    },
    ports: {
      assertCurrent() {
        api.assertOriginalNpcEquipmentContent(metadata, f.expected(actor))
      },
      read,
      unsupported(operation: string): never {
        throw Error('Reached owned defender boundary: ' + operation)
      },
    },
  }
}
function defenderInventory(f: any, actor: any) {
  const owner = f.ownership.inventoryOwnerView(actor.sourcePath)
  return JSON.stringify({
    count: owner.inventoryIndex,
    entries: owner.entries.map((entry: any) => {
      const row = f.ownership.itemView(entry.id)
      return { id: entry.id, slot: entry.slot, parent: row.parent, location: row.invLocation, destroyed: row.destroyed }
    }),
  })
}
test('defender equipment sweeps every empty slot and preserves actual target distance and empty weapon removal', async t => {
  const f = await fixture(t),
    metadata = api.captureOriginalNpcEquipmentContent(f.expected(f.npc))
  t.after(() => metadata.dispose())
  const { bindings, ports } = defenderEquipment(f, f.npc, metadata),
    before = defenderInventory(f, f.npc)
  let ordinary: any,
    focused: any,
    reads = 0
  const location = ports.read.location
  ports.read.location = (actor: any) => {
    reads++
    return location(actor)
  }
  const tx = f.engine.prepareHostDraft((draft: any) => {
    ordinary = api.maintainOriginalNpcDefenderEquipment(bindings, draft, 'all', null, ports)
    focused = api.maintainOriginalNpcDefenderEquipment(bindings, draft, 'all', f.lukan, ports)
  })
  tx.commit()
  assert.deepEqual(ordinary.slots, [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008])
  assert.deepEqual(focused.slots, ordinary.slots)
  assert.deepEqual(ordinary.inventoryCounts, Array(9).fill(0))
  assert.deepEqual(focused.inventoryCounts, ordinary.inventoryCounts)
  assert.equal(ordinary.targetDistanceReads, 0)
  assert.equal(focused.targetDistanceReads, 9)
  assert.equal(reads, 18)
  assert.equal(ordinary.emptyWeaponRemovals, 1)
  assert.equal(focused.emptyWeaponRemovals, 1)
  assert.equal(defenderInventory(f, f.npc), before)
})
test('defender equipment reads a real dense populated holder and refuses reached unsupported item effects', async t => {
  const f = await fixture(t),
    { bindings, ports } = defenderEquipment(f, f.lukan, f.human),
    before = defenderInventory(f, f.lukan)
  let observed: any
  const tx = f.engine.prepareHostDraft((draft: any) => {
    observed = api.maintainOriginalNpcDefenderEquipment(bindings, draft, 'weapon', f.npc, ports)
  })
  tx.commit()
  assert.deepEqual(observed.inventoryCounts, [3])
  assert.deepEqual(observed.slots, [1004])
  assert.equal(observed.targetDistanceReads, 1)
  assert.equal(observed.emptyWeaponRemovals, 1)
  assert.throws(
    () =>
      f.engine.prepareHostDraft((draft: any) =>
        api.maintainOriginalNpcDefenderEquipment(bindings, draft, 'all', f.npc, ports),
      ),
    /defender (occupied-slot removal|equipment ART validation|equipment insertion and effects)/,
  )
  assert.equal(defenderInventory(f, f.lukan), before)
})
test('defender equipment rejects a held-list change during its target location provider', async t => {
  const f = await fixture(t),
    metadata = api.captureOriginalNpcEquipmentContent(f.expected(f.npc))
  t.after(() => metadata.dispose())
  const { bindings, ports } = defenderEquipment(f, f.npc, metadata),
    count = f.npc.critter.inventoryIndex,
    location = ports.read.location
  let changed = false
  ports.read.location = (actor: any) => {
    if (!changed) {
      changed = true
      f.npc.critter.inventoryIndex = count + 1
    }
    return location(actor)
  }
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: any) =>
          api.maintainOriginalNpcDefenderEquipment(bindings, draft, 'all', f.lukan, ports),
        ),
      /changed|differs|inventory|physical close/i,
    )
  } finally {
    f.npc.critter.inventoryIndex = count
  }
  assert.equal(changed, true)
  api.assertOriginalNpcEquipmentContent(metadata, f.expected(f.npc))
})
test('defender recovery zero Poison checks its actual Resource profile and raw stat', async t => {
  const f = await fixture(t),
    metadata = api.captureOriginalNpcEquipmentContent(f.expected(f.npc))
  t.after(() => metadata.dispose())
  const { bindings } = defenderEquipment(f, f.npc, metadata)
  let observed: number | undefined
  const tx = f.engine.prepareHostDraft((draft: any) => {
    observed = api.readOriginalNpcRecoveryZeroPoison(bindings, draft)
  })
  tx.commit()
  assert.equal(observed, 0)
  const value = f.npc.critter.stats.poisonLevel
  try {
    f.npc.critter.stats.poisonLevel = 1
    assert.throws(
      () => f.engine.prepareHostDraft((draft: any) => api.readOriginalNpcRecoveryZeroPoison(bindings, draft)),
      /Original resource sources: resource allocation, source input or canonical prototype was superseded/,
    )
  } finally {
    f.npc.critter.stats.poisonLevel = value
  }
})
function restore(object: object, key: PropertyKey, value: PropertyDescriptor | undefined) {
  if (value) Object.defineProperty(object, key, value)
  else Reflect.deleteProperty(object, key)
}
function held(f: any, actor: any) {
  return f.ownership.inventoryOwnerView(actor.sourcePath).entries.map((row: any) => f.ownership.itemView(row.id).entity)
}

test('equipment content captures complete native mixed Human and HalfOgre inventory from genuine MOB and canonical PRO suppliers', async t => {
  const f = await fixture(t),
    humanItems = held(f, f.lukan),
    halfItems = held(f, f.henchman)
  assert.deepEqual(
    f.human.items.map((row: any) => [row.type, row.prototypeId, row.listSlot, row.sourceInvLocation]),
    [
      ['Armor', 8090, 0, 1006],
      ['Armor', 8152, 1, 0],
      ['Key', 12080, 2, 0],
    ],
  )
  assert.deepEqual(
    f.half.items.map((row: any) => [row.type, row.prototypeId, row.listSlot, row.sourceInvLocation]),
    [['Armor', 8127, 0, 1006]],
  )
  for (const [content, actor, items] of [
    [f.human, f.lukan, humanItems],
    [f.half, f.henchman, halfItems],
  ] as const) {
    api.assertOriginalNpcEquipmentContent(content, f.expected(actor))
    const ownerProof = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === actor.sourcePath)
    assert.deepEqual(content.actorSource.fields, ownerProof.effectiveFields)
    assert.deepEqual(content.actorSource.raw, ownerProof.projectedDocument)
    for (let index = 0; index < items.length; index++) {
      const item = items[index],
        source = api.readOriginalNpcEquipmentItem(content, item),
        proof = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === item.sourcePath)
      assert.equal(source === content.items[index], true, 'actual retained allocation selects its detached source row')
      assert.deepEqual(source.fields, proof.effectiveFields)
      assert.deepEqual(source.raw, proof.projectedDocument)
      // Source templates may be shared by read-only projections. Every nested
      // object must be independently owned and frozen, including flag arrays.
      const reviewTemplate = (template: unknown, imported: unknown): void => {
        if (template === null || typeof template !== 'object') return
        assert.equal(template === imported, false, 'Source template must not alias its imported document')
        assert.equal(Object.isFrozen(template), true, 'nested Source template must be immutable')
        for (const key of Object.keys(template)) {
          const field = Object.getOwnPropertyDescriptor(template, key)!
          assert.equal(Object.hasOwn(field, 'value'), true, 'Source template fields must be own DATA')
          reviewTemplate(field.value, (imported as Record<string, unknown>)[key])
        }
      }
      reviewTemplate(source.raw, proof.projectedDocument)
      assert.equal(source.mobile.sha256, proof.record.sourceSha256)
      assert.equal(source.prototype.sha256, proof.prototype.sourceSha256)
      assert.equal(source.nativeInventoryAid, proof.effectiveFields.ITEM_INV_AID >>> 0)
      assert.deepEqual(source.sourceWeight, {
        base: proof.effectiveFields.ITEM_WEIGHT,
        magicAdjustment: proof.effectiveFields.ITEM_MAGIC_WEIGHT_ADJ,
      })
      assert.equal(
        Object.isFrozen(source) &&
          Object.isFrozen(source.fields) &&
          Object.isFrozen(source.raw) &&
          Object.isFrozen(source.scriptSlots),
        true,
      )
    }
  }
  assert.equal(f.human.actorSource.prototypeId, 17106)
  assert.equal(f.half.actorSource.prototypeId, 17262)
  assert.notEqual(f.human.identity, f.half.identity)
  assert.equal(
    api.readOriginalNpcEquipmentItem(f.human, halfItems[0]),
    null,
    'metadata from another actor is not imported into this owner',
  )
  assert.equal(api.readOriginalNpcEquipmentItem(f.half, humanItems[0]), null)
})

test('equipment content rejects omitted reordered and nonreciprocal live initial inventory without creating Source authority', async t => {
  const f = await fixture(t),
    component = f.lukan.critter,
    inventory = component.inventory,
    index = component.inventoryIndex,
    items = held(f, f.lukan),
    item = items[1],
    parent = Object.getOwnPropertyDescriptor(item.item, 'parent')
  try {
    component.inventory = inventory.slice(0, 2)
    component.inventoryIndex = 2
    assert.throws(() => api.captureOriginalNpcEquipmentContent(f.expected(f.lukan)), /initial owner list differs/)
    component.inventory = [inventory[1], inventory[0], inventory[2]]
    component.inventoryIndex = index
    assert.throws(() => api.captureOriginalNpcEquipmentContent(f.expected(f.lukan)), /dense list.order differs/)
    component.inventory = inventory
    Object.defineProperty(item.item, 'parent', {
      value: f.henchman.sourcePath,
      writable: true,
      enumerable: true,
      configurable: true,
    })
    assert.throws(() => api.captureOriginalNpcEquipmentContent(f.expected(f.lukan)), /initial held location/)
  } finally {
    component.inventory = inventory
    component.inventoryIndex = index
    restore(item.item, 'parent', parent)
  }
  api.assertOriginalNpcEquipmentContent(f.human, f.expected(f.lukan))
  assert.equal(api.readOriginalNpcEquipmentItem(f.human, item) === f.human.items[1], true)
})

test('equipment content requires actual private provenance and refuses unknown Proxy inputs before traps', async t => {
  const f = await fixture(t),
    copy = { ...f.human },
    items = held(f, f.lukan)
  let traps = 0
  const foreign = new Proxy(items[0], {
    get() {
      traps++
      throw Error('unknown input trap')
    },
    getPrototypeOf() {
      traps++
      throw Error('unknown input prototype trap')
    },
  })
  assert.throws(() => api.assertOriginalNpcEquipmentContent(copy, f.expected(f.lukan)), /uncaptured/)
  assert.throws(
    () => api.captureOriginalNpcEquipmentContent({ ...f.expected(f.lukan), sources: { ...f.sources } }),
    /uncaptured/,
  )
  assert.throws(() => api.assertOriginalNpcEquipmentContent(f.human, f.expected(f.henchman)), /Source tuple differs/)
  assert.throws(
    () => api.captureOriginalNpcEquipmentContent({ ...f.expected(f.lukan), actor: foreign }),
    /genuine Source/,
  )
  assert.equal(api.readOriginalNpcEquipmentItem(f.human, foreign), null)
  const foreignMap = new Proxy(f.map, {
    get() {
      traps++
      throw Error('unknown Map trap')
    },
    getPrototypeOf() {
      traps++
      throw Error('unknown Map prototype trap')
    },
  })
  assert.throws(
    () => api.captureOriginalNpcEquipmentContent({ ...f.expected(f.lukan), map: foreignMap }),
    /actual Source actor.map/,
  )
  assert.equal(traps, 0)
  let expectedGetterCalls = 0
  const expected = f.expected(f.lukan)
  Object.defineProperty(expected, 'actor', {
    get() {
      expectedGetterCalls++
      f.human.dispose()
      return f.lukan
    },
    enumerable: true,
    configurable: true,
  })
  assert.throws(() => api.assertOriginalNpcEquipmentContent(f.human, expected), /own DATA source bindings/)
  assert.equal(expectedGetterCalls, 0, 'last tuple getter is refused before it could dispose the authenticated owner')
  f.human.dispose.call(copy)
  api.assertOriginalNpcEquipmentContent(f.human, f.expected(f.lukan))
  const getDescriptor = Object.getOwnPropertyDescriptor(Map.prototype, 'get')!,
    valueDescriptor = Object.getOwnPropertyDescriptor(Object.prototype, 'value'),
    define = Object.defineProperty,
    drop = Reflect.deleteProperty
  let inheritedValues = 0,
    mapGets = 0,
    unexpected: unknown,
    failure: unknown
  try {
    define(Map.prototype, 'get', {
      __proto__: null,
      get() {
        mapGets++
        return getDescriptor.value
      },
      configurable: true,
    } as PropertyDescriptor)
    define(Object.prototype, 'value', {
      __proto__: null,
      get() {
        inheritedValues++
        return getDescriptor.value
      },
      configurable: true,
    } as PropertyDescriptor)
    try {
      unexpected = api.captureOriginalNpcEquipmentContent(f.expected(f.lukan))
    } catch (error) {
      failure = error
    }
  } finally {
    define(Map.prototype, 'get', getDescriptor)
    if (valueDescriptor) define(Object.prototype, 'value', valueDescriptor)
    else drop(Object.prototype, 'value')
  }
  if (unexpected) (unexpected as { dispose(): void }).dispose()
  assert.match(String((failure as Error | undefined)?.message), /native current Manager registry required/)
  assert.equal(mapGets, 0)
  assert.equal(inheritedValues, 0, 'accessor descriptors are refused before inherited value getters')
  const nativeGet = WeakMap.prototype.get,
    path = Object.getOwnPropertyDescriptor(f.lukan, 'sourcePath'),
    canonical = f.manager.prototypes.get('17106')
  let changes = 0,
    repairs = 0,
    armed = true
  try {
    WeakMap.prototype.get = function (this: WeakMap<object, any>, key: object) {
      const value = Reflect.apply(nativeGet, this, [key])
      if (armed && key === f.lukan && value && typeof value === 'object' && Object.hasOwn(value, 'identity')) {
        changes++
        Object.defineProperty(f.lukan, 'sourcePath', { ...path, value: 'tampered-source-path' })
      }
      if (armed && key === canonical && changes) {
        repairs++
        restore(f.lukan, 'sourcePath', path)
      }
      return value
    }
    assert.throws(() => api.assertOriginalNpcEquipmentContent(f.human, f.expected(f.lukan)), /Raw planning DATA/)
    assert.equal(changes, 1)
    assert.equal(repairs, 0, 'first real loader-document provider closes before a later provider could repair it')
  } finally {
    armed = false
    WeakMap.prototype.get = nativeGet
    restore(f.lukan, 'sourcePath', path)
  }
  api.assertOriginalNpcEquipmentContent(f.human, f.expected(f.lukan))
  assert.equal(api.readOriginalNpcEquipmentItem(f.human, items[0]) === f.human.items[0], true)
})

test('equipment content preserves immutable source facts across current field changes without attesting a slot write', async t => {
  const f = await fixture(t),
    item = held(f, f.lukan)[1],
    source = api.readOriginalNpcEquipmentItem(f.human, item),
    location = Object.getOwnPropertyDescriptor(item.item, 'invLocation'),
    weight = Object.getOwnPropertyDescriptor(item.item, 'weight')
  assert.equal(
    f.ownership.isNativeItem(item.sourcePath),
    false,
    'content capture alone does not enroll the Ownership native writer',
  )
  try {
    Object.defineProperty(item.item, 'invLocation', {
      value: 1001,
      writable: true,
      enumerable: true,
      configurable: true,
    })
    Object.defineProperty(item.item, 'weight', { value: 999, writable: true, enumerable: true, configurable: true })
    assert.equal(
      api.readOriginalNpcEquipmentItem(f.human, item) === source,
      true,
      'lookup describes source, not current mutable projection',
    )
    assert.equal(source.sourceInvLocation, 0)
    assert.equal(source.sourceWeight.base, 1)
    assert.throws(
      () => f.ownership.validateCurrent(),
      /Item changed|item .*changed|ownership|source|grid|location|weight/i,
    )
  } finally {
    restore(item.item, 'invLocation', location)
    restore(item.item, 'weight', weight)
  }
  f.ownership.validateCurrent()
  assert.equal(api.readOriginalNpcEquipmentItem(f.human, item).sourceInvLocation, 0)
})

test('equipment content revokes actual retired allocations canonical replacements and disposed owners', async t => {
  const f = await fixture(t),
    item = held(f, f.lukan)[1],
    key = String(item.base.prototype),
    canonical = f.manager.prototypes.get(key),
    other = f.manager.prototypes.get('8090'),
    lease = f.manager.captureEntityAllocation(item)
  try {
    f.manager.prototypes.set(key, other)
    assert.throws(() => api.readOriginalNpcEquipmentItem(f.human, item), /canonical loader binding changed/)
  } finally {
    f.manager.prototypes.set(key, canonical)
  }
  assert.equal(api.readOriginalNpcEquipmentItem(f.human, item) === f.human.items[1], true)
  f.manager.removeEntity(item)
  assert.equal(lease.isCurrent(), false)
  assert.throws(
    () => api.readOriginalNpcEquipmentItem(f.human, item),
    /Raw planning DATA|allocation expired|binding changed/,
  )
  f.human.dispose()
  f.human.dispose()
  assert.throws(() => api.assertOriginalNpcEquipmentContent(f.human, f.expected(f.lukan)), /disposed/)
  api.assertOriginalNpcEquipmentContent(f.half, f.expected(f.henchman))
})

test('equipment content admits a real sealed initial Manager while retaining Source facts allocation and unknown input guards', async t => {
  const f = await fixture(t, true),
    registry = f.manager.entities,
    descriptor = Object.getOwnPropertyDescriptor(f.manager, 'entities')!,
    items = held(f, f.lukan),
    item = items[1],
    source = api.readOriginalNpcEquipmentItem(f.human, item),
    lease = f.manager.captureEntityAllocation(item)
  assert.equal(registry instanceof Map, false)
  assert.equal(Object.hasOwn(descriptor, 'value'), false)
  assert.equal(typeof descriptor.get, 'function')
  assert.equal(registry.get(item.id) === item, true)
  assert.equal(lease.isCurrent(), true)
  for (const [content, actor, rows] of [
    [f.human, f.lukan, items],
    [f.half, f.henchman, held(f, f.henchman)],
  ] as const) {
    api.assertOriginalNpcEquipmentContent(content, f.expected(actor))
    assert.equal(content.items.length, rows.length)
    for (let index = 0; index < rows.length; index++)
      assert.equal(api.readOriginalNpcEquipmentItem(content, rows[index]) === content.items[index], true)
  }
  const location = Object.getOwnPropertyDescriptor(item.item, 'invLocation'),
    weight = Object.getOwnPropertyDescriptor(item.item, 'weight')
  try {
    Object.defineProperty(item.item, 'invLocation', {
      value: 1001,
      writable: true,
      enumerable: true,
      configurable: true,
    })
    Object.defineProperty(item.item, 'weight', { value: 999, writable: true, enumerable: true, configurable: true })
    assert.equal(api.readOriginalNpcEquipmentItem(f.human, item) === source, true)
    assert.equal(source.sourceInvLocation, 0)
    assert.equal(source.sourceWeight.base, 1)
    assert.throws(
      () => f.ownership.validateCurrent(),
      /Item changed|item .*changed|ownership|source|grid|location|weight/i,
    )
  } finally {
    restore(item.item, 'invLocation', location)
    restore(item.item, 'weight', weight)
  }
  f.ownership.validateCurrent()
  api.assertOriginalNpcEquipmentContent(f.human, f.expected(f.lukan))
  assert.equal(lease.isCurrent(), true)
  let traps = 0,
    getters = 0
  const foreign = new Proxy(f.manager, {
    get() {
      traps++
      throw Error('unknown Manager get')
    },
    getOwnPropertyDescriptor() {
      traps++
      throw Error('unknown Manager descriptor')
    },
  })
  assert.throws(
    () => api.captureOriginalNpcEquipmentContent({ ...f.expected(f.lukan), manager: foreign }),
    /genuine Source/,
  )
  assert.equal(traps, 0)
  const expected = f.expected(f.lukan)
  Object.defineProperty(expected, 'actor', {
    get() {
      getters++
      return f.lukan
    },
    enumerable: true,
    configurable: true,
  })
  assert.throws(() => api.assertOriginalNpcEquipmentContent(f.human, expected), /own DATA source bindings/)
  assert.equal(getters, 0)
  f.manager.removeEntity(item)
  assert.equal(lease.isCurrent(), false)
  assert.throws(
    () => api.readOriginalNpcEquipmentItem(f.human, item),
    /Raw planning DATA|allocation expired|binding changed|world allocations|world registry/,
  )
})
