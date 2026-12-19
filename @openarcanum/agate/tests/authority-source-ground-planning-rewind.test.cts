// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine component rewind/Source-child lifetime regressions. No Route planning
// acceptance or whole-world outer-tail grant is inferred from these caps.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcRouteWorld } =
  require('./fixtures/original-npc-route-world.cts') as import('./fixtures/original-npc-route-world.cts').OriginalNpcRouteWorldFixtures
const { createAuthoritySourceGroundWorld } =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export * from './server/authority/AuthoritySourceGroundOrder'",
        "export {default as SpatialJournal} from './server/authority/AuthoritySpatialJournal'",
        "export * from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityRawPlanningData'",
        "export * from './shared/entity/Manager'",
        "export {default as Prototype} from './shared/entity/Prototype'",
        "export * from './server/authority/OriginalFollowerWorld'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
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
        "export {default as RouteWorld} from './server/authority/AuthorityOriginalNpcRouteWorld'",
        "export {default as PortalActions} from './server/authority/OriginalPortalActions'",
        "export {default as GameMap} from './shared/map/GameMap'",
        "export {default as Sector} from './shared/map/Sector'",
        "export * from './server/authority/AuthorityEditorSpatialOrder'",
        "export * from './server/authority/AuthorityInitialSpatialOrder'",
        "export {default as StaticQueries} from './server/authority/AuthorityStaticReferenceQueries'",
        "export * from './server/authority/OriginalItemBirthTerrain'",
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
const pure = (action: () => unknown) =>
  assert.throws(action, /Raw planning DATA|planning|Planning|disposed|revoked|quiescent/)
function image(t: import('node:test').TestContext, f: any, ground = f.order) {
  const references = f.references,
    population = api.captureAuthorityRuntimeReferencePlanningPopulation(references),
    cap = api.captureAuthoritySourceGroundPlanningImage(ground, population)
  t.after(() => {
    api.disposeAuthoritySourceGroundPlanningImage(ground, cap)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(references, population)
  })
  return {
    population,
    cap,
    rows: api.readAuthoritySourceGroundPlanningImage(ground, cap),
    actors: api.readAuthoritySourceGroundPlanningActors(ground, cap),
  }
}
async function world(t: import('node:test').TestContext, extra: Record<string, unknown> = {}) {
  return createOriginalNpcRouteWorld(t, api, { deferBackend: true, sourcePool: false, routeObjects: true, ...extra })
}
function own(target: any, key: PropertyKey) {
  const d = Object.getOwnPropertyDescriptor(target, key)
  assert.equal(!!d && Object.hasOwn(d, 'value'), true, 'owned DATA fixture field')
  return d!
}
function rawTarget(value: object) {
  return api.Prototype.componentStructureTarget(value) ?? value
}
function restore(target: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(target, key, descriptor)
  else Reflect.deleteProperty(target, key)
}

function preparedPair(f: any, p: any, ground = f.order) {
  const reference = f.references.prepareUniverse(f.manager.entities, f.mint ? f.mint() : f.universe()),
    token = {}
  ground.begin(token, reference.allocations, f.manager.entities)
  const links = ground.prepare(token),
    referenceRewind = api.prepareAuthorityRuntimeReferencePlanningRewind(f.references, p.population, reference),
    groundRewind = api.prepareAuthoritySourceGroundPlanningRewind(ground, p.cap, links, referenceRewind),
    common = api.prepareAuthorityWorldCommit([reference, links])
  return { reference, links, referenceRewind, groundRewind, common }
}
function retireReceipts(f: any, pair: any, ground = f.order) {
  api.disposeAuthoritySourceGroundPlanningRewind(ground, pair.groundRewind)
  api.disposeAuthorityRuntimeReferencePlanningRewind(f.references, pair.referenceRewind)
}
function renew(t: import('node:test').TestContext, f: any, pair: any, ground = f.order) {
  const references = f.references,
    population = api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(references, pair.referenceRewind),
    cap = api.rebaseAuthoritySourceGroundPlanningAfterRewind(ground, pair.groundRewind, population)
  t.after(() => {
    api.disposeAuthoritySourceGroundPlanningImage(ground, cap)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(references, population)
  })
  return { population, cap }
}

test('actual Ref and Ground rollback receipts renew new caps and retire the exact old capabilities', async t => {
  const f = await world(t),
    p = image(t, f),
    pair = preparedPair(f, p),
    beforeRevision = f.order.queryRevision()
  try {
    pair.common.preflightApply()
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap)
    pure(() => api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, pair.referenceRewind))
    pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(f.order, pair.groundRewind))
    pair.common.apply()
    pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population))
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap))
    pure(() => api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, pair.referenceRewind))
    pair.common.preflightRollback()
    pair.common.rollback()
    pair.common.discard()
    assert.equal(
      f.order.queryRevision(),
      beforeRevision + 2,
      'real apply and rollback each retain their monotonic Ground epoch',
    )
    pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population))
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap))
    const next = renew(t, f, pair)
    assert.equal(next.population === p.population, false)
    assert.equal(next.cap === p.cap, false)
    assert.deepEqual(
      api.readAuthoritySourceGroundPlanningImage(f.order, next.cap),
      p.rows,
      'exact scalar rows, ordered links and coverage survive genuine undo',
    )
    api.disposeAuthoritySourceGroundPlanningImage(f.order, p.cap)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, next.population)
    api.assertAuthoritySourceGroundPlanningImage(f.order, next.cap)
    api.assertAuthoritySourceGroundPlanningImage(f.order, next.cap, next.population)
    assert.equal(
      api.readAuthoritySourceGroundPlanningSnapshot(f.order, next.cap, next.population).value ===
        api.readAuthoritySourceGroundPlanningImage(f.order, next.cap),
      true,
    )
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, next.cap, p.population))
    pure(() => api.readAuthoritySourceGroundPlanningSnapshot(f.order, next.cap, p.population))
    pure(() => api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, pair.referenceRewind))
    pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(f.order, pair.groundRewind, next.population))
  } finally {
    pair.common.discard()
    retireReceipts(f, pair)
  }
})

test('copied genuine facades receipts and wrong old-population joins never mint a rewind capability', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true }),
    ground = f.boot(),
    other = f.boot()
  t.after(() => f.close())
  const p = image(t, f, ground),
    otherImage = image(t, f, other),
    differentPopulation = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references),
    references = f.references,
    reference = f.references.prepareUniverse(f.manager.entities, f.universe()),
    token = {},
    otherToken = {}
  t.after(() => api.disposeAuthorityRuntimeReferencePlanningPopulation(references, differentPopulation))
  ground.begin(token, reference.allocations, f.manager.entities)
  other.begin(otherToken, reference.allocations, f.manager.entities)
  const links = ground.prepare(token),
    otherLinks = other.prepare(otherToken),
    referenceRewind = api.prepareAuthorityRuntimeReferencePlanningRewind(f.references, p.population, reference)
  try {
    pure(() => api.prepareAuthorityRuntimeReferencePlanningRewind(f.references, p.population, { ...reference }))
    pure(() => api.prepareAuthoritySourceGroundPlanningRewind(ground, p.cap, { ...links }, referenceRewind))
    pure(() => api.prepareAuthoritySourceGroundPlanningRewind(ground, p.cap, otherLinks, referenceRewind))
    pure(() => api.prepareAuthoritySourceGroundPlanningRewind(ground, p.cap, links, { ...referenceRewind }))
    pure(() => api.prepareAuthoritySourceGroundPlanningRewind(ground, otherImage.cap, links, referenceRewind))
    pure(() =>
      api.assertAuthorityRuntimeReferencePlanningRewindCandidate(
        f.references,
        referenceRewind,
        differentPopulation,
        reference.allocations,
      ),
    )
    const groundRewind = api.prepareAuthoritySourceGroundPlanningRewind(ground, p.cap, links, referenceRewind)
    pure(() => api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, { ...referenceRewind }))
    pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(ground, { ...groundRewind }))
    api.disposeAuthoritySourceGroundPlanningRewind(ground, groundRewind)
    api.disposeAuthoritySourceGroundPlanningRewind(ground, groundRewind)
    pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(ground, groundRewind))
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.assertAuthoritySourceGroundPlanningImage(ground, p.cap)
  } finally {
    otherLinks.discard()
    links.discard()
    reference.discard()
    api.disposeAuthorityRuntimeReferencePlanningRewind(f.references, referenceRewind)
  }
})

test('stable References movement refuses renewal until actual PartyPlacement has rewound after Ground undo', async t => {
  const f = await world(t),
    p = image(t, f),
    actor = f.lukan,
    x = actor.base.location.x,
    y = actor.base.location.y,
    placement = api.preparePartyPlacement([{ entity: actor, destination: f.map, position: [x + 1, y] }]),
    journal = new api.SpatialJournal({ manager: f.manager, maps: f.maps, references: f.references, order: f.order }),
    links = journal.prepareMoves(placement.movementOperations),
    receipt = api.prepareAuthoritySourceGroundPlanningRewind(f.order, p.cap, links),
    beforeRevision = f.order.queryRevision()
  let physical = false,
    derived = false
  try {
    placement.preflightApply()
    links.preflightApply()
    placement.apply()
    physical = true
    links.apply()
    derived = true
    assert.equal(actor.base.location.x, x + 1)
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    links.preflightRollback()
    links.rollback()
    derived = false
    links.discard()
    assert.equal(actor.base.location.x, x + 1, 'common derived rollback runs before outer physical rollback')
    pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(f.order, receipt))
    placement.preflightRollback()
    placement.rollback()
    physical = false
    const cap = api.rebaseAuthoritySourceGroundPlanningAfterRewind(f.order, receipt),
      ground = f.order
    t.after(() => api.disposeAuthoritySourceGroundPlanningImage(ground, cap))
    assert.equal(actor.base.location.x, x)
    assert.equal(f.order.queryRevision(), beforeRevision + 2)
    assert.deepEqual(api.readAuthoritySourceGroundPlanningImage(f.order, cap), p.rows)
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.assertAuthoritySourceGroundPlanningImage(f.order, cap, p.population)
    const joined = api.readAuthoritySourceGroundPlanningSnapshot(f.order, cap, p.population)
    assert.equal(joined.value === api.readAuthoritySourceGroundPlanningImage(f.order, cap), true)
    assert.equal(joined.actors === p.actors, true, 'stable Reference rewind retains the original weak actor index')
    const other = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references)
    try {
      api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, other)
      pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, cap, other))
      pure(() => api.readAuthoritySourceGroundPlanningSnapshot(f.order, cap, other))
    } finally {
      api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, other)
    }
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population))
    pure(() => api.readAuthoritySourceGroundPlanningSnapshot(f.order, p.cap, p.population))
  } finally {
    if (derived) links.rollback()
    links.discard()
    if (physical) placement.rollback()
    api.disposeAuthoritySourceGroundPlanningRewind(f.order, receipt)
  }
})

test('publish plain discard and a later genuine epoch cannot be presented as the recorded undo', async t => {
  const f = await world(t),
    p = image(t, f),
    published = preparedPair(f, p)
  published.common.preflightApply()
  published.common.apply()
  published.common.publish()
  published.common.discard()
  pure(() => api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, published.referenceRewind))
  pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(f.order, published.groundRewind))
  retireReceipts(f, published)
  const q = image(t, f),
    discarded = preparedPair(f, q)
  discarded.common.discard()
  pure(() => api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, discarded.referenceRewind))
  pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(f.order, discarded.groundRewind))
  retireReceipts(f, discarded)
  const r = image(t, f),
    rewound = preparedPair(f, r)
  rewound.common.preflightApply()
  rewound.common.apply()
  rewound.common.rollback()
  rewound.common.discard()
  const current = image(t, f),
    later = preparedPair(f, current)
  later.common.preflightApply()
  later.common.apply()
  later.common.rollback()
  later.common.discard()
  pure(() => api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, rewound.referenceRewind))
  pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(f.order, rewound.groundRewind))
  const fresh = renew(t, f, later)
  api.assertAuthoritySourceGroundPlanningImage(f.order, fresh.cap)
  retireReceipts(f, rewound)
  retireReceipts(f, later)
})

test('real receipt epoch renewal still rejects late raw mutation and only accepts exact descriptor repair', async t => {
  const f = await world(t),
    p = image(t, f),
    pair = preparedPair(f, p),
    offset = rawTarget(f.lukan.base.offset),
    saved = own(offset, 'x')
  pair.common.preflightApply()
  pair.common.apply()
  pair.common.rollback()
  pair.common.discard()
  const population = api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, pair.referenceRewind),
    references = f.references,
    ground = f.order
  t.after(() => api.disposeAuthorityRuntimeReferencePlanningPopulation(references, population))
  try {
    Object.defineProperty(offset, 'x', { ...saved, value: saved.value + 1 })
    pure(() => api.rebaseAuthoritySourceGroundPlanningAfterRewind(ground, pair.groundRewind, population))
  } finally {
    Object.defineProperty(offset, 'x', saved)
  }
  const cap = api.rebaseAuthoritySourceGroundPlanningAfterRewind(ground, pair.groundRewind, population)
  t.after(() => api.disposeAuthoritySourceGroundPlanningImage(ground, cap))
  assert.deepEqual(api.readAuthoritySourceGroundPlanningImage(ground, cap), p.rows)
  api.disposeAuthoritySourceGroundPlanningImage(ground, p.cap)
  api.assertAuthoritySourceGroundPlanningImage(ground, cap)
  retireReceipts(f, pair)
})

test('genuine baseline disposal revokes initial-row Universe Ref and Ground child stamps without provider calls', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true }),
    ground = f.boot()
  t.after(() => f.close())
  const p = image(t, f, ground),
    source = api.captureOriginalGroundSourcesPlanningLifetime(f.sources, f.manager),
    baseline = api.captureOriginalGroundReferencesPlanningLifetime(f.baseline, f.sources, f.manager),
    initial = api.captureOriginalRuntimeInitialRowsPlanningLifetime(f.initialRows, f.manager),
    universe = f.universe(),
    stamp = api.captureAuthorityReferenceUniversePlanningStamp(universe, f.manager, f.manager.entities)
  api.assertAuthorityReferenceUniversePlanningStamp(stamp, universe, f.manager, f.manager.entities)
  api.assertOriginalGroundReferencesPlanningLifetime(baseline, f.baseline, f.sources, f.manager)
  api.assertOriginalRuntimeInitialRowsPlanningLifetime(initial, f.initialRows, f.manager)
  f.baseline.dispose()
  pure(() => api.assertOriginalGroundReferencesPlanningLifetime(baseline, f.baseline, f.sources, f.manager))
  pure(() => api.assertOriginalRuntimeInitialRowsPlanningLifetime(initial, f.initialRows, f.manager))
  pure(() => api.assertAuthorityReferenceUniversePlanningStamp(stamp, universe, f.manager, f.manager.entities))
  pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population))
  pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, p.cap))
  api.assertOriginalGroundSourcesPlanningLifetime(source, f.sources, f.manager)
  api.disposeOriginalGroundSourcesPlanningLifetime(source)
  api.disposeOriginalGroundReferencesPlanningLifetime(baseline)
  api.disposeOriginalRuntimeInitialRowsPlanningLifetime(initial)
  api.disposeAuthorityReferenceUniversePlanningStamp(stamp)
  universe.dispose()
})

test('actual SourceHistory disposal expires standalone Ref population and Ground image through their own child proof', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true }),
    ground = f.boot()
  t.after(() => f.close())
  const p = image(t, f, ground),
    history = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, f.manager),
    initial = api.captureOriginalRuntimeInitialRowsPlanningLifetime(f.initialRows, f.manager)
  api.assertOriginalSourceHistoryPlanningLifetime(history, f.history, f.initialRows, f.manager)
  f.history.dispose()
  pure(() => api.assertOriginalSourceHistoryPlanningLifetime(history, f.history, f.initialRows, f.manager))
  pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population))
  pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, p.cap))
  api.assertOriginalRuntimeInitialRowsPlanningLifetime(initial, f.initialRows, f.manager)
  api.disposeOriginalSourceHistoryPlanningLifetime(history)
  api.disposeOriginalRuntimeInitialRowsPlanningLifetime(initial)
})

test('closed genuine Editor acquisition stamps reject copies foreign receivers and actual Manager revocation', async t => {
  let callbacks = 0
  const provider = () => {
      callbacks++
      return null
    },
    f = await world(t, { sourceOffset: provider }),
    p = image(t, f),
    before = callbacks,
    editor = api.captureAuthorityEditorSpatialOrderPlanningLifetime(f.editor, f.initialRows, f.manager)
  api.assertAuthoritySourceGroundPlanningOffsetProvider(f.order, provider)
  pure(() => api.assertAuthoritySourceGroundPlanningOffsetProvider(f.order, () => null))
  api.assertAuthorityEditorSpatialOrderPlanningLifetime(editor, f.editor, f.initialRows, f.manager)
  pure(() => api.assertAuthorityEditorSpatialOrderPlanningLifetime({ ...editor }, f.editor, f.initialRows, f.manager))
  pure(() => api.assertAuthorityEditorSpatialOrderPlanningLifetime(editor, { ...f.editor }, f.initialRows, f.manager))
  f.manager.disposeInitialSpatialAcquisition(f.acquisition)
  pure(() => api.assertAuthorityEditorSpatialOrderPlanningLifetime(editor, f.editor, f.initialRows, f.manager))
  pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap))
  assert.equal(callbacks, before, 'lifetime and raw revocation checks never call sourceOffset')
  api.disposeAuthorityEditorSpatialOrderPlanningLifetime(editor)
  api.disposeAuthorityEditorSpatialOrderPlanningLifetime(editor)
  pure(() => api.assertAuthorityEditorSpatialOrderPlanningLifetime(editor, f.editor, f.initialRows, f.manager))
})

export type {}
