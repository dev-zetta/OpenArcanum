// SPDX-License-Identifier: GPL-3.0-or-later
// Real AssetLoader filesystem reads plus genuine native-byte Source bindings.
// Independently encoded palette1 ART and native source MOB/PRO; no retail payload or Server/goal acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcMotionWorld } =
  require('./fixtures/original-npc-motion-world.cts') as import('./fixtures/original-npc-motion-world.cts').OriginalNpcMotionWorldFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs,readAuthorityOriginalNpcPickupCarryRejection,withAuthorityOriginalNpcPickupCarryInputs,readAuthorityOriginalNpcRunInputs,readAuthorityOriginalNpcTurnInputs,readAuthorityOriginalNpcTurnRegistrationInputs,captureOriginalNpcMotionInputSourceBaseline,assertAuthorityOriginalNpcMotionInputsCanDispose} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceRestore,prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        "export {default as SourceWorld} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {prepareOwnWrites,readInventoryNpcPickupNativeWeight} from './server/authority/InventoryOwnership'",
        "export {createAuthorityRawPlanningData,readAuthorityRawPlanningField,disposeAuthorityRawPlanningData} from './server/authority/AuthorityRawPlanningData'",
        "export {checkOriginalInventoryInsertion} from './server/trade/OriginalInventoryGrid'",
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
async function fixture(t: import('node:test').TestContext, motionItemOccupancy = false) {
  const f = await createOriginalNpcMotionWorld(t, api, {
      deferBackend: true,
      sourcePool: false,
      sourceBlitScale: 100,
      npcInventory: true,
      motionOccupancy: motionItemOccupancy,
      motionItemOccupancy,
    }),
    inputOptions = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      catalog: f.source.value,
      groundSources: f.sources,
      actorIds: [f.lukan.sourcePath],
    },
    inputs = new api.NpcInputs(inputOptions)
  t.after(() => inputs.dispose())
  return {
    ...f,
    inputs,
    inputOptions,
    held: f.ownership.ownedEntries(f.lukan.sourcePath).map((row: any) => f.ownership.itemView(row.id).entity),
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function restoreGeneration(f: any) {
  const saved = f.resources.snapshot(),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    resources = f.resources.prepareRestore(saved, saved.clockMs),
    references = f.references.prepareRestore(f.references.snapshot(), registry, f.mint(registration), registration),
    generation = new api.SourceRestore({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      preparedResources: resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    })
  return { registration, registry, resources, references, generation }
}
function preflight(g: any, b: any, aid: any) {
  g.resources.preflightApply()
  g.references.preflightApply()
  g.generation.preflightApply()
  b.preflightApply()
  aid.preflightApply()
  g.registration.preflight()
}
function apply(g: any, b: any, aid: any) {
  g.registration.apply()
  g.resources.apply()
  g.references.apply()
  g.generation.apply()
  b.apply()
  aid.apply()
}
function publish(g: any, b: any, aid: any) {
  g.references.publish()
  g.resources.publish()
  g.registration.publish()
  g.generation.publish()
  aid.publish()
  b.publish()
  aid.discard()
  b.discard()
  g.generation.discard()
  g.references.discard()
  g.resources.discard()
}

test('source NPC read uses real nonempty Armor+Key inventory, effective84+64 stats and canonical Resource life', async t => {
  const f = await fixture(t),
    row = api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan)
  assert.deepEqual(
    [
      row.profile,
      row.actorId,
      row.bodyType,
      row.strength,
      row.dexterity,
      row.speed,
      row.life,
      row.hitPoints,
      row.fatiguePoints,
      row.weight,
      row.capacity,
      row.encumbrance,
    ],
    [
      'selected-source-npc17106-17262-motion-inputs-v1',
      f.lukan.sourcePath,
      0,
      10,
      10,
      10,
      'conscious',
      38,
      36,
      51,
      5000,
      0,
    ],
  )
  assert.deepEqual(
    f.held.map((item: any) => [item.base.type, item.base.prototype, item.item.weight, item.item.parent]).sort(),
    [
      ['Armor', 8090, 50, f.lukan.sourcePath],
      ['Key', 12080, 1, f.lukan.sourcePath],
    ],
  )
  assert.equal(f.player.critter.inventory.length, 0, 'NPC carrying is independent of the empty PC')
  assert.equal(Object.isFrozen(row), true)
  f.inputs.read = () => ({ weight: 0, speed: 100 })
  assert.equal(api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan).weight, 51)
  const social = f.prepare((draft: any) => {
    assert.equal(api.Social.prototype.currentInterlocutor.call(f.social, f.lukan.sourcePath, draft), null)
  })
  commit(social)
  assert.deepEqual(
    api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan),
    row,
    'equal real social flag replacements preserve the same input owner',
  )
})
test('genuine constructor Ownership, Ground source world, catalog and selected actor identities cannot be copied or crossed', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  for (const replacement of [
    { ownership: Object.create(api.Ownership.prototype) },
    { ownership: other.ownership },
    { groundSources: { ...f.sources } },
    { groundSources: other.sources },
    { catalog: { ...f.source.value } },
    { resources: other.resources },
  ])
    assert.throws(
      () => new api.NpcInputs({ ...f.inputOptions, ...replacement }),
      /genuine|source|world|allocation|catalog|uncaptured/i,
    )
  assert.throws(
    () => api.readAuthorityOriginalNpcMotionInputs(Object.create(api.NpcInputs.prototype), f.lukan),
    /genuine/,
  )
  assert.throws(() => api.readAuthorityOriginalNpcMotionInputs(f.inputs, other.lukan), /explicitly admitted/)
  assert.throws(() => api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.player), /explicitly admitted/)
  const component = f.lukan.critter,
    before = Object.getOwnPropertyDescriptor(component, 'flags'),
    actual = component.flags
  let proxyGets = 0
  const unbranded = new Proxy(actual, {
    get() {
      proxyGets++
      throw Error('unreached unbranded Flags Proxy')
    },
  })
  Object.defineProperty(component, 'flags', { value: unbranded, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => new api.NpcInputs(f.inputOptions), /native source Flags or genuine loader Flags proxy required/)
    assert.equal(proxyGets, 0)
  } finally {
    if (before) Object.defineProperty(component, 'flags', before)
    else Reflect.deleteProperty(component, 'flags')
  }
  assert.equal(f.inputs.read(f.lukan).weight, 51)
})
test('current source weights, raw speed/stat edges and canonical prototypes are freshly fenced without calling injected getters', async t => {
  const f = await fixture(t),
    item = f.held.find((row: any) => row.base.type === 'Armor'),
    before = Object.getOwnPropertyDescriptor(item.item, 'weight')
  Object.defineProperty(item.item, 'weight', { value: 52, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => f.inputs.read(f.lukan), /weight|metadata|DATA|source|changed/i)
  } finally {
    if (before) Object.defineProperty(item.item, 'weight', before)
    else Reflect.deleteProperty(item.item, 'weight')
  }
  const stats = f.lukan.critter.stats,
    speed = Object.getOwnPropertyDescriptor(stats, 'speed')
  let calls = 0
  Object.defineProperty(stats, 'speed', {
    get() {
      calls++
      throw Error('unreached injected stat getter')
    },
    configurable: true,
  })
  try {
    assert.throws(() => f.inputs.read(f.lukan), /DATA/)
    assert.equal(calls, 0)
  } finally {
    if (speed) Object.defineProperty(stats, 'speed', speed)
    else Reflect.deleteProperty(stats, 'speed')
  }
  const old = f.manager.prototypes.get('17106')
  f.manager.prototypes.set('17106', f.manager.prototypes.get('17190'))
  try {
    assert.throws(() => f.inputs.read(f.lukan), /canonical/)
  } finally {
    f.manager.prototypes.set('17106', old)
  }
  assert.equal(f.inputs.read(f.lukan).weight, 51)
})
test('genuine staged and committed Off refuse NPC input reads and a caught staged refusal poisons its own draft', async t => {
  const f = await fixture(t),
    id = 'owned:npc-off',
    source = f.engine.resolver.resolve.bind(f.engine.resolver)
  const definition = api.defineScript({
    id,
    name: 'Owned source NPC Off control',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        ctx.game.toggleOff(ctx.attachee, true)
        return api.flow.runDefault()
      },
    },
  })
  f.engine.resolver.resolve = (key: string, ...args: any[]) => (key === id ? definition : source(key, ...args))
  f.engine.registerAttachment('owned:npc-off', { scriptId: id })
  const invocation = {
    attachmentId: 'owned:npc-off',
    scriptId: id,
    entryLine: 0,
    attacheeId: f.lukan.sourcePath,
    triggererId: '0',
    playerId: '0',
  }
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        draft.invoke(invocation)
        assert.throws(() => f.inputs.read(f.lukan, draft), /draft NPC is Off/)
      }),
    /draft NPC is Off/,
  )
  assert.equal(f.lukan.scriptOff, undefined)
  assert.equal(f.inputs.read(f.lukan).weight, 51)
  commit(
    f.prepare((draft: any) => {
      draft.invoke(invocation)
    }),
  )
  assert.equal(f.lukan.scriptOff, true)
  assert.throws(() => f.inputs.read(f.lukan), /off or destroyed/)
})
test('real NEW Resource and Reference generation preserves nonempty inputs, reserves reads, and releases only at publication', async t => {
  const f = await fixture(t),
    old = f.inputs.read(f.lukan),
    prefix = api.readAuthorityResourceRevision(f.resources),
    g = restoreGeneration(f),
    b = f.inputs.prepareRestoreBinding(g.generation, f.npc),
    aid = f.aid.prepareRestoreBinding(g.generation)
  assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
  f.inputs.assertBindings(f.manager, f.map, f.player, f.lukan, f.scripts, f.resources)
  preflight(g, b, aid)
  apply(g, b, aid)
  assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
  assert.equal(Number(api.readAuthorityResourceRevision(f.resources).split('/')[0]), Number(prefix.split('/')[0]) + 1)
  publish(g, b, aid)
  assert.deepEqual(f.inputs.read(f.lukan), old)
  b.discard()
  assert.throws(() => b.apply(), /binding expired/)
})
test('real outer generation rewind keeps NPC inputs quarantined through undone state and permits exact retry', async t => {
  const f = await fixture(t),
    old = f.inputs.read(f.lukan),
    beforeRegistry = f.manager.entities,
    g = restoreGeneration(f),
    b = f.inputs.prepareRestoreBinding(g.generation, f.npc),
    aid = f.aid.prepareRestoreBinding(g.generation)
  preflight(g, b, aid)
  apply(g, b, aid)
  aid.preflightRollback()
  b.preflightRollback()
  g.generation.preflightRollback()
  aid.rollback()
  b.rollback()
  g.generation.rollback()
  aid.discard()
  b.discard()
  g.generation.discard()
  assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
  assert.throws(() => b.rollbackComplete(), /Resource epoch differs|binding edge changed/)
  g.references.preflightRollback()
  g.references.rollback()
  g.resources.preflightRollback()
  g.resources.rollback()
  g.registration.rollback()
  assert.equal(f.manager.entities === beforeRegistry, true)
  aid.rollbackComplete()
  b.rollbackComplete()
  g.generation.rollbackComplete()
  aid.discard()
  b.discard()
  g.generation.discard()
  g.references.discard()
  g.resources.discard()
  assert.deepEqual(f.inputs.read(f.lukan), old)
  const next = restoreGeneration(f)
  assert.throws(() => f.inputs.prepareRestoreBinding({ ...next.generation }, f.npc), /genuine source restore/)
  const retry = f.inputs.prepareRestoreBinding(next.generation, f.npc)
  retry.discard()
  next.references.discard()
  next.resources.discard()
  next.registration.rollback()
  next.generation.discard()
  assert.deepEqual(f.inputs.read(f.lukan), old)
})
test('pre-startup selected source baseline permits a genuine registry replacement and is disposable after fresh Input binding', async t => {
  const f = await fixture(t),
    beforeRegistry = f.manager.entities,
    before = f.inputs.read(f.lukan),
    baseline = api.captureOriginalNpcMotionInputSourceBaseline(f.sources, f.manager, [f.lukan.sourcePath])
  t.after(() => baseline.dispose())
  f.inputs.dispose()
  const registration = f.manager.prepareStagedEntities([])
  registration.preflight()
  registration.apply()
  registration.publish()
  assert.equal(f.manager.entities === beforeRegistry, false, 'actual Manager registration replaces the registry Map')
  assert.throws(
    () => new api.NpcInputs(f.inputOptions),
    /source world allocations changed before baseline capture/,
    'ordinary strict initial proof remains unchanged',
  )
  const inputs = new api.NpcInputs({ ...f.inputOptions, sourceBaseline: baseline })
  t.after(() => inputs.dispose())
  assert.deepEqual(api.readAuthorityOriginalNpcMotionInputs(inputs, f.lukan), before)
  baseline.dispose()
  baseline.dispose()
  assert.deepEqual(
    api.readAuthorityOriginalNpcMotionInputs(inputs, f.lukan),
    before,
    'bound Input captures its own fresh lifetime and no longer depends on the token',
  )
  assert.throws(
    () => new api.NpcInputs({ ...f.inputOptions, sourceBaseline: baseline }),
    /genuine current source baseline/,
  )
})
test('source baseline rejects copied, foreign, mismatched-selection, disposed and injected current-inventory evidence', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    baseline = api.captureOriginalNpcMotionInputSourceBaseline(f.sources, f.manager, [f.lukan.sourcePath])
  t.after(() => baseline.dispose())
  for (const sourceBaseline of [{ ...baseline }, Object.create(baseline)])
    assert.throws(() => new api.NpcInputs({ ...f.inputOptions, sourceBaseline }), /genuine current source baseline/)
  assert.throws(
    () => new api.NpcInputs({ ...foreign.inputOptions, sourceBaseline: baseline }),
    /genuine current source baseline/,
  )
  assert.throws(
    () => new api.NpcInputs({ ...f.inputOptions, actorIds: [f.sogg.sourcePath], sourceBaseline: baseline }),
    /genuine current source baseline/,
  )
  let calls = 0
  const options = { ...f.inputOptions }
  Object.defineProperty(options, 'sourceBaseline', {
    enumerable: true,
    get() {
      calls++
      throw Error('unreached baseline getter')
    },
  })
  assert.throws(() => new api.NpcInputs(options), /own DATA/)
  assert.equal(calls, 0)
  const inventory = f.lukan.critter.inventory
  inventory.push({ id: 'owned:unproven-held-item', slot: 99 })
  try {
    assert.throws(
      () => api.captureOriginalNpcMotionInputSourceBaseline(f.sources, f.manager, [f.lukan.sourcePath]),
      /current source NPC inventory differs/,
    )
  } finally {
    inventory.pop()
  }
  baseline.dispose()
  assert.throws(
    () => new api.NpcInputs({ ...f.inputOptions, sourceBaseline: baseline }),
    /genuine current source baseline/,
  )
  assert.equal(f.inputs.read(f.lukan).weight, 51)
})
test('source baseline retains actual component and lease identities of every initial held member across registry changes', async t => {
  const f = await fixture(t),
    item = f.held.find((row: any) => row.base.type === 'Key'),
    baseline = api.captureOriginalNpcMotionInputSourceBaseline(f.sources, f.manager, [f.lukan.sourcePath])
  t.after(() => baseline.dispose())
  const descriptor = Object.getOwnPropertyDescriptor(item, 'item'),
    part = item.item
  Object.defineProperty(item, 'item', {
    value: Object.create(part),
    writable: true,
    enumerable: true,
    configurable: true,
  })
  try {
    assert.throws(
      () => new api.NpcInputs({ ...f.inputOptions, sourceBaseline: baseline }),
      /captured source DATA edge changed/,
    )
  } finally {
    if (descriptor) Object.defineProperty(item, 'item', descriptor)
    else Reflect.deleteProperty(item, 'item')
  }
  const id = item.id,
    sourcePath = item.sourcePath,
    map = item.map,
    lease = f.manager.captureEntityAllocation(item),
    proof = f.sources.maps
      .find((row: any) => row.mapId === map.id)
      .proof.objects.find((row: any) => row.census.relativePath === sourcePath)
  f.manager.removeEntity(item)
  const replacement = await f.manager.newEntity(id, structuredClone(proof.projectedDocument))
  replacement.sourcePath = sourcePath
  replacement.map = map
  assert.equal(f.manager.entities.get(id) === replacement, true)
  assert.equal(lease.isCurrent(), false, 'same ID and any pooled-object reuse cannot revive the original lease')
  assert.throws(
    () => new api.NpcInputs({ ...f.inputOptions, sourceBaseline: baseline }),
    /source baseline allocation expired|captured source DATA edge changed|captured source prototype changed/,
  )
})
// Manual real fixture teardown keeps the outer TestContext from retaining its
// cleanup closures. Keep BOTH disposed public objects alive after this returns.
async function retiredNpcSourceBaseline() {
  const cleanup: (() => unknown)[] = [],
    lifecycle = {
      after(action: () => unknown) {
        cleanup.push(action)
      },
    } as unknown as import('node:test').TestContext,
    f = await fixture(lifecycle),
    baseline = api.captureOriginalNpcMotionInputSourceBaseline(f.sources, f.manager, [f.lukan.sourcePath]),
    inputs = new api.NpcInputs({ ...f.inputOptions, sourceBaseline: baseline }),
    weak = [f.manager, f.map, f.maps, f.player, f.lukan, f.held[0], f.resources, f.scripts, f.ownership, f.sources].map(
      value => new WeakRef<object>(value),
    )
  cleanup.push(() => inputs.dispose())
  baseline.dispose()
  while (cleanup.length) await cleanup.pop()!()
  return { baseline, inputs, weak }
}
test('retaining a disposed source baseline token and Input owner releases their genuine source world', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('bounded lifetime witness requires --expose-gc')
    return
  }
  const retired = await retiredNpcSourceBaseline()
  for (let turn = 0; turn < 4; turn++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    Reflect.apply(collect, globalThis, [])
  }
  assert.equal(
    retired.weak.every(reference => reference.deref() === undefined),
    true,
    'retained disposed token and Input owner release Manager/maps/actors/items/source services',
  )
  retired.baseline.dispose()
  assert.throws(() => retired.inputs.read(null), /input owner ended/)
})

// Test-only native review covers the exact independently encoded Ground-source
// Armor/Key allocations already authenticated by the Input fixture. The real
// Ownership validator/writer, branded proof and Source generation do the work.
function nativeHeldFlags(f: any) {
  const records = new Map(
    f.held.map((entity: any) => [
      entity,
      {
        entity,
        base: entity.base,
        item: entity.item,
        path: entity.sourcePath,
        id: entity.id,
        prototype: entity.base.prototype,
        supplier: f.manager.sourceDocumentIdentity(entity),
        lease: f.manager.captureEntityAllocation(entity),
        proof: f.sources.maps
          .find((row: any) => row.mapId === entity.map.id)
          .proof.objects.find((row: any) => row.census.relativePath === entity.sourcePath),
      },
    ]),
  )
  f.ownership.bindNativeItemProfile((entity: any) => {
    const row: any = records.get(entity)
    if (!row) return false
    const supplier = f.manager.sourceDocumentIdentity(entity)
    return (
      row.lease.isCurrent() &&
      entity === row.entity &&
      entity.base === row.base &&
      entity.item === row.item &&
      entity.sourcePath === row.path &&
      entity.id === row.id &&
      entity.base.prototype === row.prototype &&
      row.proof.census.type === entity.base.type &&
      row.proof.census.prototypeId === row.prototype &&
      entity.item.weight === row.proof.effectiveFields.ITEM_WEIGHT &&
      entity.item.magicWeightAdj === 0 &&
      supplier === row.supplier
    )
  })
}
function flagsRestore(f: any) {
  return f.ownership.validateCheckpoint(f.ownership.checkpointStates())
}
function applyFlagsGeneration(g: any, ownership: any, b: any, aid: any) {
  ownership.preflight(false)
  preflight(g, b, aid)
  g.registration.apply()
  ownership.apply()
  g.resources.apply()
  g.references.apply()
  g.generation.apply()
  b.apply()
  aid.apply()
}
function rewindFlagsGeneration(g: any, ownership: any, b: any, aid: any) {
  aid.preflightRollback()
  b.preflightRollback()
  g.generation.preflightRollback()
  aid.rollback()
  b.rollback()
  g.generation.rollback()
  aid.discard()
  b.discard()
  g.generation.discard()
  g.references.preflightRollback()
  g.references.rollback()
  g.resources.preflightRollback()
  g.resources.rollback()
  ownership.rollback()
  g.registration.rollback()
  aid.rollbackComplete()
  b.rollbackComplete()
  g.generation.rollbackComplete()
  aid.discard()
  b.discard()
  g.generation.discard()
  g.references.discard()
  g.resources.discard()
}
function discardFlagsGeneration(g: any) {
  g.references.discard()
  g.resources.discard()
  g.registration.rollback()
  g.generation.discard()
}

test('genuine ownership Base.flags replacements rebind exact source items through NEW epochs and repeated publication', async t => {
  const f = await fixture(t, true)
  nativeHeldFlags(f)
  const expected = f.inputs.read(f.lukan),
    oldFlags = f.held.map((item: any) => item.base.flags),
    oldEpoch = Number(api.readAuthorityResourceRevision(f.resources).split('/')[0])
  for (let pass = 0; pass < 3; pass++) {
    const ownership = flagsRestore(f),
      g = restoreGeneration(f),
      proof = ownership.terrainFlags
    assert.ok(proof)
    const before = api.readOwnershipTerrainFlags(proof, f.manager, g.registry)
    assert.equal(before.phase, 'before')
    assert.equal(before.epoch, 0)
    assert.equal(
      f.held.every((item: any) =>
        before.rows.some(
          (row: any) =>
            row.entity === item && row.base === item.base && row.before === item.base.flags && row.after !== row.before,
        ),
      ),
      true,
    )
    const b = f.inputs.prepareRestoreBinding(g.generation, f.npc, proof),
      aid = f.aid.prepareRestoreBinding(g.generation)
    assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
    applyFlagsGeneration(g, ownership, b, aid)
    assert.deepEqual(
      [
        api.readOwnershipTerrainFlags(proof, f.manager, g.registry).phase,
        api.readOwnershipTerrainFlags(proof, f.manager, g.registry).epoch,
      ],
      ['after', 1],
    )
    assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
    publish(g, b, aid)
    assert.deepEqual(
      f.inputs.read(f.lukan),
      expected,
      'same source weights/life/stats survive exact replacement and released proof',
    )
    assert.equal(Number(api.readAuthorityResourceRevision(f.resources).split('/')[0]), oldEpoch + pass + 1)
  }
  assert.equal(
    f.held.every((item: any, index: number) => item.base.flags !== oldFlags[index]),
    true,
  )
  const item = f.held[0],
    descriptor = Object.getOwnPropertyDescriptor(item.base, 'flags'),
    clone = new api.Flags()
  assert.ok(descriptor)
  clone.add([...item.base.flags])
  Object.defineProperty(item.base, 'flags', { ...descriptor, value: clone })
  try {
    assert.throws(
      () => f.inputs.read(f.lukan),
      /captured source DATA edge changed: flags/,
      'equal unbranded replacement cannot ride the completed proof',
    )
  } finally {
    Object.defineProperty(item.base, 'flags', descriptor)
  }
  assert.deepEqual(f.inputs.read(f.lukan), expected)
})
test('source item map rewinds only after actual outer ownership/resources/registry rewind and then permits retry', async t => {
  const f = await fixture(t, true)
  nativeHeldFlags(f)
  const expected = f.inputs.read(f.lukan),
    old = f.held.map((item: any) => item.base.flags),
    ownership = flagsRestore(f),
    g = restoreGeneration(f),
    b = f.inputs.prepareRestoreBinding(g.generation, f.npc, ownership.terrainFlags),
    aid = f.aid.prepareRestoreBinding(g.generation)
  applyFlagsGeneration(g, ownership, b, aid)
  aid.preflightRollback()
  b.preflightRollback()
  g.generation.preflightRollback()
  aid.rollback()
  b.rollback()
  g.generation.rollback()
  aid.discard()
  b.discard()
  g.generation.discard()
  assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
  assert.throws(
    () => b.rollbackComplete(),
    /Resource epoch differs|binding edge changed|captured source DATA/,
    'derived undo does not unreserve the old item map while physical Flags are still new',
  )
  g.references.preflightRollback()
  g.references.rollback()
  g.resources.preflightRollback()
  g.resources.rollback()
  ownership.rollback()
  g.registration.rollback()
  assert.equal(api.readOwnershipTerrainFlags(ownership.terrainFlags, f.manager, f.manager.entities).epoch, 2)
  aid.rollbackComplete()
  b.rollbackComplete()
  g.generation.rollbackComplete()
  aid.discard()
  b.discard()
  g.generation.discard()
  g.references.discard()
  g.resources.discard()
  assert.equal(
    f.held.every((item: any, index: number) => item.base.flags === old[index]),
    true,
  )
  assert.deepEqual(f.inputs.read(f.lukan), expected)
  const nextOwnership = flagsRestore(f),
    next = restoreGeneration(f),
    retry = f.inputs.prepareRestoreBinding(next.generation, f.npc, nextOwnership.terrainFlags),
    retryAid = f.aid.prepareRestoreBinding(next.generation)
  applyFlagsGeneration(next, nextOwnership, retry, retryAid)
  publish(next, retry, retryAid)
  assert.deepEqual(f.inputs.read(f.lukan), expected)
  // A prepared Input can be undone before ANY outer apply: proof stays0.
  const untouchedOwnership = flagsRestore(f),
    untouched = restoreGeneration(f),
    never = f.inputs.prepareRestoreBinding(untouched.generation, f.npc, untouchedOwnership.terrainFlags)
  never.rollback()
  untouched.generation.rollback()
  never.rollbackComplete()
  untouched.generation.rollbackComplete()
  never.discard()
  discardFlagsGeneration(untouched)
  assert.equal(api.readOwnershipTerrainFlags(untouchedOwnership.terrainFlags, f.manager, f.manager.entities).epoch, 0)
  assert.deepEqual(f.inputs.read(f.lukan), expected)
})
test('forged, foreign, wrong-phase and reused ownership Flags proofs cannot start a fresh source binding', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    ownership = flagsRestore(f),
    other = flagsRestore(foreign),
    g = restoreGeneration(f)
  assert.throws(
    () => f.inputs.prepareRestoreBinding(g.generation, f.npc, { ...ownership.terrainFlags }),
    /Unreviewed ownership terrain flag proof/,
  )
  assert.throws(
    () => f.inputs.prepareRestoreBinding(g.generation, f.npc, other.terrainFlags),
    /Unreviewed ownership terrain flag proof/,
  )
  // Default fixture has no native item grant: this genuine receipt has no
  // physical Flags rows, so only its authenticated phase/epoch can distinguish it.
  assert.equal(api.readOwnershipTerrainFlags(ownership.terrainFlags, f.manager, g.registry).rows.length, 0)
  ownership.apply()
  assert.equal(api.readOwnershipTerrainFlags(ownership.terrainFlags, f.manager, g.registry).epoch, 1)
  assert.throws(
    () => f.inputs.prepareRestoreBinding(g.generation, f.npc, ownership.terrainFlags),
    /fresh epoch0 NPC ownership Flags proof/,
  )
  ownership.rollback()
  assert.equal(api.readOwnershipTerrainFlags(ownership.terrainFlags, f.manager, g.registry).epoch, 2)
  assert.throws(
    () => f.inputs.prepareRestoreBinding(g.generation, f.npc, ownership.terrainFlags),
    /fresh epoch0 NPC ownership Flags proof/,
  )
  discardFlagsGeneration(g)
  assert.equal(f.inputs.read(f.lukan).weight, 51)
})
test('omitting the genuine Flags proof keeps strict source identity at install and supports a clean failed-prefix rewind', async t => {
  const f = await fixture(t, true)
  nativeHeldFlags(f)
  const expected = f.inputs.read(f.lukan),
    ownership = flagsRestore(f),
    g = restoreGeneration(f),
    b = f.inputs.prepareRestoreBinding(g.generation, f.npc)
  ownership.preflight(false)
  g.registration.preflight()
  g.resources.preflightApply()
  g.references.preflightApply()
  g.generation.preflightApply()
  b.preflightApply()
  g.registration.apply()
  ownership.apply()
  g.resources.apply()
  g.references.apply()
  g.generation.apply()
  assert.throws(
    () => b.apply(),
    /captured source DATA edge changed: flags/,
    'NEW Resource epoch alone never grants a changed Flags object',
  )
  b.rollback()
  g.generation.rollback()
  b.discard()
  g.generation.discard()
  assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
  g.references.preflightRollback()
  g.references.rollback()
  g.resources.preflightRollback()
  g.resources.rollback()
  ownership.rollback()
  g.registration.rollback()
  b.rollbackComplete()
  g.generation.rollbackComplete()
  b.discard()
  g.generation.discard()
  g.references.discard()
  g.resources.discard()
  assert.deepEqual(f.inputs.read(f.lukan), expected)
})

test('same-epoch genuine registration rebinds only its own prepared Ownership Flags transition', async t => {
  const f = await fixture(t, true)
  nativeHeldFlags(f)
  const expected = f.inputs.read(f.lukan),
    prefix = api.readAuthorityResourceRevision(f.resources),
    oldFlags = f.held.map((item: any) => item.base.flags),
    ownership = flagsRestore(f),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration),
    generation = api.prepareAuthorityOriginalSourceRegistration({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    }),
    binding = f.inputs.prepareRegistrationBinding(generation, f.npc, ownership.terrainFlags)
  ownership.preflight(false)
  registration.preflight()
  references.preflightApply()
  generation.preflightApply()
  binding.preflightApply()
  assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
  registration.apply()
  ownership.apply()
  references.apply()
  generation.apply()
  binding.apply()
  assert.equal(
    api.readAuthorityResourceRevision(f.resources),
    prefix,
    'registration never restores or increments the Resource epoch',
  )
  assert.equal(
    f.held.every((item: any, index: number) => item.base.flags !== oldFlags[index]),
    true,
  )
  assert.equal(api.readOwnershipTerrainFlags(ownership.terrainFlags, f.manager, registry).epoch, 1)
  assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
  references.publish()
  registration.publish()
  generation.publish()
  binding.publish()
  binding.discard()
  generation.discard()
  references.discard()
  assert.deepEqual(f.inputs.read(f.lukan), expected)
})
export type {}

test('native turn query returns only frozen live scalar facts through its captured genuine reader', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    motion = api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan),
    turn = api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan)
  assert.deepEqual(Object.keys(turn).sort(), ['actorId', 'fatiguePoints', 'hitPoints', 'life', 'profile'])
  assert.deepEqual(turn, {
    profile: 'selected-source-npc17106-17262-turn-inputs-v1',
    actorId: f.lukan.sourcePath,
    life: motion.life,
    hitPoints: motion.hitPoints,
    fatiguePoints: motion.fatiguePoints,
  })
  assert.equal(Object.isFrozen(turn), true)
  assert.equal(motion.weight, 51)
  assert.equal(motion.speed, 10)
  assert.equal(motion.capacity, 5000)
  const before = Object.getOwnPropertyDescriptor(f.inputs, 'readTurn')
  Object.defineProperty(f.inputs, 'readTurn', {
    value: () => ({ profile: 'forged' }),
    writable: true,
    configurable: true,
    enumerable: true,
  })
  try {
    assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), turn)
  } finally {
    if (before) Object.defineProperty(f.inputs, 'readTurn', before)
    else Reflect.deleteProperty(f.inputs, 'readTurn')
  }
  assert.throws(
    () => api.readAuthorityOriginalNpcTurnInputs(Object.create(api.NpcInputs.prototype), f.lukan),
    /genuine NPC input owner/,
  )
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, other.lukan), /explicitly admitted/)
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.player), /explicitly admitted/)
  const stats = f.lukan.critter.stats,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'speed')
  let calls = 0
  Object.defineProperty(stats, 'speed', {
    get() {
      calls++
      throw Error('unreached native turn stat getter')
    },
    configurable: true,
  })
  try {
    assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), /DATA/)
    assert.equal(calls, 0)
  } finally {
    if (descriptor) Object.defineProperty(stats, 'speed', descriptor)
    else Reflect.deleteProperty(stats, 'speed')
  }
  assert.deepEqual(api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan), motion)
})

test('native turn query follows genuine Resource restore facts and keeps binding reservations and poisoned draft Off refusal', async t => {
  const f = await fixture(t),
    before = api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan),
    saved = f.resources.snapshot(),
    prefix = api.readAuthorityResourceRevision(f.resources),
    next = structuredClone(saved),
    row = next.actors.find((value: any) => value.id === f.lukan.sourcePath)
  assert.ok(row)
  const registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    resources = f.resources.prepareRestore(next, next.clockMs),
    references = f.references.prepareRestore(f.references.snapshot(), registry, f.mint(registration), registration),
    generation = new api.SourceRestore({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      preparedResources: resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    }),
    g = { registration, registry, resources, references, generation },
    b = f.inputs.prepareRestoreBinding(generation, f.npc),
    aid = f.aid.prepareRestoreBinding(generation)
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  preflight(g, b, aid)
  apply(g, b, aid)
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  publish(g, b, aid)
  const after = api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan),
    motion = f.inputs.read(f.lukan)
  assert.equal(
    Number(api.readAuthorityResourceRevision(f.resources).split('/')[0]),
    Number(prefix.split('/')[0]) + 1,
    'the genuine restore installs a NEW Resource epoch even with equal resource values',
  )
  assert.deepEqual(
    [after.life, after.hitPoints, after.fatiguePoints],
    ['conscious', before.hitPoints, before.fatiguePoints],
  )
  assert.deepEqual(
    [after.life, after.hitPoints, after.fatiguePoints],
    [motion.life, motion.hitPoints, motion.fatiguePoints],
  )
  // The narrow restore helper reserves Input/Resource/Reference owners only.
  // Exercise Script Off on a fresh complete world with its original light batch.
  const offFixture = await fixture(t),
    offReading = api.readAuthorityOriginalNpcTurnInputs(offFixture.inputs, offFixture.lukan)
  const id = 'owned:npc-turn-off',
    resolve = offFixture.engine.resolver.resolve.bind(offFixture.engine.resolver),
    definition = api.defineScript({
      id,
      name: 'Owned native turn Off control',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.toggleOff(ctx.attachee, true)
          return api.flow.runDefault()
        },
      },
    })
  offFixture.engine.resolver.resolve = (key: string, ...args: any[]) =>
    key === id ? definition : resolve(key, ...args)
  offFixture.engine.registerAttachment(id, { scriptId: id })
  const invocation = {
    attachmentId: id,
    scriptId: id,
    entryLine: 0,
    attacheeId: offFixture.lukan.sourcePath,
    triggererId: '0',
    playerId: '0',
  }
  assert.throws(
    () =>
      offFixture.prepare((draft: any) => {
        draft.invoke(invocation)
        assert.throws(
          () => api.readAuthorityOriginalNpcTurnInputs(offFixture.inputs, offFixture.lukan, draft),
          /draft NPC is Off/,
        )
      }),
    /draft NPC is Off/,
  )
  assert.equal(offFixture.lukan.scriptOff, undefined)
  assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(offFixture.inputs, offFixture.lukan), offReading)
  commit(
    offFixture.prepare((draft: any) => {
      assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(offFixture.inputs, offFixture.lukan, draft), offReading)
    }),
  )
  commit(
    offFixture.prepare((draft: any) => {
      draft.invoke(invocation)
    }),
  )
  assert.equal(offFixture.lukan.scriptOff, true)
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(offFixture.inputs, offFixture.lukan), /off or destroyed/)
})

test('turn eligibility delegates neither reciprocal item validation nor movement carrying permission', async t => {
  const f = await fixture(t),
    turn = api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan),
    motion = f.inputs.read(f.lukan),
    item = f.held[0],
    parent = Object.getOwnPropertyDescriptor(item.item, 'parent')
  assert.ok(parent)
  Object.defineProperty(item.item, 'parent', { ...parent, value: f.player.sourcePath })
  try {
    assert.deepEqual(
      api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan),
      turn,
      'rotation does not query the reciprocal inventory graph',
    )
    assert.throws(
      () => api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan),
      /Ownership content changed|Item content changed/,
    )
  } finally {
    Object.defineProperty(item.item, 'parent', parent)
  }
  assert.deepEqual(f.inputs.read(f.lukan), motion)
  const capacity = Object.getOwnPropertyDescriptor(f.ownership, 'getCarryCapacity'),
    failure = Error('owned movement capacity provider refused')
  let calls = 0
  Object.defineProperty(f.ownership, 'getCarryCapacity', {
    value: () => {
      calls++
      throw failure
    },
    writable: true,
    configurable: true,
    enumerable: true,
  })
  try {
    assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), turn)
    assert.equal(calls, 0, 'native turn does not call the genuine movement capacity provider')
    assert.throws(
      () => api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan),
      (error: unknown) => error === failure,
    )
    assert.equal(calls, 1)
  } finally {
    if (capacity) Object.defineProperty(f.ownership, 'getCarryCapacity', capacity)
    else Reflect.deleteProperty(f.ownership, 'getCarryCapacity')
  }
  assert.deepEqual(f.inputs.read(f.lukan), motion)
  assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), turn)
})

test('prepared same-epoch registration turn reads use the genuine Source before phase and preserve ordinary read refusal', async t => {
  const f = await fixture(t),
    read = () => api.readAuthorityOriginalNpcTurnRegistrationInputs(f.inputs, f.lukan, generation),
    expected = api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration),
    generation = api.prepareAuthorityOriginalSourceRegistration({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    })
  assert.throws(read, /prepared exact registration turn read/)
  const binding = f.inputs.prepareRegistrationBinding(generation, f.npc)
  assert.deepEqual(read(), expected)
  assert.equal(Object.isFrozen(read()), true)
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  assert.throws(() => api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  assert.throws(
    () => api.readAuthorityOriginalNpcTurnRegistrationInputs(f.inputs, f.lukan, { ...generation }),
    /prepared exact registration turn read/,
  )
  assert.throws(
    () =>
      api.readAuthorityOriginalNpcTurnRegistrationInputs(Object.create(api.NpcInputs.prototype), f.lukan, generation),
    /genuine NPC input owner/,
  )
  assert.throws(
    () => api.readAuthorityOriginalNpcTurnRegistrationInputs(f.inputs, f.player, generation),
    /explicitly admitted/,
  )
  const off = Object.getOwnPropertyDescriptor(f.lukan, 'scriptOff')
  Object.defineProperty(f.lukan, 'scriptOff', { value: true, writable: true, enumerable: true, configurable: true })
  try {
    assert.throws(read, /source NPC is off or destroyed/)
  } finally {
    if (off) Object.defineProperty(f.lukan, 'scriptOff', off)
    else Reflect.deleteProperty(f.lukan, 'scriptOff')
  }
  assert.deepEqual(
    read(),
    expected,
    'the query reruns real Source/flag/Resource facts; it does not cache a positive verdict',
  )
  const stats = f.lukan.critter.stats,
    speed = Object.getOwnPropertyDescriptor(stats, 'speed')
  let getterCalls = 0
  Object.defineProperty(stats, 'speed', {
    get() {
      getterCalls++
      throw Error('unreached registration getter')
    },
    configurable: true,
  })
  try {
    assert.throws(read, /DATA/)
    assert.equal(getterCalls, 0)
  } finally {
    if (speed) Object.defineProperty(stats, 'speed', speed)
    else Reflect.deleteProperty(stats, 'speed')
  }
  const shadow = Object.getOwnPropertyDescriptor(f.inputs, 'readTurnRegistration')
  Object.defineProperty(f.inputs, 'readTurnRegistration', {
    value: () => {
      throw Error('replaceable method must not run')
    },
    configurable: true,
  })
  try {
    assert.deepEqual(read(), expected)
  } finally {
    if (shadow) Object.defineProperty(f.inputs, 'readTurnRegistration', shadow)
    else Reflect.deleteProperty(f.inputs, 'readTurnRegistration')
  }
  registration.preflight()
  references.preflightApply()
  generation.preflightApply()
  binding.preflightApply()
  registration.apply()
  references.apply()
  generation.apply()
  assert.throws(
    read,
    /generation phase differs/,
    'prepared Input alone cannot authorize an already installed Source generation',
  )
  binding.apply()
  assert.throws(read, /prepared exact registration turn read/)
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  references.publish()
  registration.publish()
  generation.publish()
  binding.publish()
  binding.discard()
  generation.discard()
  references.discard()
  assert.throws(read, /prepared exact registration turn read/)
  assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), expected)
})

test('registration-only turn read rejects real restore binding and does not survive a prepared registration discard', async t => {
  const f = await fixture(t),
    expected = api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan),
    g = restoreGeneration(f),
    binding = f.inputs.prepareRestoreBinding(g.generation, f.npc)
  assert.throws(
    () => api.readAuthorityOriginalNpcTurnRegistrationInputs(f.inputs, f.lukan, g.generation),
    /prepared exact registration turn read/,
  )
  binding.discard()
  discardFlagsGeneration(g)
  assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), expected)
  const registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration),
    generation = api.prepareAuthorityOriginalSourceRegistration({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    }),
    next = f.inputs.prepareRegistrationBinding(generation, f.npc)
  assert.deepEqual(api.readAuthorityOriginalNpcTurnRegistrationInputs(f.inputs, f.lukan, generation), expected)
  next.discard()
  generation.discard()
  references.discard()
  registration.rollback()
  assert.throws(
    () => api.readAuthorityOriginalNpcTurnRegistrationInputs(f.inputs, f.lukan, generation),
    /prepared exact registration turn read/,
  )
  assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), expected)
})

test('NPC Input disposal metadata retains terminal identity while actual binding reservations and reads stay closed', async t => {
  const f = await fixture(t),
    checkDispose = api.assertAuthorityOriginalNpcMotionInputsCanDispose
  assert.equal(checkDispose(f.inputs), undefined)
  assert.throws(() => checkDispose({ ...f.inputs }), /finish NPC input reads/)
  let traps = 0
  const proxy = new Proxy(f.inputs, {
    get() {
      traps++
      throw Error('unreached NPC Input proxy getter')
    },
  })
  assert.throws(() => checkDispose(proxy), /finish NPC input reads/)
  assert.equal(traps, 0)
  const g = restoreGeneration(f),
    binding = f.inputs.prepareRestoreBinding(g.generation, f.npc)
  assert.throws(() => checkDispose(f.inputs), /finish NPC input reads/)
  assert.throws(() => f.inputs.dispose(), /finish NPC input reads/)
  binding.discard()
  discardFlagsGeneration(g)
  assert.equal(checkDispose(f.inputs), undefined)
  f.inputs.dispose()
  assert.equal(checkDispose(f.inputs), undefined)
  assert.equal(checkDispose(f.inputs), undefined)
  assert.throws(() => api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan), /genuine NPC input/)
})

test('native Run purpose facts keep source, body, exact descriptor, owner and binding fences without granting carrying data', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    motion = api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan),
    read = () => api.readAuthorityOriginalNpcRunInputs(f.inputs, f.lukan),
    value = read()
  assert.deepEqual(Object.keys(value).sort(), [
    'actorId',
    'bodyType',
    'fatiguePoints',
    'hitPoints',
    'life',
    'profile',
    'sourcePath',
  ])
  assert.deepEqual(value, {
    profile: 'selected-source-npc17106-17262-run-inputs-v1',
    actorId: f.lukan.sourcePath,
    sourcePath: f.lukan.sourcePath,
    bodyType: motion.bodyType,
    life: motion.life,
    hitPoints: motion.hitPoints,
    fatiguePoints: motion.fatiguePoints,
  })
  assert.equal(Object.isFrozen(value), true)
  const shadow = Object.getOwnPropertyDescriptor(f.inputs, 'readRun')
  Object.defineProperty(f.inputs, 'readRun', {
    value: () => {
      throw Error('unreached replacement native Run reader')
    },
    configurable: true,
  })
  try {
    assert.deepEqual(read(), value)
  } finally {
    if (shadow) Object.defineProperty(f.inputs, 'readRun', shadow)
    else Reflect.deleteProperty(f.inputs, 'readRun')
  }
  assert.throws(
    () => api.readAuthorityOriginalNpcRunInputs(Object.create(api.NpcInputs.prototype), f.lukan),
    /genuine NPC input owner/,
  )
  assert.throws(() => api.readAuthorityOriginalNpcRunInputs(f.inputs, other.lukan), /explicitly admitted/)
  const stats = f.lukan.critter.stats,
    speed = Object.getOwnPropertyDescriptor(stats, 'speed'),
    off = Object.getOwnPropertyDescriptor(f.lukan, 'scriptOff')
  let calls = 0
  Object.defineProperty(stats, 'speed', {
    get() {
      calls++
      throw Error('unreached Run stat getter')
    },
    configurable: true,
  })
  try {
    assert.throws(read, /DATA/)
    assert.equal(calls, 0)
  } finally {
    if (speed) Object.defineProperty(stats, 'speed', speed)
    else Reflect.deleteProperty(stats, 'speed')
  }
  Object.defineProperty(f.lukan, 'scriptOff', { value: true, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(read, /off or destroyed/)
  } finally {
    if (off) Object.defineProperty(f.lukan, 'scriptOff', off)
    else Reflect.deleteProperty(f.lukan, 'scriptOff')
  }
  assert.deepEqual(read(), value, 'a repaired later read freshly reviews physical source and flags')
  const g = restoreGeneration(f),
    binding = f.inputs.prepareRestoreBinding(g.generation, f.npc)
  try {
    assert.throws(read, /binding is nonreentrant/)
  } finally {
    binding.discard()
    discardFlagsGeneration(g)
  }
  assert.deepEqual(read(), value)
})

test('native Run flags and life carry no inventory approval and the full movement query rejects later equipment and callback drift', async t => {
  const f = await fixture(t),
    read = () => api.readAuthorityOriginalNpcRunInputs(f.inputs, f.lukan),
    value = read(),
    motion = f.inputs.read(f.lukan),
    armor = f.held.find((row: any) => row.base.type === 'Armor'),
    weight = Object.getOwnPropertyDescriptor(armor.item, 'weight'),
    parent = Object.getOwnPropertyDescriptor(armor.item, 'parent')
  assert.ok(weight)
  assert.ok(parent)
  Object.defineProperty(armor.item, 'weight', { ...weight, value: weight.value + 1 })
  try {
    assert.deepEqual(read(), value, 'native flags/life do not attest equipment weight')
    assert.throws(() => f.inputs.read(f.lukan), /weight|metadata|DATA|source|changed/i)
  } finally {
    Object.defineProperty(armor.item, 'weight', weight)
  }
  Object.defineProperty(armor.item, 'parent', { ...parent, value: f.player.sourcePath })
  try {
    assert.deepEqual(read(), value, 'native flags/life do not attest reciprocal carrying ownership')
    assert.throws(() => f.inputs.read(f.lukan), /Ownership content changed|Item content changed/)
  } finally {
    Object.defineProperty(armor.item, 'parent', parent)
  }
  const capacity = Object.getOwnPropertyDescriptor(f.ownership, 'getCarryCapacity'),
    provider = f.ownership.getCarryCapacity,
    stats = f.lukan.critter.stats,
    speed = Object.getOwnPropertyDescriptor(stats, 'speed')
  assert.ok(speed)
  let calls = 0
  Object.defineProperty(f.ownership, 'getCarryCapacity', {
    value: () => {
      calls++
      Object.defineProperty(stats, 'speed', { ...speed, value: speed.value + 1 })
      return typeof provider === 'function' ? Reflect.apply(provider, f.ownership, []) : null
    },
    writable: true,
    configurable: true,
    enumerable: true,
  })
  try {
    assert.deepEqual(read(), value)
    assert.equal(calls, 0, 'native flags/life invoke no carrying provider')
    assert.throws(() => f.inputs.read(f.lukan), /captured source DATA edge changed: speed/)
    assert.equal(calls, 1, 'the full reader freshly closes its Source guard after the real carrying callback')
    assert.throws(
      read,
      /captured source DATA edge changed: speed/,
      'an earlier native query cannot approve a later changed Source descriptor',
    )
  } finally {
    Object.defineProperty(stats, 'speed', speed)
    if (capacity) Object.defineProperty(f.ownership, 'getCarryCapacity', capacity)
    else Reflect.deleteProperty(f.ownership, 'getCarryCapacity')
  }
  assert.deepEqual(f.inputs.read(f.lukan), motion)
  assert.deepEqual(read(), value)
})

/** Genuine current Input/Ownership reader on authored MOB/PRO bytes only.
 * The Source policy attests the actual current Source Manager and exact Food
 * allocation; no numeric host/DTO grants membership or a gameplay pickup. */
async function pickupWeightFixture(
  t: import('node:test').TestContext,
  weight = 4950,
  carried = 50,
  pickupOptions: { type?: 'Food' | 'Generic' | 'Written'; bindProfile?: boolean; bindWeight?: boolean } = {},
) {
  const type = pickupOptions.type ?? 'Food',
    f = await createOriginalNpcMotionWorld(t, api, {
      deferBackend: true,
      sourcePool: false,
      sourceBlitScale: 100,
      npcInventory: true,
      motionOccupancy: true,
      motionItemOccupancy: true,
      pickupFoodWeight: weight,
      pickupCarriedWeight: carried,
      pickupItemType: type,
    }),
    item = [...f.manager.entities.values()].find((entity: any) => entity.base.type === type),
    control: {
      calls: number
      reviews: number
      fencedReviews: number
      fencedWeights: number
      onWeight: null | (() => void)
      onReview: null | (() => void)
      onFencedReview: null | (() => void)
    } = {
      calls: 0,
      reviews: 0,
      fencedReviews: 0,
      fencedWeights: 0,
      onWeight: null,
      onReview: null,
      onFencedReview: null,
    }
  assert.ok(item)
  const source = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === item.sourcePath)
  assert.ok(source)
  assert.equal(source.effectiveFields.ITEM_WEIGHT, weight)
  assert.equal(source.effectiveFields.ITEM_MAGIC_WEIGHT_ADJ, 0)
  const sourceIdentity = f.manager.sourceDocumentIdentity(item),
    lease = f.manager.captureEntityAllocation(item),
    base = item.base,
    part = item.item
  if (pickupOptions.bindProfile !== false)
    f.ownership.bindNativeItemProfile(
      (entity: any, metadataReview?: any) => {
        if (entity !== item) return false
        const read = () => {
          control.reviews++
          if (metadataReview) {
            control.fencedReviews++
            control.onFencedReview?.()
          }
          control.onReview?.()
          return (
            entity.base === base &&
            entity.item === part &&
            lease.isCurrent() &&
            entity.base.type === source.census.type &&
            entity.base.prototype === source.census.prototypeId &&
            f.manager.sourceDocumentIdentity(entity) === sourceIdentity
          )
        }
        return metadataReview ? metadataReview(read) : read()
      },
      pickupOptions.bindWeight === false
        ? undefined
        : (entity: any, universe?: unknown, metadataReview?: any) => {
            const read = () => {
              assert.equal(entity === item, true, 'actual Source item, never a shape-matching DTO')
              if (metadataReview) {
                assert.equal(universe, undefined)
                control.fencedWeights++
              }
              control.calls++
              control.onWeight?.()
              return source.effectiveFields.ITEM_WEIGHT
            }
            return metadataReview ? metadataReview(read) : read()
          },
    )
  const options = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      catalog: f.source.value,
      groundSources: f.sources,
      actorIds: [f.lukan.sourcePath],
    },
    inputs = new api.NpcInputs(options)
  t.after(() => inputs.dispose())
  return {
    ...f,
    inputs,
    item,
    control,
    read: (draft: any) => api.readAuthorityOriginalNpcPickupCarryRejection(inputs, f.lukan, item, draft),
    nativeWeight: () => api.readInventoryNpcPickupNativeWeight(f.ownership, item),
  }
}
function pickupImage(f: any) {
  return {
    input: api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan),
    ownership: JSON.parse(JSON.stringify(f.ownership.checkpointStates())),
    resources: JSON.parse(JSON.stringify(f.resources.snapshot())),
    social: JSON.parse(JSON.stringify(f.social.snapshot())),
    scripts: f.engine.snapshot(),
  }
}
function pickupFault(body: () => unknown): unknown {
  try {
    body()
  } catch (error) {
    return error
  }
  assert.fail('expected explicit bounded pickup refusal')
}

// Only actual inputs/results of the genuine Engine diagnostic are associated.
// This weak test observer does not add a public cause or mutate an Error tree.
const pickupDiagnosticRaw = new WeakMap<object, unknown>()
function pickupDiagnosticValue(input: unknown): unknown {
  let value = input,
    depth = 0
  while (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    pickupDiagnosticRaw.has(value)
  ) {
    assert.ok(depth++ < 16, 'bounded observed diagnostic chain')
    value = pickupDiagnosticRaw.get(value)
  }
  return value
}
/** Draft.guard diagnoses before f.read returns. Observe the real boundary,
 * delegate the exact receiver/arguments/result, and restore the descriptor even
 * on faults. The real prepare callback still rethrows/discards participants. */
function pickupPrepareFault(f: any, action: (draft: any) => unknown): unknown {
  const own = Object.getOwnPropertyDescriptor(f.engine, 'diagnostic'),
    original = f.engine.diagnostic
  assert.equal(typeof original, 'function')
  let caught = false,
    calls = 0,
    sameReceiver = true,
    diagnostic: unknown
  Object.defineProperty(f.engine, 'diagnostic', {
    configurable: true,
    writable: true,
    enumerable: own?.enumerable ?? false,
    value: function (this: unknown, error: unknown, _source: unknown) {
      calls++
      sameReceiver = sameReceiver && this === f.engine
      const result = Reflect.apply(original, this, arguments)
      if (result !== error && result !== null && (typeof result === 'object' || typeof result === 'function'))
        pickupDiagnosticRaw.set(result, error)
      return result
    },
  })
  try {
    diagnostic = pickupFault(() =>
      f.prepare((draft: any) => {
        try {
          action(draft)
        } catch (error) {
          caught = true
          throw error
        }
      }),
    )
  } finally {
    if (own) Object.defineProperty(f.engine, 'diagnostic', own)
    else Reflect.deleteProperty(f.engine, 'diagnostic')
  }
  assert.equal(caught, true, 'expected the native read to fail inside the genuine prepare callback')
  assert.equal(calls > 0, true, 'actual Engine diagnostic boundary was observed')
  assert.equal(sameReceiver, true)
  assert.ok(diagnostic instanceof Error, 'public prepare must report an Error')
  assert.equal(diagnostic.name, 'ScriptError')
  assert.equal(Reflect.get(diagnostic, 'code'), 'SCRIPT_FAILED')
  assert.deepEqual(Reflect.get(diagnostic, 'source'), { scriptId: 'engine:draft', line: 0 })
  const raw = pickupDiagnosticValue(diagnostic)
  assert.equal(raw === diagnostic, false, 'an actual pre-diagnostic raw fault must have been observed')
  assert.equal(diagnostic.message, (raw instanceof Error ? raw.message : String(raw)) + ' (engine:draft:0)')
  return raw
}

function pickupHasFault(error: unknown, code: string, detail: RegExp, depth = 0): boolean {
  if (depth > 6) return false
  const raw = pickupDiagnosticValue(error)
  if (raw !== error) return pickupHasFault(raw, code, detail, depth + 1)
  if (
    error &&
    typeof error === 'object' &&
    Reflect.get(error, 'code') === code &&
    detail.test(String(Reflect.get(error, 'message')))
  )
    return true
  return (
    error instanceof AggregateError &&
    error.errors.some((value: unknown) => pickupHasFault(value, code, detail, depth + 1))
  )
}

test('genuine NPC carrying prefix rejects strictly overweight without changing any world state', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f)
  let code: unknown
  commit(
    f.prepare((draft: any) => {
      code = f.read(draft)
    }),
  )
  assert.equal(code, 1)
  assert.equal(f.control.calls, 1)
  assert.deepEqual(pickupImage(f), before)
  assert.equal(f.ownership.itemView(f.item.sourcePath).parent, null)
  assert.equal(f.item.ground, true)
})

test('genuine NPC carrying prefix exact positive sum at capacity remains an explicit later-operation refusal', async t => {
  const f = await pickupWeightFixture(t, 4949),
    before = pickupImage(f),
    fault = pickupPrepareFault(f, (draft: any) => f.read(draft))
  assert.equal(pickupHasFault(fault, 'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS', /complexity\/grid/), true)
  assert.equal(f.control.calls, 1)
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC carrying prefix zero weight rejects only an already over-capacity inventory', async t => {
  const f = await pickupWeightFixture(t, 0, 5000),
    before = pickupImage(f)
  let code: unknown
  commit(
    f.prepare((draft: any) => {
      code = f.read(draft)
    }),
  )
  assert.equal(code, 1, '5000 Armor plus1 Key exceeds genuine5000 capacity even for incoming0')
  assert.equal(f.control.calls, 1)
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC carrying prefix zero total boundary at capacity cannot report a pickup rejection', async t => {
  const f = await pickupWeightFixture(t, 0, 4999),
    fault = pickupPrepareFault(f, (draft: any) => f.read(draft))
  assert.equal(pickupHasFault(fault, 'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS', /complexity\/grid/), true)
  assert.equal(f.control.calls, 1)
})

test('genuine NPC carrying prefix refuses signed overflow instead of claiming overweight', async t => {
  const f = await pickupWeightFixture(t, 0x7fffffff),
    before = pickupImage(f),
    fault = pickupPrepareFault(f, (draft: any) => f.read(draft))
  assert.equal(pickupHasFault(fault, 'UNSUPPORTED_INVENTORY_GRID_ARITHMETIC', /overflow/), true)
  assert.equal(f.control.calls, 1)
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC carrying prefix refuses a foreign actor item owner or completed draft before unknown weight suppliers', async t => {
  const a = await pickupWeightFixture(t),
    b = await pickupWeightFixture(t),
    beforeA = pickupImage(a),
    beforeB = pickupImage(b)
  pickupPrepareFault(a, (draft: any) =>
    api.readAuthorityOriginalNpcPickupCarryRejection(a.inputs, b.lukan, a.item, draft),
  )
  pickupPrepareFault(a, (draft: any) =>
    api.readAuthorityOriginalNpcPickupCarryRejection(a.inputs, a.lukan, b.item, draft),
  )
  let retained: any
  commit(
    a.prepare((draft: any) => {
      retained = draft
    }),
  )
  pickupFault(() => a.read(retained))
  pickupPrepareFault(a, (draft: any) =>
    api.readAuthorityOriginalNpcPickupCarryRejection({ ...a.inputs }, a.lukan, a.item, draft),
  )
  assert.equal(a.control.calls, 0)
  assert.equal(b.control.calls, 0)
  assert.deepEqual(pickupImage(a), beforeA)
  assert.deepEqual(pickupImage(b), beforeB)
})

test('genuine NPC carrying prefix keeps incoming and carried weight mutations ahead of repairing providers', async t => {
  const f = await pickupWeightFixture(t),
    held = f.ownership
      .ownedEntries(f.lukan.sourcePath)
      .map((row: any) => f.ownership.itemView(row.id).entity)
      .find((item: any) => item.base.type === 'Armor'),
    original = f.manager.sourceDocumentIdentity,
    before = pickupImage(f)
  let changed = false,
    repairs = 0
  const saved = f.item.item.weight
  f.control.onWeight = () => {
    f.item.item.weight = saved + 1
    changed = true
  }
  f.manager.sourceDocumentIdentity = function (entity: any) {
    if (changed) {
      repairs++
      f.item.item.weight = saved
      changed = false
    }
    return Reflect.apply(original, this, [entity])
  }
  try {
    const error = pickupPrepareFault(f, (draft: any) => f.read(draft))
    assert.equal(pickupHasFault(error, 'UNSUPPORTED_RAW_PLANNING_DATA', /DATA|changed|field/i), true)
    assert.equal(repairs > 0, true, 'independent full Input close still executes after the retained earlier RAW fault')
  } finally {
    f.item.item.weight = saved
    changed = false
    f.manager.sourceDocumentIdentity = original
    f.control.onWeight = null
  }
  assert.deepEqual(pickupImage(f), before)
  const weight = held.item.weight
  let carriedRepairs = 0
  f.control.onWeight = () => {
    held.item.weight = weight + 1
    changed = true
  }
  f.manager.sourceDocumentIdentity = function (entity: any) {
    if (changed) {
      carriedRepairs++
      held.item.weight = weight
      changed = false
    }
    return Reflect.apply(original, this, [entity])
  }
  try {
    const error = pickupPrepareFault(f, (draft: any) => f.read(draft))
    assert.equal(pickupHasFault(error, 'UNSUPPORTED_RAW_PLANNING_DATA', /DATA|changed|field/i), true)
    assert.equal(
      carriedRepairs > 0,
      true,
      'complete carried RAW fault survives the independent full close and its later repair',
    )
  } finally {
    held.item.weight = weight
    changed = false
    f.manager.sourceDocumentIdentity = original
    f.control.onWeight = null
  }
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
})

test('genuine NPC carrying prefix retains exact supplier faults and nonreentrancy and allows an honest retry', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    fault = Error('genuine incoming Source weight fault')
  f.control.onWeight = () => {
    throw fault
  }
  const error = pickupPrepareFault(f, (draft: any) => f.read(draft))
  assert.equal(error === fault, true, 'one incoming provider fault retains exact identity')
  assert.deepEqual(pickupImage(f), before)
  let reentry: unknown
  f.control.onWeight = () => {
    reentry = pickupFault(() => f.read((f as any).activeDraft))
  }
  commit(
    f.prepare((draft: any) => {
      ;(f as any).activeDraft = draft
      assert.equal(f.read(draft), 1)
    }),
  )
  assert.equal(pickupHasFault(reentry, 'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS', /nonreentrant/), true)
  f.control.onWeight = null
  commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC carrying prefix refuses negative Source weight before its weight callback', async t => {
  const f = await pickupWeightFixture(t, -1),
    before = pickupImage(f),
    error = pickupPrepareFault(f, (draft: any) => f.read(draft))
  assert.equal(pickupHasFault(error, 'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS', /nonnegative/), true)
  assert.equal(f.control.calls, 0)
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC carrying prefix cannot use an owned Generic weight fallback or overridden identity method', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f)
  let fallback = 0
  const old = f.ownership.weightOf
  f.ownership.weightOf = () => {
    fallback++
    return 0
  }
  try {
    commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
    assert.equal(fallback, 0, 'native-only reader never dispatches the owned fallback')
  } finally {
    f.ownership.weightOf = old
  }
  const method = f.ownership.itemIdentity
  let identityCalls = 0
  f.ownership.itemIdentity = function () {
    identityCalls++
    return Reflect.apply(method, this, arguments as any)
  }
  try {
    const error = pickupPrepareFault(f, (draft: any) => f.read(draft))
    assert.equal(pickupHasFault(error, 'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS', /identity dispatch changed/), true)
    assert.equal(f.control.calls, 1)
  } finally {
    f.ownership.itemIdentity = method
  }
  assert.deepEqual(pickupImage(f), before)
})

function pickupFaultLeaves(value: unknown, into: unknown[] = [], depth = 0): unknown[] {
  assert.ok(depth < 12, 'bounded pickup fault tree')
  const raw = pickupDiagnosticValue(value)
  if (raw !== value) return pickupFaultLeaves(raw, into, depth + 1)
  if (value instanceof AggregateError) {
    for (let i = 0; i < value.errors.length; i++) pickupFaultLeaves(value.errors[i], into, depth + 1)
  } else into.push(value)
  return into
}

test('genuine NPC native weight owner refuses an absent Source profile before any supplier', async t => {
  const f = await pickupWeightFixture(t, 4950, 50, { bindProfile: false }),
    before = pickupImage(f)
  assert.match(String(pickupFault(() => f.nativeWeight())), /retained native ordinary item Source policy/)
  pickupPrepareFault(f, (draft: any) => f.read(draft))
  assert.equal(f.control.calls, 0)
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC native weight owner refuses a Source profile without a reviewed weight supplier', async t => {
  const f = await pickupWeightFixture(t, 4950, 50, { bindWeight: false }),
    before = pickupImage(f)
  assert.match(
    String(pickupFault(() => f.nativeWeight())),
    /actual retained initial native ordinary record and weight policy/,
  )
  pickupPrepareFault(f, (draft: any) => f.read(draft))
  assert.equal(f.control.calls, 0)
  assert.deepEqual(pickupImage(f), before)
})

for (const type of ['Generic', 'Written'] as const)
  test(
    'genuine NPC native weight owner refuses an unretained Source ' + type + ' despite an accepting profile',
    async t => {
      const f = await pickupWeightFixture(t, 4950, 50, { type }),
        before = pickupImage(f),
        reviews = f.control.reviews
      assert.equal(f.item.base.type, type)
      assert.equal(
        f.ownership.itemView(f.item.sourcePath),
        null,
        'an accepting callback does not mint an unlisted ground record',
      )
      assert.match(String(pickupFault(() => f.nativeWeight())), /actual retained initial native ordinary record/)
      assert.equal(f.control.calls, 0)
      assert.equal(f.control.reviews, reviews, 'missing private membership refuses before review')
      pickupPrepareFault(f, (draft: any) => f.read(draft))
      assert.deepEqual(pickupImage(f), before)
    },
  )

test('genuine NPC native weight owner rejects replacement tables and matching replacement records', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    owner = f.ownership,
    items = owner.items,
    native = owner.nativeItemRecords,
    record = items.get(f.item.sourcePath),
    replacement = { ...record }
  assert.equal(record.entity === f.item, true)
  owner.nativeItemRecords = new WeakMap([[f.item, record]])
  try {
    assert.match(String(pickupFault(() => f.nativeWeight())), /record table|Source callbacks/)
  } finally {
    owner.nativeItemRecords = native
  }
  owner.items = new Map(items)
  try {
    assert.match(String(pickupFault(() => f.nativeWeight())), /actual retained initial native ordinary record/)
  } finally {
    owner.items = items
  }
  // The public tables agree with each other, but the new record was never
  // enrolled by the real constructor/bind. Equal fields are not provenance.
  items.set(f.item.sourcePath, replacement)
  native.set(f.item, replacement)
  try {
    assert.match(String(pickupFault(() => f.nativeWeight())), /actual retained initial native ordinary record/)
  } finally {
    items.set(f.item.sourcePath, record)
    native.set(f.item, record)
  }
  const weight = owner.nativeItemWeight
  let substitutedCalls = 0
  owner.nativeItemWeight = () => {
    substitutedCalls++
    return 4950
  }
  try {
    assert.match(String(pickupFault(() => f.nativeWeight())), /Source callbacks changed/)
  } finally {
    owner.nativeItemWeight = weight
  }
  assert.equal(substitutedCalls, 0, 'an equal numeric result does not replace the configured Source provider')
  assert.equal(f.control.calls, 0)
  assert.equal(f.nativeWeight(), 4950)
  commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC native weight owner refuses table record callback and identity accessors without invoking them', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    owner = f.ownership,
    record = owner.items.get(f.item.sourcePath)
  const rows: [object, string][] = [
    [owner, 'nativeItemRecords'],
    [owner, 'nativeItemWeight'],
    [record, 'weightIdentity'],
    [owner, 'originalItemGridIdentityMatches'],
  ]
  let reads = 0
  for (const [object, key] of rows) {
    const descriptor = Object.getOwnPropertyDescriptor(object, key)
    Object.defineProperty(object, key, {
      get() {
        reads++
        return descriptor?.value
      },
      enumerable: descriptor?.enumerable ?? false,
      configurable: true,
    })
    try {
      const error = pickupFault(() => f.nativeWeight())
      assert.equal(pickupHasFault(error, 'UNSUPPORTED_RAW_PLANNING_DATA', /DATA|accessor/i), true)
    } finally {
      if (descriptor) Object.defineProperty(object, key, descriptor)
      else Reflect.deleteProperty(object, key)
    }
  }
  assert.equal(reads, 0)
  assert.equal(f.control.calls, 0)
  const original = owner.originalItemGridIdentityMatches
  let dispatches = 0
  owner.originalItemGridIdentityMatches = () => {
    dispatches++
    return true
  }
  try {
    assert.match(String(pickupFault(() => f.nativeWeight())), /native identity dispatch changed/)
  } finally {
    Reflect.deleteProperty(owner, 'originalItemGridIdentityMatches')
  }
  assert.equal(owner.originalItemGridIdentityMatches === original, true)
  assert.equal(dispatches, 0)
  assert.equal(f.nativeWeight(), 4950)
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC native record mutation faults before a later full Input provider repairs it', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    record = f.ownership.items.get(f.item.sourcePath),
    location = record.invLocation
  let changed = false,
    repairs = 0
  f.control.onWeight = () => {
    record.invLocation = location + 1
    changed = true
  }
  f.control.onReview = () => {
    if (changed) {
      repairs++
      record.invLocation = location
      changed = false
    }
  }
  try {
    const error = pickupPrepareFault(f, (draft: any) => f.read(draft))
    assert.equal(pickupHasFault(error, 'UNSUPPORTED_RAW_PLANNING_DATA', /DATA|changed|field/i), true)
    assert.equal(repairs > 0, true, 'independent full Input close still reaches its genuine Source policy')
  } finally {
    record.invLocation = location
    f.control.onWeight = null
    f.control.onReview = null
  }
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
})

test('genuine NPC native weight owner retains thrown undefined and clears its reentry guard', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f)
  f.control.onWeight = () => {
    throw undefined
  }
  assert.equal(
    pickupFault(() => f.nativeWeight()),
    undefined,
  )
  f.control.onWeight = null
  assert.equal(f.nativeWeight(), 4950)
  let reentry: unknown
  f.control.onWeight = () => {
    reentry = pickupFault(() => f.nativeWeight())
  }
  assert.equal(f.nativeWeight(), 4950)
  assert.match(String(reentry), /nonreentrant/)
  f.control.onWeight = null
  commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC carrying prefix preserves undefined and multiple independent closing faults', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    weight = f.item.item.weight,
    closing = Error('independent full Input Source close refused')
  let closeCalls = 0
  f.control.onWeight = () => {
    f.item.item.weight = weight + 1
    f.control.onReview = () => {
      closeCalls++
      throw closing
    }
    throw undefined
  }
  let error: unknown
  try {
    error = pickupPrepareFault(f, (draft: any) => f.read(draft))
  } finally {
    f.item.item.weight = weight
    f.control.onWeight = null
    f.control.onReview = null
  }
  const leaves = pickupFaultLeaves(error)
  assert.equal(leaves.includes(undefined), true, 'the primary thrown value remains a fault')
  assert.equal(leaves.includes(closing), true, 'a failed early Raw close cannot skip the full Input close')
  assert.equal(closeCalls > 0, true)
  assert.equal(
    leaves.filter(
      value => value && typeof value === 'object' && Reflect.get(value, 'code') === 'UNSUPPORTED_RAW_PLANNING_DATA',
    ).length >= 2,
    true,
    'fresh Raw closes remain independent',
  )
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
})

test('genuine NPC native weight capability cannot be copied and is revoked by Ownership teardown', async t => {
  const f = await pickupWeightFixture(t)
  pickupFault(() => api.readInventoryNpcPickupNativeWeight({ ...f.ownership }, f.item))
  assert.equal(f.control.calls, 0)
  assert.equal(f.nativeWeight(), 4950)
  f.ownership.clear()
  assert.match(String(pickupFault(() => f.nativeWeight())), /retained native ordinary item Source policy/)
  assert.equal(f.control.calls, 1, 'teardown cannot revive the earlier Source weight capability')
})

test('genuine NPC native review cannot substitute entries for a later weight supplier to repair', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    owner = f.ownership,
    path = f.item.sourcePath,
    items = owner.items,
    native = owner.nativeItemRecords,
    record = items.get(path),
    replacement = { ...record }
  let repairs = 0
  const restore = () => {
    items.set(path, record)
    native.set(f.item, record)
  }
  const replace = () => {
    items.set(path, replacement)
    native.set(f.item, replacement)
  }
  f.control.onReview = replace
  f.control.onWeight = () => {
    repairs++
    restore()
  }
  try {
    assert.match(String(pickupFault(() => f.nativeWeight())), /canonical membership changed/)
  } finally {
    restore()
    f.control.onReview = null
    f.control.onWeight = null
  }
  assert.equal(f.control.calls, 0, 'review membership closes before invoking the next supplier')
  assert.equal(repairs, 0)
  f.control.onReview = () => {
    replace()
    throw undefined
  }
  f.control.onWeight = () => {
    repairs++
    restore()
  }
  try {
    const leaves = pickupFaultLeaves(pickupFault(() => f.nativeWeight()))
    assert.equal(
      leaves.includes(undefined),
      true,
      'a provider thrown undefined remains primary alongside its membership close',
    )
    assert.equal(
      leaves.some(error => String(error).includes('canonical membership changed')),
      true,
    )
  } finally {
    restore()
    f.control.onReview = null
    f.control.onWeight = null
  }
  assert.equal(f.control.calls, 0)
  assert.equal(repairs, 0)
  assert.deepEqual(pickupImage(f), before)
  assert.equal(f.nativeWeight(), 4950)
  commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
})

test('genuine NPC native suppliers close the existing carrying recipe before a later weight repair', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    held = f.ownership
      .ownedEntries(f.lukan.sourcePath)
      .map((row: any) => f.ownership.itemView(row.id).entity)
      .find((item: any) => item.base.type === 'Armor'),
    weight = held.item.weight,
    recipe = api.createAuthorityRawPlanningData()
  assert.equal(api.readAuthorityRawPlanningField(recipe, held.item, 'weight'), weight)
  let repairs = 0
  f.control.onReview = () => {
    held.item.weight = weight + 1
  }
  f.control.onWeight = () => {
    repairs++
    held.item.weight = weight
  }
  try {
    const error = pickupFault(() => api.readInventoryNpcPickupNativeWeight(f.ownership, f.item, recipe))
    assert.equal(pickupHasFault(error, 'UNSUPPORTED_RAW_PLANNING_DATA', /DATA|changed|field/i), true)
  } finally {
    held.item.weight = weight
    f.control.onReview = null
    f.control.onWeight = null
    api.disposeAuthorityRawPlanningData(recipe)
  }
  assert.equal(f.control.calls, 0, 'the held operand closes between genuine review and weight suppliers')
  assert.equal(repairs, 0)
  const reviews = f.control.reviews
  pickupFault(() => api.readInventoryNpcPickupNativeWeight(f.ownership, f.item, recipe))
  pickupFault(() => api.readInventoryNpcPickupNativeWeight(f.ownership, f.item, {}))
  assert.equal(f.control.reviews, reviews, 'foreign or disposed structural metadata cannot invoke a supplier')
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.equal(f.read(draft), 1)))
})

function pickupScope(f: any, draft: any, body: (ports: any) => any) {
  return api.withAuthorityOriginalNpcPickupCarryInputs(f.inputs, f.lukan, f.item, draft, body)
}
function pickupScopeNumbers(ports: any) {
  return [ports.readCurrentWeight(), ports.readIncomingWeight(), ports.readCarryCapacity()]
}
function pickupScopeHost(f: any, ports: any, trace: string[], later: () => never) {
  return {
    itemId: f.item.sourcePath,
    itemType: f.item.base.type,
    holderType: 'Npc',
    keyRingPresent: later,
    readCurrentWeight: () => {
      trace.push('current')
      return ports.readCurrentWeight()
    },
    readIncomingWeight: () => {
      trace.push('incoming')
      return ports.readIncomingWeight()
    },
    readCarryCapacity: () => {
      trace.push('capacity')
      return ports.readCarryCapacity()
    },
    readMagicTechComplexity: () => ports.review(later),
    readBackgroundId: () => ports.review(later),
    findMatchingStack: () => ports.review(later),
    readEntries: () => ports.review(later),
    readIncomingFootprint: () => ports.review(later),
  }
}

test('genuine NPC carrying scope encloses the lazy overweight kernel and revokes retained ports', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    trace: string[] = []
  let retained: any,
    laterCalls = 0,
    result: any
  commit(
    f.prepare((draft: any) => {
      result = pickupScope(f, draft, ports => {
        retained = ports
        assert.equal(Object.isFrozen(ports), true)
        return api.checkOriginalInventoryInsertion(
          pickupScopeHost(f, ports, trace, () => {
            laterCalls++
            throw Error('later metadata must stay lazy')
          }),
        )
      })
    }),
  )
  assert.deepEqual(trace, ['current', 'incoming', 'capacity'])
  assert.equal(result.code, 1)
  assert.equal(laterCalls, 0)
  assert.equal(f.control.calls, 1)
  assert.equal(
    pickupHasFault(
      pickupFault(() => retained.readCurrentWeight()),
      'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS',
      /ports are closed/,
    ),
    true,
  )
  pickupFault(() =>
    retained.review(() => {
      laterCalls++
      return 0
    }),
  )
  assert.equal(laterCalls, 0)
  assert.deepEqual(pickupImage(f), before)
})

test('genuine fitting NPC carrying scope reaches reviewed metadata and still refuses missing geometry', async t => {
  const f = await pickupWeightFixture(t, 4949),
    before = pickupImage(f),
    trace: string[] = [],
    fault = Error('actual NPC geometry owner is absent'),
    row = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === f.item.sourcePath)
  const error = pickupPrepareFault(f, (draft: any) =>
    pickupScope(f, draft, ports => {
      const host = pickupScopeHost(f, ports, trace, () => {
        throw fault
      })
      host.readMagicTechComplexity = () =>
        ports.review(() => {
          trace.push('complexity')
          return row.effectiveFields.ITEM_MAGIC_TECH_COMPLEXITY
        })
      host.readEntries = () =>
        ports.review(() => {
          trace.push('entries')
          throw fault
        })
      return api.checkOriginalInventoryInsertion(host)
    }),
  )
  assert.equal(error === fault, true)
  assert.deepEqual(trace, ['current', 'incoming', 'capacity', 'complexity', 'entries'])
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.deepEqual(pickupScope(f, draft, pickupScopeNumbers), [51, 4949, 5000])))
})

test('genuine NPC carrying scope rejects out-of-order ports and caught failures poison their draft', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f)
  let caught = 0
  pickupPrepareFault(f, (draft: any) =>
    pickupScope(f, draft, ports => {
      pickupFault(() => ports.readIncomingWeight())
      caught++
      return 1
    }),
  )
  assert.equal(caught, 1)
  assert.equal(f.control.calls, 0)
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.deepEqual(pickupScope(f, draft, pickupScopeNumbers), [51, 4950, 5000])))
})

test('genuine NPC carrying metadata review prevents held mutation followed by a repairing supplier', async t => {
  const f = await pickupWeightFixture(t, 4949),
    before = pickupImage(f),
    held = f.ownership
      .ownedEntries(f.lukan.sourcePath)
      .map((row: any) => f.ownership.itemView(row.id).entity)
      .find((item: any) => item.base.type === 'Armor'),
    weight = held.item.weight
  let repairs = 0,
    error: unknown
  try {
    error = pickupPrepareFault(f, (draft: any) =>
      pickupScope(f, draft, ports => {
        pickupScopeNumbers(ports)
        pickupFault(() =>
          ports.review(() => {
            held.item.weight = weight + 1
            return 0
          }),
        )
        pickupFault(() =>
          ports.review(() => {
            repairs++
            held.item.weight = weight
            return 0
          }),
        )
        return 0
      }),
    )
  } finally {
    held.item.weight = weight
  }
  assert.equal(repairs, 0)
  assert.equal(pickupHasFault(error, 'UNSUPPORTED_RAW_PLANNING_DATA', /DATA|changed|field/i), true)
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.deepEqual(pickupScope(f, draft, pickupScopeNumbers), [51, 4949, 5000])))
})

test('genuine NPC carrying metadata review closes native entries before a later membership repair', async t => {
  const f = await pickupWeightFixture(t, 4949),
    before = pickupImage(f),
    owner = f.ownership,
    path = f.item.sourcePath,
    items = owner.items,
    native = owner.nativeItemRecords,
    record = items.get(path),
    replacement = { ...record }
  let repairs = 0,
    error: unknown
  try {
    error = pickupPrepareFault(f, (draft: any) =>
      pickupScope(f, draft, ports => {
        pickupScopeNumbers(ports)
        pickupFault(() =>
          ports.review(() => {
            items.set(path, replacement)
            native.set(f.item, replacement)
            return 0
          }),
        )
        pickupFault(() =>
          ports.review(() => {
            repairs++
            items.set(path, record)
            native.set(f.item, record)
            return 0
          }),
        )
        return 0
      }),
    )
  } finally {
    items.set(path, record)
    native.set(f.item, record)
  }
  assert.equal(repairs, 0)
  assert.equal(
    pickupFaultLeaves(error).some(error => String(error).includes('canonical membership changed')),
    true,
  )
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.deepEqual(pickupScope(f, draft, pickupScopeNumbers), [51, 4949, 5000])))
})

test('genuine NPC carrying reviews compose nested providers and preserve undefined with closing faults', async t => {
  const f = await pickupWeightFixture(t, 4949),
    before = pickupImage(f),
    record = f.ownership.items.get(f.item.sourcePath),
    location = record.invLocation,
    trace: string[] = []
  commit(
    f.prepare((draft: any) =>
      assert.deepEqual(
        pickupScope(f, draft, ports => {
          pickupScopeNumbers(ports)
          return ports.review(() => {
            trace.push('outer')
            const first = ports.review(() => {
                trace.push('first')
                return 7
              }),
              second = ports.review(() => {
                trace.push('second')
                return 9
              })
            return [first, second]
          })
        }),
        [7, 9],
      ),
    ),
  )
  assert.deepEqual(trace, ['outer', 'first', 'second'])
  let error: unknown
  try {
    error = pickupPrepareFault(f, (draft: any) =>
      pickupScope(f, draft, ports => {
        pickupScopeNumbers(ports)
        return ports.review(() => {
          record.invLocation = location + 1
          throw undefined
        })
      }),
    )
  } finally {
    record.invLocation = location
  }
  const leaves = pickupFaultLeaves(error)
  assert.equal(leaves.includes(undefined), true)
  assert.equal(
    leaves.some(
      value => value && typeof value === 'object' && Reflect.get(value, 'code') === 'UNSUPPORTED_RAW_PLANNING_DATA',
    ),
    true,
  )
  assert.deepEqual(pickupImage(f), before)
})

test('genuine NPC carrying scope refuses async completion and copied owners without leaking live review', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f)
  let bodyCalls = 0,
    retained: any
  pickupPrepareFault(f, (draft: any) =>
    api.withAuthorityOriginalNpcPickupCarryInputs({ ...f.inputs }, f.lukan, f.item, draft, () => {
      bodyCalls++
      return 0
    }),
  )
  assert.equal(bodyCalls, 0)
  assert.equal(f.control.calls, 0)
  const error = pickupPrepareFault(f, (draft: any) =>
    pickupScope(f, draft, ports => {
      retained = ports
      pickupScopeNumbers(ports)
      return Promise.resolve(0)
    }),
  )
  assert.equal(pickupHasFault(error, 'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS', /finish synchronously/), true)
  pickupFault(() =>
    retained.review(() => {
      bodyCalls++
      return 0
    }),
  )
  assert.equal(bodyCalls, 0)
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.deepEqual(pickupScope(f, draft, pickupScopeNumbers), [51, 4950, 5000])))
})

test('genuine NPC carrying scope forwards review through native profile callbacks before later repair', async t => {
  const f = await pickupWeightFixture(t),
    before = pickupImage(f),
    held = f.ownership
      .ownedEntries(f.lukan.sourcePath)
      .map((row: any) => f.ownership.itemView(row.id).entity)
      .find((item: any) => item.base.type === 'Armor'),
    weight = held.item.weight
  let repairs = 0,
    error: unknown
  f.control.onFencedReview = () => {
    held.item.weight = weight + 1
  }
  f.control.onWeight = () => {
    repairs++
    held.item.weight = weight
  }
  try {
    error = pickupPrepareFault(f, (draft: any) => pickupScope(f, draft, pickupScopeNumbers))
  } finally {
    held.item.weight = weight
    f.control.onFencedReview = null
    f.control.onWeight = null
  }
  assert.equal(f.control.fencedReviews, 1)
  assert.equal(f.control.fencedWeights, 0)
  assert.equal(f.control.calls, 0)
  assert.equal(repairs, 0)
  assert.equal(pickupHasFault(error, 'UNSUPPORTED_RAW_PLANNING_DATA', /DATA|changed|field/i), true)
  assert.deepEqual(pickupImage(f), before)
  commit(f.prepare((draft: any) => assert.deepEqual(pickupScope(f, draft, pickupScopeNumbers), [51, 4950, 5000])))
  assert.equal(f.control.fencedWeights, 1, 'weight received the actual scope review as its third optional argument')
})

function pickupTableTransaction(f: any) {
  const before = f.ownership.items,
    records = new Map(before),
    snapshot = f.ownership.checkpointStates(),
    transaction = f.ownership.validateCheckpoint(snapshot, undefined, { records, retained: records })
  return { before, transaction, image: JSON.stringify(snapshot) }
}

test('genuine NPC native membership follows only actual ownership table apply and rollback', async t => {
  const f = await pickupWeightFixture(t),
    { before, transaction, image } = pickupTableTransaction(f)
  assert.equal(f.nativeWeight(), 4950)
  transaction.preflight(false)
  transaction.apply()
  transaction.preflight(true)
  const installed = f.ownership.items
  assert.equal(installed === before, false, 'the actual owner publishes a new fully validated table')
  assert.equal(f.nativeWeight(), 4950, 'the original private record role survives its genuine publication')
  assert.equal(JSON.stringify(f.ownership.checkpointStates()), image)
  transaction.rollback()
  transaction.preflight(false)
  assert.equal(f.ownership.items === before, true)
  assert.equal(f.nativeWeight(), 4950)
})

test('genuine NPC table publication leaves other worlds isolated and never adopts a copied public table', async t => {
  const f = await pickupWeightFixture(t),
    other = await pickupWeightFixture(t),
    { before, transaction } = pickupTableTransaction(f),
    otherTable = other.ownership.items
  transaction.apply()
  const installed = f.ownership.items,
    calls = f.control.calls
  try {
    f.ownership.items = new Map(installed)
    assert.match(
      String(pickupFault(() => f.nativeWeight())),
      /record table|retained initial|canonical|membership|owner fields/,
    )
    assert.equal(f.control.calls, calls, 'a copied public table cannot invoke a Source weight provider')
  } finally {
    f.ownership.items = installed
  }
  assert.equal(f.nativeWeight(), 4950)
  assert.equal(other.ownership.items === otherTable, true)
  assert.equal(other.nativeWeight(), 4950)
  transaction.rollback()
  assert.equal(f.ownership.items === before, true)
  assert.equal(other.ownership.items === otherTable, true)
})

test('genuine NPC table continuity survives a real partial own-write fault and a later Engine undo', async t => {
  const f = await pickupWeightFixture(t),
    { before, transaction, image } = pickupTableTransaction(f),
    define = Object.defineProperty,
    descriptor = Object.getOwnPropertyDescriptor(Object, 'defineProperty')!,
    fault = Error('owned partial item-table write fault')
  let wroteTable = false,
    stopped = false
  Object.defineProperty(Object, 'defineProperty', {
    ...descriptor,
    value: function (object: object, key: PropertyKey, value: PropertyDescriptor) {
      if (wroteTable && !stopped && key === 'inventory') {
        stopped = true
        throw fault
      }
      const result = Reflect.apply(define, Object, [object, key, value])
      if (object === f.ownership && key === 'items') wroteTable = true
      return result
    },
  })
  try {
    assert.equal(pickupFault(() => transaction.apply()) === fault, true)
  } finally {
    define(Object, 'defineProperty', descriptor)
  }
  assert.equal(wroteTable, true)
  assert.equal(stopped, true)
  assert.equal(f.ownership.items === before, true)
  assert.equal(f.nativeWeight(), 4950)
  assert.equal(JSON.stringify(f.ownership.checkpointStates()), image)
  const late = Error('owned table publication later participant fault')
  let reached = 0
  const tx = f.prepare((draft: any) => {
    draft.enlist({
      preflightApply() {
        transaction.preflight(false)
      },
      apply() {
        transaction.apply()
      },
      preflightRollback() {
        transaction.preflight(true)
      },
      rollback() {
        transaction.rollback()
      },
    })
    draft.enlist({
      apply() {
        reached++
        assert.equal(f.ownership.items === before, false)
        assert.equal(f.nativeWeight(), 4950)
        throw late
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned table publication later participant fault/)
  assert.equal(reached, 1)
  assert.equal(f.ownership.items === before, true)
  assert.equal(f.nativeWeight(), 4950)
  assert.equal(JSON.stringify(f.ownership.checkpointStates()), image)
})

test('genuine NPC native supplier closes private current table even when public field is restored after an authorized install', async t => {
  const f = await pickupWeightFixture(t),
    { before, transaction } = pickupTableTransaction(f)
  let installed: any, error: unknown
  f.control.onWeight = () => {
    transaction.apply()
    installed = f.ownership.items
    f.ownership.items = before
  }
  try {
    error = pickupFault(() => f.nativeWeight())
  } finally {
    f.control.onWeight = null
    if (installed) f.ownership.items = installed
    if (installed) transaction.rollback()
  }
  assert.ok(installed)
  assert.equal(installed === before, false)
  assert.match(String(error), /canonical membership changed/)
  assert.equal(f.ownership.items === before, true)
  assert.equal(f.nativeWeight(), 4950, 'honest read works after actual undo')
})
