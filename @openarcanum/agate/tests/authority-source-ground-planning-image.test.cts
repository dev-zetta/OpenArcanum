// SPDX-License-Identifier: GPL-3.0-or-later
// Structural image regressions only. Genuine existing encoded Source fixtures;
// no Route plan acceptance, callback-free owner aggregation or Server grant.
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

test('raw recipes reject accessors and unknown proxies without invocation and use native Map/Set data', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    map = new Map([
      ['a', 3],
      ['b', 4],
    ]),
    flags = { _set: new Set(['A']) },
    record = { value: 7 },
    point = { x: -0, y: 2 }
  let callbacks = 0
  Object.defineProperty(map, 'get', {
    value() {
      callbacks++
      throw Error('own Map.get must not run')
    },
    configurable: true,
  })
  Object.defineProperty(map, 'entries', {
    value() {
      callbacks++
      throw Error('own Map.entries must not run')
    },
    configurable: true,
  })
  assert.deepEqual(api.readAuthorityRawPlanningMap(recipe, map), [
    ['a', 3],
    ['b', 4],
  ])
  assert.equal(api.readAuthorityRawPlanningMutableFlags(recipe, flags, ['A', 'B']), 1)
  assert.deepEqual(api.readAuthorityRawPlanningArray(recipe, [11, 12]), [11, 12])
  api.readAuthorityRawPlanningRecord(recipe, record)
  const pair = api.readAuthorityRawPlanningPoint(recipe, point)
  assert.equal(Object.is(pair[0], -0), true)
  flags._set = new Set(['A'])
  api.assertAuthorityRawPlanningData(recipe)
  point.x = 0
  pure(() => api.assertAuthorityRawPlanningData(recipe))
  point.x = -0
  api.assertAuthorityRawPlanningData(recipe)
  record.value = 8
  pure(() => api.assertAuthorityRawPlanningData(recipe))
  record.value = 7
  Object.defineProperty(record, 'extra', { value: 1, configurable: true })
  pure(() => api.assertAuthorityRawPlanningData(recipe))
  Reflect.deleteProperty(record, 'extra')
  const getter = {}
  Object.defineProperty(getter, 'value', {
    get() {
      callbacks++
      return 7
    },
  })
  pure(() => api.readAuthorityRawPlanningField(recipe, getter, 'value'))
  pure(() =>
    api.readAuthorityRawPlanningField(
      recipe,
      new Proxy(
        { value: 7 },
        {
          get() {
            callbacks++
            return 7
          },
          getOwnPropertyDescriptor() {
            callbacks++
            return undefined
          },
        },
      ),
      'value',
    ),
  )
  pure(() => api.assertAuthorityRawPlanningData({ ...recipe }))
  pure(() =>
    api.assertAuthorityRawPlanningData(
      new Proxy(recipe, {
        get() {
          callbacks++
          return undefined
        },
      }),
    ),
  )
  assert.equal(callbacks, 0)
  api.disposeAuthorityRawPlanningData(recipe)
  api.disposeAuthorityRawPlanningData(recipe)
  pure(() => api.assertAuthorityRawPlanningData(recipe))
})

test('real GameMap image retains complete ordered buckets and rereads no offset or Visual provider', async t => {
  let offsets = 0
  const f = await world(t, {
      sourceOffset: () => {
        offsets++
        return null
      },
    }),
    snapshot = f.order.snapshot(),
    before = offsets,
    p = image(t, f),
    values = p.rows,
    population = api.readAuthorityRuntimeReferencePlanningPopulation(f.references, p.population),
    deref = WeakRef.prototype.deref
  assert.equal(f.map instanceof api.GameMap, true)
  assert.equal(offsets, before, 'raw capture and read do not call sourceOffset')
  assert.deepEqual(values.coverage, snapshot.coverage)
  assert.deepEqual(values.loaded, snapshot.loaded)
  assert.deepEqual(values.find, snapshot.find)
  assert.deepEqual(
    values.rows.map((r: any) => [r.key, r.incarnation, r.active, r.pose, r.recordedScreenOffset, r.ordering]),
    snapshot.rows.map((r: any) => [r.key, r.incarnation, r.active, r.pose, r.screenOffset, r.ordering]),
  )
  assert.equal(p.actors.length, f.manager.entities.size, 'complete current registered allocation list')
  assert.equal(values.rows.filter((r: any) => r.actorIndex !== null).length, p.actors.length)
  for (const row of values.rows) {
    assert.equal(Object.isFrozen(row) && Object.isFrozen(row.raw), true)
    if (row.actorIndex !== null) {
      const actor = deref.call(p.actors[row.actorIndex])
      assert.equal(!!actor, true)
      assert.equal(
        population.rows.some((x: any) => x.actorIndex === row.actorIndex && x.row.key === row.key),
        true,
      )
    }
  }
  assert.equal(
    values.rows.some((r: any) => r.typeId === 1 && r.raw.portalFlags.available),
    true,
  )
  assert.equal(
    values.rows.some((r: any) => r.typeId === 3 && r.raw.sceneryFlags.available),
    true,
  )
  assert.equal(
    values.rows.some((r: any) => r.typeId === 16 && r.raw.spellFlags.available && r.raw.spellFlags.value === 0),
    true,
  )
  const old = Object.getOwnPropertyDescriptor(f.lukan.visual, 'getCurrent')
  let visuals = 0
  try {
    Object.defineProperty(f.lukan.visual, 'getCurrent', {
      value() {
        visuals++
        throw Error('Visual provider must never run in raw tail')
      },
      writable: true,
      configurable: true,
    })
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap))
    assert.equal(visuals, 0)
  } finally {
    restore(f.lukan.visual, 'getCurrent', old)
  }
  api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap)
  assert.equal(offsets, before)
  f.references.assertCurrentPopulation()
  f.order.validateCurrent()
  assert.equal(offsets > before, true, 'full existing callbackful boundary remains separate')
  api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap)
})

test('real Source raw tail rejects late flags AID offset pose and Portal admission-key mutation', async t => {
  const f = await world(t),
    p = image(t, f),
    actor = f.lukan,
    portal = [...f.manager.entities.values()].find((a: any) => a.base.type === 'Portal') as any,
    scenery = [...f.manager.entities.values()].find((a: any) => a.base.type === 'Scenery') as any
  const checkMutation = (mutate: () => void, undo: () => void) => {
    try {
      mutate()
      pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap))
    } finally {
      undo()
    }
    api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap)
  }
  checkMutation(
    () => actor.base.flags.add('NoBlock'),
    () => actor.base.flags.remove('NoBlock'),
  )
  checkMutation(
    () => actor.spell.flags.add('Floating'),
    () => actor.spell.flags.remove('Floating'),
  )
  const hadFire = scenery.scenery.flags.has('IsFire')
  checkMutation(
    () => (hadFire ? scenery.scenery.flags.remove('IsFire') : scenery.scenery.flags.add('IsFire')),
    () => (hadFire ? scenery.scenery.flags.add('IsFire') : scenery.scenery.flags.remove('IsFire')),
  )
  const hadJammed = portal.portal.flags.has('Jammed')
  checkMutation(
    () => (hadJammed ? portal.portal.flags.remove('Jammed') : portal.portal.flags.add('Jammed')),
    () => (hadJammed ? portal.portal.flags.add('Jammed') : portal.portal.flags.remove('Jammed')),
  )
  const current = rawTarget(actor.visual.classes.current),
    aid = Object.getOwnPropertyDescriptor(current, 'rawId'),
    word = actor.visual.classes.current.rawId
  checkMutation(
    () =>
      Object.defineProperty(current, 'rawId', {
        value: (word ^ 1) >>> 0,
        writable: true,
        configurable: true,
        enumerable: true,
      }),
    () => restore(current, 'rawId', aid),
  )
  const offset = rawTarget(actor.base.offset),
    ox = own(offset, 'x')
  checkMutation(
    () => Object.defineProperty(offset, 'x', { ...ox, value: ox.value + 1 }),
    () => Object.defineProperty(offset, 'x', ox),
  )
  const location = rawTarget(actor.base.location),
    lx = own(location, 'x')
  checkMutation(
    () => Object.defineProperty(location, 'x', { ...lx, value: lx.value + 1 }),
    () => Object.defineProperty(location, 'x', lx),
  )
  const portalRaw = rawTarget(portal.portal),
    key = Object.getOwnPropertyDescriptor(portalRaw, 'keyID')
  checkMutation(
    () =>
      Object.defineProperty(portalRaw, 'keyID', { value: 12345, writable: true, configurable: true, enumerable: true }),
    () => restore(portalRaw, 'keyID', key),
  )
  assert.equal(
    api
      .readAuthoritySourceGroundPlanningImage(f.order, p.cap)
      .rows.find((r: any) => r.actorIndex !== null && r.typeId === 16).raw !== null,
    true,
  )
})

test('known GameMap accessor branch refuses intermediate and own getter shadows without invoking them', async t => {
  const f = await world(t),
    population = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references),
    prototype = Object.getPrototypeOf(f.map)
  let getters = 0
  t.after(() => api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, population))
  const shadow = Object.create(prototype)
  Object.defineProperty(shadow, 'entityManager', {
    get() {
      getters++
      return f.manager
    },
  })
  try {
    Object.setPrototypeOf(f.map, shadow)
    pure(() => api.captureAuthoritySourceGroundPlanningImage(f.order, population))
    assert.equal(getters, 0)
  } finally {
    Object.setPrototypeOf(f.map, prototype)
  }
  try {
    Object.defineProperty(f.map, 'entityManager', {
      get() {
        getters++
        return f.manager
      },
      configurable: true,
    })
    pure(() => api.captureAuthoritySourceGroundPlanningImage(f.order, population))
    assert.equal(getters, 0)
  } finally {
    Reflect.deleteProperty(f.map, 'entityManager')
  }
  const cap = api.captureAuthoritySourceGroundPlanningImage(f.order, population)
  api.disposeAuthoritySourceGroundPlanningImage(f.order, cap)
})

test('private Manager stamps bind genuine registered lifetime and exact Source document records', async t => {
  const f = await world(t),
    actor = f.lukan,
    registry = f.manager.entities,
    stamp = api.captureManagerPlanningAllocation(f.manager, actor, registry),
    document = api.captureManagerPlanningSourceDocument(f.manager, actor),
    prototype = f.manager.prototypes.get('17106'),
    prototypeDocument = api.captureManagerPlanningSourceDocument(f.manager, prototype)
  const identity = api.readManagerPlanningSourceDocument(f.manager, document, actor)
  assert.equal(typeof identity === 'string' && /^[a-f0-9]{64}$/.test(identity), true, 'real loader document identity')
  assert.equal(identity, f.manager.sourceDocumentIdentity(actor))
  assert.equal(
    api.readManagerPlanningSourceDocument(f.manager, prototypeDocument, prototype),
    f.manager.sourceDocumentIdentity(prototype),
  )
  api.assertManagerPlanningAllocation(f.manager, stamp, actor, registry)
  pure(() => api.assertManagerPlanningAllocation(f.manager, { ...stamp }, actor, registry))
  pure(() => api.readManagerPlanningSourceDocument(f.manager, { ...document }, actor))
  pure(() => api.assertManagerPlanningAllocation(f.manager, stamp, f.npc, registry))
  f.manager.removeEntity(actor)
  pure(() => api.assertManagerPlanningAllocation(f.manager, stamp, actor, registry))
  pure(() => api.assertManagerPlanningSourceDocument(f.manager, document, actor))
  api.disposeManagerPlanningAllocation(f.manager, stamp)
  api.disposeManagerPlanningAllocation(f.manager, stamp)
  api.disposeManagerPlanningSourceDocument(f.manager, document)
  api.disposeManagerPlanningSourceDocument(f.manager, prototypeDocument)
})

test('raw Universe and initial-seed revocation cannot be hidden by the same References object', async t => {
  const f = await world(t),
    p = image(t, f),
    universe = f.mint(),
    stamp = api.captureAuthorityReferenceUniversePlanningStamp(universe, f.manager, f.manager.entities)
  api.assertAuthorityReferenceUniversePlanningStamp(stamp, universe, f.manager, f.manager.entities)
  universe.dispose()
  pure(() => api.assertAuthorityReferenceUniversePlanningStamp(stamp, universe, f.manager, f.manager.entities))
  api.disposeAuthorityReferenceUniversePlanningStamp(stamp)
  f.initialWorld.dispose()
  pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population))
  pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap))
  api.disposeAuthoritySourceGroundPlanningImage(f.order, p.cap)
  api.disposeAuthoritySourceGroundPlanningImage(f.order, p.cap)
  pure(() => api.readAuthoritySourceGroundPlanningImage(f.order, p.cap))
  api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
  api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
})

test('existing encoded SEC history retains metadata-only rows and original order without inventing actors', async t => {
  const f = await createAuthoritySourceGroundWorld(api, {
      staticFlags: 4,
      staticSceneryFlags: 0x201,
      fixedInitialStructure: true,
    }),
    ground = f.boot()
  t.after(() => f.close())
  const before = ground.snapshot(),
    p = image(t, f, ground),
    metadata = p.rows.rows.filter((r: any) => r.actorIndex === null)
  assert.equal(metadata.length > 0, true, 'existing owned SEC has real Source-only static rows')
  assert.deepEqual(p.rows.coverage, before.coverage)
  assert.deepEqual(p.rows.loaded, before.loaded)
  assert.deepEqual(p.rows.find, before.find)
  const source = new Map<string, any>(f.history.objects.map((row: any) => [row.key, row])),
    expectedKeys = before.rows
      .filter((row: any) => f.references.resolve(row.handle) === null)
      .map((row: any) => row.key)
  assert.deepEqual(
    metadata.map((row: any) => row.key),
    expectedKeys,
    'all exact metadata rows, including source-only aggregate Mobiles',
  )
  const actual = metadata.map((row: any) => [
      row.sourceRowKey,
      row.typeId,
      row.executable,
      row.raw?.storedBaseFlags,
      row.raw?.effectiveBaseFlags,
      row.raw?.baseOffset,
      row.raw?.visualRawAid,
      row.raw?.sceneryFlags,
      row.raw?.spellFlags,
      row.raw?.portalFlags,
    ]),
    expected = metadata.map((row: any) => {
      const original = source.get(row.sourceRowKey)
      assert.equal(!!original, true, 'metadata retains a genuine captured source row')
      return [
        original.key,
        original.type,
        false,
        original.baseFlags,
        original.baseFlags,
        original.screenOffset,
        original.currentArtId,
        original.type === 3 ? { available: true, value: original.sceneryFlags } : { available: false },
        { available: false },
        { available: false },
      ]
    })
  assert.deepEqual(actual, expected, 'each row matches its actual encoded SEC or aggregate source facts')
  const statics = f.history.objects.filter((row: any) => row.kind === 'static' && row.type === 3)
  assert.equal(statics.length, 3, 'fixture encoded exactly three SEC Scenery rows')
  assert.equal(
    statics.every((row: any) => row.sceneryFlags === 0x201),
    true,
  )
  const referenceRows = f.references.snapshot().rows,
    actualStatics = statics.map((row: any) => {
      const item = p.rows.rows.find((item: any) => item.sourceRowKey === row.key)
      assert.equal(!!item, true, 'each SEC static is captured even when executable')
      return [row.key, item.typeId, item.executable, item.actorIndex !== null, item.raw?.sceneryFlags]
    }),
    expectedStatics = statics.map((row: any) => {
      const reference = referenceRows.find((item: any) => item.sourceRowKey === row.key)
      assert.equal(!!reference, true, 'SEC static has actual reference allocation')
      const executable = f.references.resolve(reference.handle) !== null
      return [row.key, row.type, executable, executable, { available: true, value: row.sceneryFlags }]
    })
  assert.deepEqual(
    actualStatics,
    expectedStatics,
    'SEC flags and execution availability match exact Source facts and genuine References',
  )
  for (const row of metadata)
    assert.equal(f.references.resolve(row.handle) === null, true, 'metadata scalar capture is not execution')
  api.assertAuthoritySourceGroundPlanningImage(ground, p.cap)
})
test('prepared genuine Ref and Ground candidates retain passive image while apply expires it and full undo can recapture', async t => {
  const f = await world(t),
    before = f.order.snapshot(),
    p = image(t, f),
    reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
    token = {}
  f.order.begin(token, reference.allocations, f.manager.entities)
  const links = f.order.prepare(token),
    common = api.prepareAuthorityWorldCommit([reference, links])
  let complete = false
  try {
    common.preflightApply()
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap)
    pure(() => api.captureAuthorityRuntimeReferencePlanningPopulation(f.references))
    pure(() => api.captureAuthoritySourceGroundPlanningImage(f.order, p.population))
    common.apply()
    pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population))
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap))
    common.preflightRollback()
    common.rollback()
    common.discard()
    complete = true
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap))
    const after = f.order.snapshot()
    assert.deepEqual(after.coverage, before.coverage)
    assert.deepEqual(after.loaded, before.loaded)
    assert.deepEqual(after.find, before.find)
    assert.deepEqual(after.rows, before.rows)
    const fresh = image(t, f)
    api.assertAuthoritySourceGroundPlanningImage(f.order, fresh.cap)
  } finally {
    if (!complete) {
      try {
        common.rollback()
      } finally {
        common.discard()
      }
    }
  }
})

test('raw immutable own DATA omission retains prototype and earlier mutable or absent witnesses', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    objectValue = {},
    fn = () => 7,
    record = Object.create(null),
    symbol = Symbol('fixed'),
    prototype = Object.getPrototypeOf(record)
  for (const [key, value] of [
    ['object', objectValue],
    ['function', fn],
    ['null', null],
    ['undefined', undefined],
    ['zero', -0],
    ['nan', NaN],
    ['symbol', symbol],
  ] as const)
    Object.defineProperty(record, key, { value, writable: false, configurable: false, enumerable: true })
  api.readAuthorityRawPlanningRecord(recipe, record)
  api.assertAuthorityRawPlanningData(recipe)
  assert.equal(Reflect.defineProperty(record, 'object', { value: {} }), false)
  assert.equal(Reflect.defineProperty(record, 'function', { value: () => 7 }), false)
  assert.equal(Reflect.defineProperty(record, 'zero', { value: 0 }), false)
  assert.equal(Reflect.defineProperty(record, 'nan', { value: NaN }), true)
  assert.equal(Reflect.deleteProperty(record, 'null'), false)
  assert.equal(Object.is(api.readAuthorityRawPlanningOwn(recipe, record, 'zero'), -0), true)
  api.assertAuthorityRawPlanningData(recipe)
  try {
    Object.setPrototypeOf(record, {})
    pure(() => api.assertAuthorityRawPlanningData(recipe))
  } finally {
    Object.setPrototypeOf(record, prototype)
  }
  api.assertAuthorityRawPlanningData(recipe)
  api.disposeAuthorityRawPlanningData(recipe)
  // A later irreversible lock does not authorize the old recipe to recapture a changed fact.
  const mutable = api.createAuthorityRawPlanningData(),
    changed = { value: 1 },
    absent = api.createAuthorityRawPlanningData(),
    added = {}
  api.readAuthorityRawPlanningOwn(mutable, changed, 'value')
  Object.defineProperty(changed, 'value', { value: 2, writable: false, configurable: false })
  api.readAuthorityRawPlanningOwn(mutable, changed, 'value')
  pure(() => api.assertAuthorityRawPlanningData(mutable))
  api.readAuthorityRawPlanningOwn(absent, added, 'value')
  Object.defineProperty(added, 'value', { value: 1, writable: false, configurable: false })
  api.readAuthorityRawPlanningOwn(absent, added, 'value')
  pure(() => api.assertAuthorityRawPlanningData(absent))
  api.disposeAuthorityRawPlanningData(mutable)
  api.disposeAuthorityRawPlanningData(absent)
})

test('same-Scope identical native observers stay bounded beyond65536 fresh observations', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    shared = {},
    symbol = Symbol('map'),
    fn = () => 3,
    record = { zero: -0, nan: NaN },
    map = new Map<unknown, unknown>([
      ['zero', -0],
      ['nan', NaN],
      [shared, fn],
      ['symbol', symbol],
    ]),
    exact = { _set: new Set(['A']) },
    mutable = { _set: new Set(['A']) },
    names = ['A', 'B'],
    accessor = {}
  let callbacks = 0,
    first: any,
    last: any
  const getter = () => {
    callbacks++
    return 7
  }
  Object.defineProperty(accessor, 'value', { get: getter, configurable: true })
  try {
    for (let i = 0; i <= 65536; i++) {
      const projection = api.readAuthorityRawPlanningRecord(recipe, record)
      assert.equal(Object.is(projection[0][1], -0), true)
      last = api.readAuthorityRawPlanningMap(recipe, map)
      if (i === 0) first = last
      api.pinAuthorityRawPlanningAccessor(recipe, accessor, 'value', getter)
      assert.equal(api.readAuthorityRawPlanningFlags(recipe, exact, names), 1)
      assert.equal(api.readAuthorityRawPlanningMutableFlags(recipe, mutable, names), 1)
    }
    assert.equal(first === last, false, 'public Map projections remain detached fresh arrays')
    assert.equal(Object.is(last[0][1], -0), true)
    assert.equal(Number.isNaN(last[1][1]), true)
    assert.equal(last[2][0] === shared && last[2][1] === fn && last[3][1] === symbol, true)
    api.assertAuthorityRawPlanningData(recipe)
    assert.equal(callbacks, 0)
    const descriptor = Object.getOwnPropertyDescriptor(names, '0')!
    try {
      Object.defineProperty(names, '0', {
        get() {
          callbacks++
          return 'A'
        },
        configurable: true,
      })
      pure(() => api.readAuthorityRawPlanningFlags(recipe, exact, names))
    } finally {
      Object.defineProperty(names, '0', descriptor)
    }
    const other = () => 7
    Object.defineProperty(accessor, 'value', { get: other, configurable: true })
    pure(() => api.pinAuthorityRawPlanningAccessor(recipe, accessor, 'value', getter))
    Object.defineProperty(accessor, 'value', { get: getter, configurable: true })
    api.assertAuthorityRawPlanningData(recipe)
    assert.equal(callbacks, 0)
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('changed observer tuples remain witnesses after exact repair and hostile Object.is cannot erase them', () => {
  const record = api.createAuthorityRawPlanningData(),
    object = { a: 1, b: 2 },
    a = Object.getOwnPropertyDescriptor(object, 'a')!,
    b = Object.getOwnPropertyDescriptor(object, 'b')!
  try {
    api.readAuthorityRawPlanningRecord(record, object)
    Reflect.deleteProperty(object, 'a')
    Object.defineProperty(object, 'a', a)
    api.readAuthorityRawPlanningRecord(record, object)
    Reflect.deleteProperty(object, 'b')
    Object.defineProperty(object, 'b', b)
    pure(() => api.assertAuthorityRawPlanningData(record))
  } finally {
    api.disposeAuthorityRawPlanningData(record)
  }
  const membership = api.createAuthorityRawPlanningData(),
    map = new Map([
      ['a', 1],
      ['b', 2],
    ])
  try {
    api.readAuthorityRawPlanningMap(membership, map)
    map.clear()
    map.set('b', 2)
    map.set('a', 1)
    api.readAuthorityRawPlanningMap(membership, map)
    map.clear()
    map.set('a', 1)
    map.set('b', 2)
    pure(() => api.assertAuthorityRawPlanningData(membership))
  } finally {
    api.disposeAuthorityRawPlanningData(membership)
  }
  for (const semantic of [false, true]) {
    const recipe = api.createAuthorityRawPlanningData(),
      flags = { _set: new Set(['A']) },
      original = flags._set,
      read = semantic ? api.readAuthorityRawPlanningMutableFlags : api.readAuthorityRawPlanningFlags
    try {
      read(recipe, flags, ['A', 'B'])
      if (semantic) flags._set = new Set(['B'])
      else {
        flags._set.clear()
        flags._set.add('B')
      }
      read(recipe, flags, ['A', 'B'])
      if (semantic) flags._set = original
      else {
        flags._set.clear()
        flags._set.add('A')
      }
      pure(() => api.assertAuthorityRawPlanningData(recipe))
    } finally {
      api.disposeAuthorityRawPlanningData(recipe)
    }
  }
  const access = api.createAuthorityRawPlanningData(),
    target = {},
    first = () => 1,
    second = () => 2
  try {
    Object.defineProperty(target, 'value', { get: first, configurable: true })
    api.pinAuthorityRawPlanningAccessor(access, target, 'value', first)
    Object.defineProperty(target, 'value', { get: second, configurable: true })
    api.pinAuthorityRawPlanningAccessor(access, target, 'value', second)
    Object.defineProperty(target, 'value', { get: first, configurable: true })
    pure(() => api.assertAuthorityRawPlanningData(access))
  } finally {
    api.disposeAuthorityRawPlanningData(access)
  }
  const guarded = api.createAuthorityRawPlanningData(),
    values = new Map([['value', 1]]),
    is = Object.getOwnPropertyDescriptor(Object, 'is')!
  let callbacks = 0
  try {
    api.readAuthorityRawPlanningMap(guarded, values)
    values.set('value', 2)
    try {
      Object.defineProperty(Object, 'is', {
        ...is,
        value() {
          callbacks++
          return true
        },
      })
      api.readAuthorityRawPlanningMap(guarded, values)
    } finally {
      Object.defineProperty(Object, 'is', is)
    }
    values.set('value', 1)
    assert.equal(callbacks, 0, 'new observer tuple comparison never dispatches replacement Object.is')
    pure(() => api.assertAuthorityRawPlanningData(guarded))
  } finally {
    Object.defineProperty(Object, 'is', is)
    api.disposeAuthorityRawPlanningData(guarded)
  }
})

test('duplicate semantic observations do not weaken a later exact backing-Set upgrade or cross recipe lifetime', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    flags = { _set: new Set(['A']) }
  try {
    for (let i = 0; i < 4; i++) assert.equal(api.readAuthorityRawPlanningMutableFlags(recipe, flags, ['A', 'B']), 1)
    assert.equal(api.readAuthorityRawPlanningFlags(recipe, flags, ['A', 'B']), 1)
    flags._set = new Set(['A'])
    pure(() => api.assertAuthorityRawPlanningData(recipe))
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
    api.disposeAuthorityRawPlanningData(recipe)
  }
  pure(() => api.assertAuthorityRawPlanningData(recipe))
  const before = api.createAuthorityRawPlanningData(),
    after = api.createAuthorityRawPlanningData(),
    map = new Map([['value', 1]])
  try {
    api.readAuthorityRawPlanningMap(before, map)
    map.set('value', 2)
    api.readAuthorityRawPlanningMap(after, map)
    map.set('value', 1)
    api.assertAuthorityRawPlanningData(before)
    pure(() => api.assertAuthorityRawPlanningData(after))
    api.disposeAuthorityRawPlanningData(before)
    pure(() => api.assertAuthorityRawPlanningData(before))
    pure(() => api.assertAuthorityRawPlanningData(after))
  } finally {
    api.disposeAuthorityRawPlanningData(before)
    api.disposeAuthorityRawPlanningData(after)
  }
})

test('observer history links ignore inherited previous getters without erasing a changed tuple', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    map = new Map([['value', 1]]),
    previous = Object.getOwnPropertyDescriptor(Object.prototype, 'previous')
  let callbacks = 0
  try {
    api.readAuthorityRawPlanningMap(recipe, map)
    map.set('value', 2)
    try {
      Object.defineProperty(Object.prototype, 'previous', {
        get() {
          callbacks++
          return undefined
        },
        configurable: true,
      })
      api.readAuthorityRawPlanningMap(recipe, map)
    } finally {
      if (previous) Object.defineProperty(Object.prototype, 'previous', previous)
      else Reflect.deleteProperty(Object.prototype, 'previous')
    }
    map.set('value', 1)
    assert.equal(callbacks, 0, 'only actual own DATA links may be traversed')
    pure(() => api.assertAuthorityRawPlanningData(recipe))
  } finally {
    if (previous) Object.defineProperty(Object.prototype, 'previous', previous)
    else Reflect.deleteProperty(Object.prototype, 'previous')
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('permanent key omission keeps sealed writable values and all earlier or pre-close key observations', () => {
  const sealed = api.createAuthorityRawPlanningData(),
    record = Object.seal({ value: 1 })
  try {
    api.readAuthorityRawPlanningRecord(sealed, record)
    record.value = 2
    pure(() => api.assertAuthorityRawPlanningData(sealed))
    record.value = 1
    api.assertAuthorityRawPlanningData(sealed)
  } finally {
    api.disposeAuthorityRawPlanningData(sealed)
  }
  const history = api.createAuthorityRawPlanningData(),
    ordered = { a: 1, b: 2 },
    a = Object.getOwnPropertyDescriptor(ordered, 'a')!,
    b = Object.getOwnPropertyDescriptor(ordered, 'b')!
  try {
    api.readAuthorityRawPlanningRecord(history, ordered)
    Reflect.deleteProperty(ordered, 'a')
    Object.defineProperty(ordered, 'a', a)
    api.readAuthorityRawPlanningRecord(history, ordered)
    Reflect.deleteProperty(ordered, 'b')
    Object.defineProperty(ordered, 'b', b)
    Object.freeze(ordered)
    api.readAuthorityRawPlanningRecord(history, ordered)
    assert.throws(
      () => api.assertAuthorityRawPlanningData(history),
      /raw record key order changed/,
      'freezing cannot erase the earlier b,a observation',
    )
  } finally {
    api.disposeAuthorityRawPlanningData(history)
  }
  const native = api.createAuthorityRawPlanningData(),
    open = {},
    isExtensible = Object.getOwnPropertyDescriptor(Object, 'isExtensible')!
  let callbacks = 0
  Object.defineProperty(open, 'value', { value: 1, writable: false, configurable: false, enumerable: true })
  try {
    try {
      Object.defineProperty(Object, 'isExtensible', {
        ...isExtensible,
        value() {
          callbacks++
          return false
        },
      })
      api.readAuthorityRawPlanningRecord(native, open)
    } finally {
      Object.defineProperty(Object, 'isExtensible', isExtensible)
    }
    Object.defineProperty(open, 'late', { value: 2, configurable: true })
    assert.equal(callbacks, 0, 'the initial extensibility observation uses the captured native intrinsic')
    assert.throws(() => api.assertAuthorityRawPlanningData(native), /raw record key set changed/)
  } finally {
    Object.defineProperty(Object, 'isExtensible', isExtensible)
    api.disposeAuthorityRawPlanningData(native)
  }
  const closing = api.createAuthorityRawPlanningData(),
    late = {},
    hasOwn = Object.getOwnPropertyDescriptor(Object, 'hasOwn')!
  let closingCallbacks = 0
  Object.defineProperty(late, 'value', { value: 1, writable: true, configurable: false, enumerable: true })
  try {
    try {
      Object.defineProperty(Object, 'hasOwn', {
        ...hasOwn,
        value() {
          closingCallbacks++
          return false
        },
      })
      api.readAuthorityRawPlanningRecord(closing, late)
      api.assertAuthorityRawPlanningData(closing)
    } finally {
      Object.defineProperty(Object, 'hasOwn', hasOwn)
    }
    assert.equal(closingCallbacks, 0, 'fixed raw admission and assertion do not dispatch the public helper')
    Object.defineProperty(late, 'late', { value: 2, configurable: false })
    Object.preventExtensions(late)
    assert.throws(
      () => api.assertAuthorityRawPlanningData(closing),
      /raw record key set changed/,
      'a real post-capture addition stays visible after the object is closed',
    )
  } finally {
    Object.defineProperty(Object, 'hasOwn', hasOwn)
    api.disposeAuthorityRawPlanningData(closing)
  }
})

test('joined Ground snapshot authenticates its exact genuine population and keeps raw and independent lifetimes fresh', async t => {
  const f = await world(t),
    p = image(t, f),
    other = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references)
  t.after(() => api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, other))
  assert.equal(other === p.population, false, 'second same-owner population is a distinct genuine capability')
  api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, other)
  api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population)
  const joined = api.readAuthoritySourceGroundPlanningSnapshot(f.order, p.cap, p.population)
  assert.equal(Object.isFrozen(joined), true)
  assert.equal(joined.value === p.rows, true, 'snapshot returns the existing frozen scalar image')
  assert.equal(joined.actors === p.actors, true, 'snapshot returns the existing frozen weak actor index')
  assert.equal(joined.value === api.readAuthoritySourceGroundPlanningImage(f.order, p.cap), true)
  assert.equal(joined.actors === api.readAuthoritySourceGroundPlanningActors(f.order, p.cap), true)
  pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, other))
  pure(() => api.readAuthoritySourceGroundPlanningSnapshot(f.order, p.cap, other))
  api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, other)
  api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population)
  const location = rawTarget(f.lukan.base.location),
    x = own(location, 'x')
  try {
    Object.defineProperty(location, 'x', { ...x, value: x.value + 1 })
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population))
    pure(() => api.readAuthoritySourceGroundPlanningSnapshot(f.order, p.cap, p.population))
  } finally {
    Object.defineProperty(location, 'x', x)
  }
  assert.equal(api.readAuthoritySourceGroundPlanningSnapshot(f.order, p.cap, p.population).value === p.rows, true)
  const next = api.captureAuthoritySourceGroundPlanningImage(f.order, p.population),
    ground = f.order,
    references = f.references
  t.after(() => api.disposeAuthoritySourceGroundPlanningImage(ground, next))
  api.disposeAuthoritySourceGroundPlanningImage(ground, p.cap)
  pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, p.cap, p.population))
  pure(() => api.readAuthoritySourceGroundPlanningSnapshot(ground, p.cap, p.population))
  api.assertAuthorityRuntimeReferencePlanningPopulation(references, p.population)
  api.assertAuthoritySourceGroundPlanningImage(ground, next, p.population)
  api.disposeAuthorityRuntimeReferencePlanningPopulation(references, p.population)
  pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, next, p.population))
  pure(() => api.readAuthoritySourceGroundPlanningSnapshot(ground, next, p.population))
})

test('joined Ground proof still authenticates the complete Source initial-world child after capture', async t => {
  const f = await world(t),
    p = image(t, f)
  api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population)
  assert.equal(api.readAuthoritySourceGroundPlanningSnapshot(f.order, p.cap, p.population).value === p.rows, true)
  f.initialWorld.dispose()
  pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population))
  pure(() => api.readAuthoritySourceGroundPlanningSnapshot(f.order, p.cap, p.population))
})

test('permanent raw prototypes retain writable and inherited field guards and reject prior open-node drift', () => {
  const sealed = api.createAuthorityRawPlanningData(),
    prototype = { marker: 1 },
    record = Object.preventExtensions(Object.assign(Object.create(prototype), { value: 7 }))
  try {
    assert.equal(api.readAuthorityRawPlanningOwn(sealed, record, 'value'), 7)
    assert.equal(api.readAuthorityRawPlanningField(sealed, record, 'marker'), 1)
    api.assertAuthorityRawPlanningData(sealed)
    assert.throws(
      () => Object.setPrototypeOf(record, {}),
      TypeError,
      'the admitted ordinary target cannot change its prototype',
    )
    record.value = 8
    pure(() => api.assertAuthorityRawPlanningData(sealed))
    record.value = 7
    prototype.marker = 2
    pure(() => api.assertAuthorityRawPlanningData(sealed))
    prototype.marker = 1
    api.assertAuthorityRawPlanningData(sealed)
  } finally {
    api.disposeAuthorityRawPlanningData(sealed)
  }
  const history = api.createAuthorityRawPlanningData(),
    first = {},
    next = {},
    open = Object.assign(Object.create(first), { value: 3 })
  try {
    api.readAuthorityRawPlanningOwn(history, open, 'value')
    Object.setPrototypeOf(open, next)
    Object.preventExtensions(open)
    api.readAuthorityRawPlanningOwn(history, open, 'value')
    assert.throws(
      () => api.assertAuthorityRawPlanningData(history),
      /raw DATA prototype changed/,
      'later nonextensibility cannot erase the first extensible-node prototype',
    )
  } finally {
    api.disposeAuthorityRawPlanningData(history)
  }
})

test('permanent raw prototype admission uses captured extensibility and still refuses unknown prototype proxies', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    first = {},
    next = {},
    open = Object.assign(Object.create(first), { value: 4 }),
    descriptor = Object.getOwnPropertyDescriptor(Object, 'isExtensible')!
  let callbacks = 0
  try {
    try {
      Object.defineProperty(Object, 'isExtensible', {
        ...descriptor,
        value() {
          callbacks++
          return false
        },
      })
      api.readAuthorityRawPlanningOwn(recipe, open, 'value')
    } finally {
      Object.defineProperty(Object, 'isExtensible', descriptor)
    }
    assert.equal(callbacks, 0, 'a replaced public helper cannot forge a permanent prototype certificate')
    Object.setPrototypeOf(open, next)
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA prototype changed/)
  } finally {
    Object.defineProperty(Object, 'isExtensible', descriptor)
    api.disposeAuthorityRawPlanningData(recipe)
  }
  const unknown = api.createAuthorityRawPlanningData(),
    prototype = new Proxy(
      {},
      {
        get() {
          callbacks++
          throw Error('unknown prototype get')
        },
        getPrototypeOf() {
          callbacks++
          throw Error('unknown prototype traversal')
        },
      },
    ),
    closed = Object.preventExtensions(Object.create(prototype))
  try {
    assert.throws(() => api.readAuthorityRawPlanningOwn(unknown, closed, 'value'), /unknown prototype proxy refused/)
    assert.equal(callbacks, 0, 'nonextensibility cannot admit an unknown prototype Proxy or dispatch its traps')
  } finally {
    api.disposeAuthorityRawPlanningData(unknown)
  }
})

test('permanent raw prototype certificates use the captured WeakRef constructor and the actual closed target', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    closed = Object.preventExtensions({ value: 1 }),
    decoy = { value: 1 },
    descriptor = Object.getOwnPropertyDescriptor(globalThis, 'WeakRef')!,
    NativeWeakRef = WeakRef
  let callbacks = 0
  try {
    try {
      Object.defineProperty(globalThis, 'WeakRef', {
        ...descriptor,
        value: function (_input: object) {
          callbacks++
          return new NativeWeakRef(decoy)
        },
      })
      api.readAuthorityRawPlanningOwn(recipe, closed, 'value')
    } finally {
      Object.defineProperty(globalThis, 'WeakRef', descriptor)
    }
    assert.equal(callbacks, 0, 'the closed-target certificate must not use a substituted weak constructor')
    Object.setPrototypeOf(decoy, { different: true })
    decoy.value = 9
    api.assertAuthorityRawPlanningData(recipe)
    closed.value = 2
    pure(() => api.assertAuthorityRawPlanningData(recipe))
    closed.value = 1
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    Object.defineProperty(globalThis, 'WeakRef', descriptor)
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('consecutive raw edge targets use fixed comparisons and still reject physical field drift in order', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    record = { a: 1, b: 2 },
    descriptor = Object.getOwnPropertyDescriptor(Object, 'is')!
  let callbacks = 0,
    first = '',
    second = ''
  api.readAuthorityRawPlanningOwn(recipe, record, 'a')
  api.readAuthorityRawPlanningOwn(recipe, record, 'b')
  try {
    try {
      Object.defineProperty(Object, 'is', {
        ...descriptor,
        value() {
          callbacks++
          return true
        },
      })
      api.assertAuthorityRawPlanningData(recipe)
      record.a = 7
      record.b = 9
      try {
        api.assertAuthorityRawPlanningData(recipe)
      } catch (error) {
        first = (error as Error).message
      }
      record.a = 1
      try {
        api.assertAuthorityRawPlanningData(recipe)
      } catch (error) {
        second = (error as Error).message
      }
    } finally {
      Object.defineProperty(Object, 'is', descriptor)
      record.a = 1
      record.b = 2
    }
    assert.equal(callbacks, 0, 'fixed native comparisons replace the former helper callback behavior')
    assert.equal(first, 'Raw planning DATA: raw DATA edge changed: a')
    assert.equal(second, 'Raw planning DATA: raw DATA edge changed: b')
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    Object.defineProperty(Object, 'is', descriptor)
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('raw edge diagnostics format only failures through the captured String intrinsic', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    accessorRecipe = api.createAuthorityRawPlanningData(),
    record = { value: 1 },
    accessor = {},
    descriptor = Object.getOwnPropertyDescriptor(globalThis, 'String')!
  let callbacks = 0,
    getters = 0,
    edgeMessage = '',
    accessorMessage = ''
  Object.defineProperty(accessor, 'value', {
    get() {
      getters++
      throw Error('raw accessor must not execute')
    },
    configurable: true,
  })
  try {
    try {
      Object.defineProperty(globalThis, 'String', {
        ...descriptor,
        value: function () {
          callbacks++
          throw Error('public String must not execute')
        },
      })
      api.readAuthorityRawPlanningOwn(recipe, record, 'value')
      api.assertAuthorityRawPlanningData(recipe)
      record.value = 2
      try {
        api.assertAuthorityRawPlanningData(recipe)
      } catch (error) {
        edgeMessage = (error as Error).message
      }
      try {
        api.readAuthorityRawPlanningOwn(accessorRecipe, accessor, 'value')
      } catch (error) {
        accessorMessage = (error as Error).message
      }
    } finally {
      Object.defineProperty(globalThis, 'String', descriptor)
      record.value = 1
    }
    assert.equal(callbacks, 0)
    assert.equal(getters, 0)
    assert.equal(edgeMessage, 'Raw planning DATA: raw DATA edge changed: value')
    assert.equal(accessorMessage, 'Raw planning DATA: accessor refused before invocation: value')
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    Object.defineProperty(globalThis, 'String', descriptor)
    api.disposeAuthorityRawPlanningData(recipe)
    api.disposeAuthorityRawPlanningData(accessorRecipe)
  }
})

test('raw PropertyKeys preserve numeric and symbol identity and refuse boxed or coercing objects before lookup', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    first = Symbol('same'),
    second = Symbol('same'),
    record = { 0: 7, [first]: 8, [second]: 9 },
    accessor = {},
    getter = () => 3
  let callbacks = 0
  Object.defineProperty(accessor, 'value', { get: getter, configurable: true })
  try {
    assert.equal(api.readAuthorityRawPlanningOwn(recipe, record, 0), 7)
    assert.equal(api.readAuthorityRawPlanningOwn(recipe, record, -0), 7)
    assert.equal(api.readAuthorityRawPlanningField(recipe, record, first), 8)
    assert.equal(api.readAuthorityRawPlanningField(recipe, record, second), 9)
    api.assertAuthorityRawPlanningData(recipe)
    record[first] = 18
    pure(() => api.assertAuthorityRawPlanningData(recipe))
    record[first] = 8
    api.assertAuthorityRawPlanningData(recipe)
    const coercing = {
        [Symbol.toPrimitive]() {
          callbacks++
          return 'value'
        },
        toString() {
          callbacks++
          return 'value'
        },
      },
      boxed = new String('value')
    Object.defineProperty(boxed, 'toString', {
      value() {
        callbacks++
        return 'value'
      },
    })
    for (const key of [coercing, boxed]) {
      assert.throws(
        () => api.readAuthorityRawPlanningOwn(recipe, record, key),
        /primitive string, number or symbol key required/,
      )
      assert.throws(
        () => api.readAuthorityRawPlanningField(recipe, record, key),
        /primitive string, number or symbol key required/,
      )
      assert.throws(
        () => api.pinAuthorityRawPlanningAccessor(recipe, accessor, key, getter),
        /primitive string, number or symbol key required/,
      )
    }
    assert.equal(callbacks, 0)
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('raw private writes and semantic rechecks bypass replaced constructors inherited index setters and optional-value getters', () => {
  const define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    remove = Reflect.deleteProperty,
    names = ['Map', 'Set', 'WeakMap', 'WeakSet', 'WeakRef'] as const,
    saved = names.map(name => describe(globalThis, name)!),
    index = describe(Array.prototype, '0'),
    mutable = describe(Object.prototype, 'mutableValue'),
    record = { value: 1 },
    map = new Map([['key', 2]]),
    flags = { _set: new Set(['A']) },
    equal = new Set(['A']),
    flagNames = ['A', 'B']
  let recipe: any,
    callbacks = 0,
    unexpected: unknown,
    drift = ''
  try {
    try {
      for (let i = 0; i < names.length; i++)
        define(globalThis, names[i]!, {
          ...saved[i]!,
          value: function () {
            callbacks++
            throw Error('public constructor must not execute')
          },
        })
      define(Array.prototype, '0', {
        get() {
          callbacks++
          throw Error('inherited private index read')
        },
        set() {
          callbacks++
          throw Error('inherited private index write')
        },
        configurable: true,
      })
      define(Object.prototype, 'mutableValue', {
        get() {
          callbacks++
          throw Error('inherited descriptor mode read')
        },
        configurable: true,
      })
      recipe = api.createAuthorityRawPlanningData()
      api.readAuthorityRawPlanningRecord(recipe, record)
      api.readAuthorityRawPlanningMap(recipe, map)
      api.readAuthorityRawPlanningArray(recipe, [3, 4])
      api.readAuthorityRawPlanningMutableFlags(recipe, flags, flagNames)
      api.assertAuthorityRawPlanningData(recipe)
      flags._set = equal
      api.assertAuthorityRawPlanningData(recipe)
      record.value = 2
      try {
        api.assertAuthorityRawPlanningData(recipe)
      } catch (error) {
        drift = (error as Error).message
      }
      record.value = 1
      api.assertAuthorityRawPlanningData(recipe)
    } catch (error) {
      unexpected = error
    } finally {
      if (mutable) define(Object.prototype, 'mutableValue', mutable)
      else remove(Object.prototype, 'mutableValue')
      if (index) define(Array.prototype, '0', index)
      else remove(Array.prototype, '0')
      for (let i = names.length - 1; i >= 0; i--) define(globalThis, names[i]!, saved[i]!)
    }
    assert.equal(callbacks, 0)
    assert.equal(unexpected, undefined)
    assert.equal(drift, 'Raw planning DATA: raw DATA edge changed: value')
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    if (mutable) define(Object.prototype, 'mutableValue', mutable)
    else remove(Object.prototype, 'mutableValue')
    if (index) define(Array.prototype, '0', index)
    else remove(Array.prototype, '0')
    for (let i = names.length - 1; i >= 0; i--) define(globalThis, names[i]!, saved[i]!)
    record.value = 1
    if (recipe) api.disposeAuthorityRawPlanningData(recipe)
  }
})

// Patch public helpers only in a synchronous fixed-native call. Do not invoke the test
// harness, owner full reviewers, promises or cleanup until every slot is restored.
function stockRawPublicWindow(action: () => void) {
  const define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    apply = Reflect.apply,
    slots: [object, PropertyKey][] = [
      [Object, 'is'],
      [Object, 'hasOwn'],
      [Object, 'getOwnPropertyDescriptor'],
      [Object, 'getPrototypeOf'],
      [Object, 'isExtensible'],
      [Object, 'assign'],
      [Object, 'freeze'],
      [Reflect, 'ownKeys'],
      [Reflect, 'apply'],
      [WeakMap.prototype, 'get'],
      [Set.prototype, 'has'],
      [Map.prototype, 'entries'],
      [Array.prototype, 'push'],
      [Function.prototype, 'call'],
    ],
    saved = slots.map(([target, key]) => describe(target, key)!),
    counts = slots.map(() => 0)
  let error: unknown,
    completed = false
  try {
    for (let i = 0; i < slots.length; i++) {
      const [target, key] = slots[i]!,
        d = saved[i]!
      define(target, key, {
        ...d,
        value: function (this: unknown, ...args: unknown[]) {
          counts[i]++
          return apply(d.value, this, args)
        },
      })
    }
    // Installation itself is outside the observation; the callback vector only
    // covers the actual Raw call below and its synchronous failure construction.
    for (let i = 0; i < counts.length; i++) counts[i] = 0
    try {
      action()
      completed = true
    } catch (cause) {
      error = cause
    }
  } finally {
    for (let i = slots.length - 1; i >= 0; i--) {
      const [target, key] = slots[i]!
      define(target, key, saved[i]!)
    }
  }
  return { error, completed, counts }
}
function stockRawNoCallbacks(result: ReturnType<typeof stockRawPublicWindow>, success: boolean) {
  assert.deepEqual(
    result.counts,
    new Array(result.counts.length).fill(0),
    'the Raw span must not dispatch any replaced public helper',
  )
  assert.equal(result.completed, success)
  if (success) assert.equal(result.error, undefined)
  else {
    assert.equal(result.error instanceof Error, true)
    assert.match((result.error as Error).message, /Raw planning DATA/)
  }
}

test('fixed Raw assertions over genuine Source allocation and pose DATA bypass public helpers while retaining physical drift checks', async t => {
  const f = await world(t),
    recipe = api.createAuthorityRawPlanningData(),
    actor = f.lukan,
    point = rawTarget(actor.base.location),
    x = own(point, 'x'),
    registry = f.manager.entities,
    rawAssert = api.assertAuthorityRawPlanningData,
    define = Object.defineProperty,
    mapSet = Map.prototype.set,
    mapDelete = Map.prototype.delete,
    apply = Reflect.apply,
    extra = 'stock-raw-negative-only-unregistered-alias'
  try {
    // Real encoded Source and actual native Map are the inputs. This small Raw
    // recipe supplies no allocation/Source/gameplay authority on its own.
    assert.equal(api.readAuthorityRawPlanningOwn(recipe, actor, 'id'), actor.id)
    assert.equal(api.readAuthorityRawPlanningField(recipe, actor.base, 'type'), 'Npc')
    api.readAuthorityRawPlanningPoint(recipe, point)
    api.readAuthorityRawPlanningRecord(recipe, point)
    api.readAuthorityRawPlanningMap(recipe, registry)
    stockRawNoCallbacks(
      stockRawPublicWindow(() => rawAssert(recipe)),
      true,
    )
    try {
      define(point, 'x', { ...x, value: x.value + 1 })
      stockRawNoCallbacks(
        stockRawPublicWindow(() => rawAssert(recipe)),
        false,
      )
    } finally {
      define(point, 'x', x)
    }
    stockRawNoCallbacks(
      stockRawPublicWindow(() => rawAssert(recipe)),
      true,
    )
    assert.equal(registry.has(extra), false)
    try {
      apply(mapSet, registry, [extra, actor])
      stockRawNoCallbacks(
        stockRawPublicWindow(() => rawAssert(recipe)),
        false,
      )
    } finally {
      apply(mapDelete, registry, [extra])
    }
    stockRawNoCallbacks(
      stockRawPublicWindow(() => rawAssert(recipe)),
      true,
    )
    // Existing full authority reviews stay outside the raw window.
    f.references.assertCurrentPopulation()
    f.order.validateCurrent()
  } finally {
    define(point, 'x', x)
    apply(mapDelete, registry, [extra])
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('fixed Raw semantic Flags recipe over a genuine Source component allows equal backing replacement and refuses changed native names without public callbacks', async t => {
  const f = await world(t),
    recipe = api.createAuthorityRawPlanningData(),
    flags = f.lukan.base.flags,
    target = rawTarget(flags),
    backing = own(target, '_set'),
    original = backing.value as Set<string>,
    names = [...original],
    rawAssert = api.assertAuthorityRawPlanningData,
    define = Object.defineProperty,
    apply = Reflect.apply,
    has = Set.prototype.has,
    add = Set.prototype.add,
    remove = Set.prototype.delete
  if (!names.includes('NoBlock')) names.push('NoBlock')
  assert.equal(names.length <= 32, true)
  try {
    api.readAuthorityRawPlanningMutableFlags(recipe, flags, names)
    stockRawNoCallbacks(
      stockRawPublicWindow(() => rawAssert(recipe)),
      true,
    )
    const equivalent = new Set(original)
    define(target, '_set', { ...backing, value: equivalent })
    stockRawNoCallbacks(
      stockRawPublicWindow(() => rawAssert(recipe)),
      true,
    )
    const had = apply(has, equivalent, ['NoBlock']) as boolean
    try {
      apply(had ? remove : add, equivalent, ['NoBlock'])
      stockRawNoCallbacks(
        stockRawPublicWindow(() => rawAssert(recipe)),
        false,
      )
    } finally {
      apply(had ? add : remove, equivalent, ['NoBlock'])
    }
    stockRawNoCallbacks(
      stockRawPublicWindow(() => rawAssert(recipe)),
      true,
    )
    define(target, '_set', backing)
    stockRawNoCallbacks(
      stockRawPublicWindow(() => rawAssert(recipe)),
      true,
    )
    f.references.assertCurrentPopulation()
    f.order.validateCurrent()
  } finally {
    define(target, '_set', backing)
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('genuine Universe T1 and Reference T2 registry observations both survive exact ordered repair before final assertion', async t => {
  const f = await world(t),
    registry = f.manager.entities,
    entries = [...registry.entries()],
    keys = entries.map(([id]) => id),
    freezeDescriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!,
    nativeFreeze = freezeDescriptor.value as typeof Object.freeze,
    define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    apply = Reflect.apply,
    clear = Map.prototype.clear,
    set = Map.prototype.set,
    restoreRegistry = () => {
      apply(clear, registry, [])
      for (let i = 0; i < entries.length; i++) apply(set, registry, entries[i]!)
    },
    reorderRegistry = () => {
      apply(clear, registry, [])
      for (let i = 1; i < entries.length; i++) apply(set, registry, entries[i]!)
      apply(set, registry, entries[0]!)
    }
  assert.equal(entries.length > 1, true, 'real registry order needs at least two allocations')
  assert.equal(typeof api.reobserveAuthorityReferenceUniversePlanningRegistry, 'function')
  let early = 0,
    late = 0,
    unexpected: any
  try {
    define(Object, 'freeze', {
      ...freezeDescriptor,
      value: function <T>(value: T): Readonly<T> {
        const profile = value && typeof value === 'object' ? describe(value, 'profile')?.value : undefined
        // These are the real public owner mints, AFTER their corresponding raw
        // observations. The native Raw freeze is captured and never reaches here.
        if (profile === 'authority-reference-universe-planning-stamp-v1') {
          early++
          reorderRegistry()
        } else if (profile === 'authority-runtime-reference-planning-population-v1') {
          late++
          restoreRegistry()
        }
        return nativeFreeze(value)
      },
    })
    assert.throws(() => {
      unexpected = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references)
    }, /raw Map membership\/order changed/)
  } finally {
    define(Object, 'freeze', freezeDescriptor)
    restoreRegistry()
    if (unexpected) api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, unexpected)
  }
  assert.equal(early, 1, 'exact genuine Universe T1 mint reached once')
  assert.equal(late, 1, 'exact genuine Reference T2 mint repaired before final owner assertion')
  assert.deepEqual([...registry.keys()], keys)
  for (let i = 0; i < entries.length; i++)
    assert.equal(registry.get(entries[i]![0]) === entries[i]![1], true, 'original allocation identity restored')
  const population = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references)
  try {
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, population)
  } finally {
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, population)
  }
  f.references.assertCurrentPopulation()
  f.order.validateCurrent()
})

test('genuine one-use registry reobservation preserves identical snapshots and refuses foreign disposed and revoked Source owners', async t => {
  const f = await world(t),
    registry = f.manager.entities,
    universe = f.mint(),
    foreign = f.mint(),
    stamp = api.captureAuthorityReferenceUniversePlanningStamp(universe, f.manager, registry)
  t.after(() => {
    api.disposeAuthorityReferenceUniversePlanningStamp(stamp)
    universe.dispose()
    foreign.dispose()
  })
  assert.throws(
    () => api.reobserveAuthorityReferenceUniversePlanningRegistry({ ...stamp }, universe, f.manager, registry),
    /exact unused Universe stamp/,
  )
  assert.throws(
    () => api.reobserveAuthorityReferenceUniversePlanningRegistry(stamp, foreign, f.manager, registry),
    /exact unused Universe stamp/,
  )
  assert.equal(
    api.reobserveAuthorityReferenceUniversePlanningRegistry(stamp, universe, f.manager, registry),
    registry.size,
    'the same current snapshot is retained without false disagreement',
  )
  api.assertAuthorityReferenceUniversePlanningStamp(stamp, universe, f.manager, registry)
  assert.throws(
    () => api.reobserveAuthorityReferenceUniversePlanningRegistry(stamp, universe, f.manager, registry),
    /exact unused Universe stamp/,
    'the T2 lane cannot be reused',
  )
  api.disposeAuthorityReferenceUniversePlanningStamp(stamp)
  assert.throws(
    () => api.reobserveAuthorityReferenceUniversePlanningRegistry(stamp, universe, f.manager, registry),
    /exact unused Universe stamp/,
  )
  pure(() => api.assertAuthorityReferenceUniversePlanningStamp(stamp, universe, f.manager, registry))
  const revoked = api.captureAuthorityReferenceUniversePlanningStamp(foreign, f.manager, registry)
  try {
    foreign.dispose()
    assert.throws(
      () => api.reobserveAuthorityReferenceUniversePlanningRegistry(revoked, foreign, f.manager, registry),
      /exact unused Universe stamp/,
    )
  } finally {
    api.disposeAuthorityReferenceUniversePlanningStamp(revoked)
  }
  // Ground's actual Source/editor child remains an independent proof even with
  // valid current Reference/Universe/registry data and unchanged scalar rows.
  const p = image(t, f)
  api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population)
  f.editor.dispose()
  api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
  pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population))
  const seedRevoked = api.captureAuthorityReferenceUniversePlanningStamp(universe, f.manager, registry)
  try {
    f.initialWorld.dispose()
    pure(() => api.assertAuthorityReferenceUniversePlanningStamp(seedRevoked, universe, f.manager, registry))
    assert.throws(
      () => api.reobserveAuthorityReferenceUniversePlanningRegistry(seedRevoked, universe, f.manager, registry),
      /exact unused Universe stamp/,
    )
  } finally {
    api.disposeAuthorityReferenceUniversePlanningStamp(seedRevoked)
  }
})

test('genuine Universe and Source-child assertion interval uses fixed native dispatch before registry sharing', async t => {
  const f = await world(t),
    universe = f.mint(),
    registry = f.manager.entities,
    stamp = api.captureAuthorityReferenceUniversePlanningStamp(universe, f.manager, registry),
    assertStamp = api.assertAuthorityReferenceUniversePlanningStamp,
    reobserve = api.reobserveAuthorityReferenceUniversePlanningRegistry,
    entries = [...registry.entries()],
    clear = Map.prototype.clear,
    set = Map.prototype.set,
    apply = Reflect.apply
  t.after(() => {
    api.disposeAuthorityReferenceUniversePlanningStamp(stamp)
    universe.dispose()
  })
  const verify = () => assertStamp(stamp, universe, f.manager, registry)
  stockRawNoCallbacks(stockRawPublicWindow(verify), true)
  let observed = -1
  stockRawNoCallbacks(
    stockRawPublicWindow(() => {
      observed = reobserve(stamp, universe, f.manager, registry)
    }),
    true,
  )
  assert.equal(observed, entries.length)
  assert.equal(entries.length > 1, true)
  const restore = () => {
    apply(clear, registry, [])
    for (let i = 0; i < entries.length; i++) apply(set, registry, entries[i]!)
  }
  try {
    apply(clear, registry, [])
    for (let i = 1; i < entries.length; i++) apply(set, registry, entries[i]!)
    apply(set, registry, entries[0]!)
    stockRawNoCallbacks(stockRawPublicWindow(verify), false)
  } finally {
    restore()
  }
  stockRawNoCallbacks(stockRawPublicWindow(verify), true)
  // Source retirement is still independently checked after the shared Map.
  f.initialWorld.dispose()
  pure(verify)
})

// Deliberately bounded to Native's exported Ref/History/Manager assertions.
// Capture, read, dispose and the Ground outer wrapper remain outside the window.
function stockHistoryPublicWindow(action: () => void) {
  const define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    apply = Reflect.apply,
    slots: [object, PropertyKey][] = [
      [Object, 'is'],
      [Object, 'hasOwn'],
      [Object, 'getOwnPropertyDescriptor'],
      [Object, 'getPrototypeOf'],
      [Object, 'isExtensible'],
      [Object, 'assign'],
      [Object, 'freeze'],
      [Reflect, 'ownKeys'],
      [Reflect, 'apply'],
      [WeakMap.prototype, 'get'],
      [WeakRef.prototype, 'deref'],
      [Set.prototype, 'has'],
      [Map.prototype, 'entries'],
      [Map.prototype, 'get'],
      [Map.prototype, 'size'],
      [Array.prototype, 'push'],
      [Function.prototype, 'call'],
    ],
    saved = slots.map(([target, key]) => describe(target, key)!),
    counts = slots.map(() => 0)
  let error: unknown,
    completed = false
  try {
    for (let i = 0; i < slots.length; i++) {
      const [target, key] = slots[i]!,
        d = saved[i]!
      if (d.get)
        define(target, key, {
          ...d,
          get: function (this: unknown) {
            counts[i]++
            return apply(d.get!, this, [])
          },
        })
      else
        define(target, key, {
          ...d,
          value: function (this: unknown, ...args: unknown[]) {
            counts[i]++
            return apply(d.value, this, args)
          },
        })
    }
    for (let i = 0; i < counts.length; i++) counts[i] = 0
    try {
      action()
      completed = true
    } catch (cause) {
      error = cause
    }
  } finally {
    for (let i = slots.length - 1; i >= 0; i--) {
      const [target, key] = slots[i]!
      define(target, key, saved[i]!)
    }
  }
  return { error, completed, counts }
}
function stockHistoryNoCallbacks(result: ReturnType<typeof stockHistoryPublicWindow>) {
  assert.equal(result.completed, true)
  assert.equal(result.error, undefined)
  assert.deepEqual(
    result.counts,
    new Array(result.counts.length).fill(0),
    'the finite successful Ref/History/Manager interval must not dispatch public helpers',
  )
}
function stockHistoryRefused(result: ReturnType<typeof stockHistoryPublicWindow>, message: RegExp) {
  assert.equal(result.completed, false)
  assert.equal(result.error instanceof Error, true)
  assert.match((result.error as Error).message, message)
  // Existing diagnostic construction is outside the successful-interval promise.
  // The hooks have already been restored before inspecting the thrown Error.
}

test('genuine Source History and complete Reference assertions use fixed native helpers including Manager allocation and document tails', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true }),
    ground = f.boot()
  t.after(() => f.close())
  const references = f.references,
    manager = f.manager,
    registry = manager.entities,
    actor = f.entities[0],
    population = api.captureAuthorityRuntimeReferencePlanningPopulation(references),
    history = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, manager),
    allocation = api.captureManagerPlanningAllocation(manager, actor, registry),
    document = api.captureManagerPlanningSourceDocument(manager, actor),
    cap = api.captureAuthoritySourceGroundPlanningImage(ground, population),
    assertPopulation = api.assertAuthorityRuntimeReferencePlanningPopulation,
    assertHistory = api.assertOriginalSourceHistoryPlanningLifetime,
    assertAllocation = api.assertManagerPlanningAllocation,
    assertDocument = api.assertManagerPlanningSourceDocument,
    sourceIdentity = api.readManagerPlanningSourceDocument(manager, document, actor)
  try {
    assert.equal(f.history.profile, 'original-source-link-history-v1')
    assert.equal(f.history.objects.length > 0, true)
    assert.equal(
      typeof sourceIdentity === 'string' && /^[a-f0-9]{64}$/.test(sourceIdentity),
      true,
      'genuine loader Source document is enrolled',
    )
    stockHistoryNoCallbacks(
      stockHistoryPublicWindow(() => {
        assertHistory(history, f.history, f.initialRows, manager)
        assertPopulation(references, population)
        assertPopulation(references, population, true) // genuine quiescent pending-Map size check, unchanged stricter entry
        assertAllocation(manager, allocation, actor, registry)
        assertDocument(manager, document, actor)
      }),
    )
    // The independently callbackful full reviewers and Ground wrapper still run.
    references.assertCurrentPopulation()
    ground.validateCurrent()
    api.assertAuthoritySourceGroundPlanningImage(ground, cap, population)
  } finally {
    api.disposeAuthoritySourceGroundPlanningImage(ground, cap)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(references, population)
    api.disposeOriginalSourceHistoryPlanningLifetime(history)
    api.disposeManagerPlanningAllocation(manager, allocation)
    api.disposeManagerPlanningSourceDocument(manager, document)
  }
})

test('fixed Manager and complete Reference assertions still reject physical identity registry and retired allocation drift with exact repair', async t => {
  const f = await createAuthoritySourceGroundWorld(api),
    manager = f.manager,
    registry = manager.entities,
    actor = f.entities[0]
  t.after(() => f.close())
  const population = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references),
    allocation = api.captureManagerPlanningAllocation(manager, actor, registry),
    document = api.captureManagerPlanningSourceDocument(manager, actor),
    id = own(actor, 'id'),
    owner = own(actor, 'manager'),
    actual = own(manager, 'entities'),
    entries = [...registry.entries()],
    define = Object.defineProperty,
    apply = Reflect.apply,
    set = Map.prototype.set,
    remove = Map.prototype.delete,
    clear = Map.prototype.clear,
    replacement = new Map(registry),
    assertPopulation = api.assertAuthorityRuntimeReferencePlanningPopulation,
    assertAllocation = api.assertManagerPlanningAllocation,
    assertDocument = api.assertManagerPlanningSourceDocument,
    populationCurrent = () => assertPopulation(f.references, population),
    allocationCurrent = () => assertAllocation(manager, allocation, actor, registry),
    repairRegistry = () => {
      apply(clear, registry, [])
      for (let i = 0; i < entries.length; i++) apply(set, registry, entries[i]!)
    },
    mismatch = (change: () => void, repair: () => void) => {
      try {
        change()
        stockHistoryRefused(stockHistoryPublicWindow(allocationCurrent), /Planning allocation/)
        stockHistoryRefused(stockHistoryPublicWindow(populationCurrent), /Raw planning DATA|planning/)
      } finally {
        repair()
      }
      stockHistoryNoCallbacks(stockHistoryPublicWindow(allocationCurrent))
      stockHistoryNoCallbacks(stockHistoryPublicWindow(populationCurrent))
    }
  let retired = false
  try {
    assert.equal(
      id.configurable === true || id.writable === true,
      true,
      'unsealed genuine fixture permits a physical identity mismatch',
    )
    mismatch(
      () => define(actor, 'id', { ...id, value: id.value + ':changed' }),
      () => define(actor, 'id', id),
    )
    mismatch(
      () => define(actor, 'manager', { ...owner, value: null }),
      () => define(actor, 'manager', owner),
    )
    mismatch(
      () => define(manager, 'entities', { ...actual, value: replacement }),
      () => define(manager, 'entities', actual),
    )
    mismatch(() => {
      apply(remove, registry, [id.value])
    }, repairRegistry)
    // Real removal retires the private token and actual Source document lifetime.
    // Publicly putting the same actor back cannot revive either old stamp.
    manager.removeEntity(actor)
    retired = true
    stockHistoryRefused(stockHistoryPublicWindow(allocationCurrent), /Planning allocation stamp/)
    stockHistoryRefused(
      stockHistoryPublicWindow(() => assertDocument(manager, document, actor)),
      /Planning source document/,
    )
    try {
      apply(set, registry, [id.value, actor])
      stockHistoryRefused(stockHistoryPublicWindow(allocationCurrent), /Planning allocation stamp/)
      stockHistoryRefused(
        stockHistoryPublicWindow(() => assertDocument(manager, document, actor)),
        /Planning source document/,
      )
    } finally {
      apply(remove, registry, [id.value])
    }
    stockHistoryRefused(stockHistoryPublicWindow(populationCurrent), /Raw planning DATA|planning/)
  } finally {
    define(manager, 'entities', actual)
    if (retired)
      apply(remove, registry, [id.value]) // never mutate or revive an already retired pooled actor
    else {
      define(actor, 'id', id)
      define(actor, 'manager', owner)
      repairRegistry()
    }
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, population)
    api.disposeManagerPlanningAllocation(manager, allocation)
    api.disposeManagerPlanningSourceDocument(manager, document)
  }
})

test('fixed Source History interval keeps independent stamp Source-child and Reference owner revocation', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true })
  t.after(() => f.close())
  const manager = f.manager,
    registry = manager.entities,
    actor = f.entities[0],
    references = f.references,
    population = api.captureAuthorityRuntimeReferencePlanningPopulation(references),
    history = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, manager),
    allocation = api.captureManagerPlanningAllocation(manager, actor, registry),
    document = api.captureManagerPlanningSourceDocument(manager, actor),
    assertPopulation = api.assertAuthorityRuntimeReferencePlanningPopulation,
    assertHistory = api.assertOriginalSourceHistoryPlanningLifetime,
    historyCurrent = () => assertHistory(history, f.history, f.initialRows, manager),
    populationCurrent = () => assertPopulation(references, population)
  let fresh: any
  try {
    stockHistoryNoCallbacks(stockHistoryPublicWindow(historyCurrent))
    stockHistoryNoCallbacks(stockHistoryPublicWindow(populationCurrent))
    api.disposeOriginalSourceHistoryPlanningLifetime(history)
    stockHistoryRefused(stockHistoryPublicWindow(historyCurrent), /planning Source history lifetime/)
    stockHistoryNoCallbacks(stockHistoryPublicWindow(populationCurrent))
    fresh = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, manager)
    stockHistoryNoCallbacks(stockHistoryPublicWindow(() => assertHistory(fresh, f.history, f.initialRows, manager)))
    // Actual child retirement leaves all scalar rows and current Manager stamps
    // intact, but must revoke BOTH independently captured History paths.
    f.baseline.dispose()
    stockHistoryRefused(
      stockHistoryPublicWindow(() => assertHistory(fresh, f.history, f.initialRows, manager)),
      /planning baseline reference binding/,
    )
    stockHistoryRefused(stockHistoryPublicWindow(populationCurrent), /planning baseline reference binding/)
    stockHistoryNoCallbacks(
      stockHistoryPublicWindow(() => {
        api.assertManagerPlanningAllocation(manager, allocation, actor, registry)
        api.assertManagerPlanningSourceDocument(manager, document, actor)
      }),
    )
    references.dispose()
    stockHistoryRefused(stockHistoryPublicWindow(populationCurrent), /planning population requires quiescent/)
  } finally {
    if (fresh) api.disposeOriginalSourceHistoryPlanningLifetime(fresh)
    api.disposeOriginalSourceHistoryPlanningLifetime(history)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(references, population)
    api.disposeManagerPlanningAllocation(manager, allocation)
    api.disposeManagerPlanningSourceDocument(manager, document)
  }
})

// Observe actual private capture inputs through forwarding callbackful mints.
// Every returned WeakRef remains native and every capability is owner-minted.
function stockActualHistoryMap(f: any): Map<string, unknown> {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'WeakRef')!,
    NativeWeakRef = descriptor.value as typeof WeakRef,
    NativeMap = Map,
    define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    apply = Reflect.apply,
    deref = WeakRef.prototype.deref
  let actual: Map<string, unknown> | undefined,
    stamp: any,
    ambiguous = false
  try {
    define(globalThis, 'WeakRef', {
      ...descriptor,
      value: function <T extends object>(target: T) {
        const map = describe(target, 'byKey')?.value,
          rows = describe(target, 'initialRows')?.value,
          manager = describe(target, 'manager')?.value
        if (
          map instanceof NativeMap &&
          rows instanceof NativeWeakRef &&
          manager instanceof NativeWeakRef &&
          apply(deref, rows, []) === f.initialRows &&
          apply(deref, manager, []) === f.manager
        ) {
          if (actual && actual !== map) ambiguous = true
          actual = map
        }
        return new NativeWeakRef(target)
      },
    })
    stamp = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, f.manager)
  } finally {
    define(globalThis, 'WeakRef', descriptor)
    if (stamp) api.disposeOriginalSourceHistoryPlanningLifetime(stamp)
  }
  assert.equal(!!actual && !ambiguous, true, 'observed one genuine History Binding Map through normal capture')
  const entries = [...actual!.entries()]
  assert.deepEqual(
    entries.map(([key, value]) => [key, (value as { key: string }).key]),
    f.history.objects.map((row: any) => [row.key, row.key]),
  )
  for (let i = 0; i < entries.length; i++)
    assert.equal(entries[i]![1] === f.history.objects[i], true, 'the observed Map contains actual retained Source rows')
  return actual!
}
function stockHistoryPopulation(f: any) {
  const descriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!,
    freeze = descriptor.value as typeof Object.freeze,
    define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor
  let parent: any,
    population: any,
    mints = 0
  try {
    define(Object, 'freeze', {
      ...descriptor,
      value: function <T>(value: T): Readonly<T> {
        if (
          value &&
          typeof value === 'object' &&
          describe(value, 'profile')?.value === 'original-source-history-planning-lifetime-v1'
        ) {
          parent = value
          mints++
        }
        return freeze(value)
      },
    })
    population = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references)
  } finally {
    define(Object, 'freeze', descriptor)
  }
  assert.equal(mints, 1, 'normal Reference capture minted its actual H1 History once')
  assert.equal(!!parent, true)
  return { population, parent }
}
function stockHistoryMapEdits(map: Map<string, unknown>) {
  const entries = [...map.entries()],
    apply = Reflect.apply,
    clear = Map.prototype.clear,
    set = Map.prototype.set
  assert.equal(entries.length > 1, true, 'the real History has multiple ordered rows')
  return {
    entries,
    restore() {
      apply(clear, map, [])
      for (let i = 0; i < entries.length; i++) apply(set, map, entries[i]!)
    },
    reorder() {
      apply(clear, map, [])
      for (let i = 1; i < entries.length; i++) apply(set, map, entries[i]!)
      apply(set, map, entries[0]!)
    },
    replace() {
      apply(set, map, [entries[0]![0], entries[1]![1]])
    },
  }
}

test('named joined Source capture leaves generic independent captures unchanged and consumes one genuine parent child claim', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true }),
    ground = f.boot()
  t.after(() => f.close())
  const p = stockHistoryPopulation(f),
    generic = api.captureAuthoritySourceGroundPlanningImage(ground, p.population),
    generic2 = api.captureAuthoritySourceGroundPlanningImage(ground, p.population),
    joined = api.captureAuthoritySourceGroundPlanningImageWithReferenceHistory(ground, p.population),
    independent = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, f.manager)
  try {
    const a = api.readAuthoritySourceGroundPlanningImage(ground, generic),
      b = api.readAuthoritySourceGroundPlanningImage(ground, joined)
    assert.deepEqual(b, a, 'only proof composition changes; every scalar row and ordered bucket is retained')
    api.assertAuthoritySourceGroundPlanningImage(ground, generic2, p.population)
    pure(() => api.captureAuthoritySourceGroundPlanningImageWithReferenceHistory(ground, p.population))
    api.assertAuthoritySourceGroundPlanningImage(ground, joined, p.population)
    api.disposeAuthoritySourceGroundPlanningImage(ground, joined)
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.assertOriginalSourceHistoryPlanningLifetime(p.parent, f.history, f.initialRows, f.manager)
    api.assertAuthoritySourceGroundPlanningImage(ground, generic, p.population)
    pure(() => api.captureAuthoritySourceGroundPlanningImageWithReferenceHistory(ground, p.population))
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, generic, p.population))
    api.assertOriginalSourceHistoryPlanningLifetime(independent, f.history, f.initialRows, f.manager)
  } finally {
    api.disposeAuthoritySourceGroundPlanningImage(ground, joined)
    api.disposeAuthoritySourceGroundPlanningImage(ground, generic)
    api.disposeAuthoritySourceGroundPlanningImage(ground, generic2)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.disposeOriginalSourceHistoryPlanningLifetime(independent)
  }
})

test('actual joined History T1 and changed T2 order or value observations survive repair at the Ground mint', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true }),
    ground = f.boot()
  t.after(() => f.close())
  const actual = stockActualHistoryMap(f),
    edit = stockHistoryMapEdits(actual),
    descriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!,
    freeze = descriptor.value as typeof Object.freeze,
    define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    independent = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, f.manager)
  try {
    for (const change of [edit.reorder, edit.replace]) {
      const p = stockHistoryPopulation(f)
      let beforeT2 = 0,
        groundMint = 0,
        unexpected: any,
        error: unknown
      try {
        define(Object, 'freeze', {
          ...descriptor,
          value: function <T>(value: T): Readonly<T> {
            const profile = value && typeof value === 'object' ? describe(value, 'profile')?.value : undefined
            if (profile === 'original-runtime-initial-rows-planning-lifetime-v1' && beforeT2 === 0) {
              beforeT2++
              change()
            } else if (profile === 'authority-source-ground-planning-image-v1') {
              groundMint++
              edit.restore()
            }
            return freeze(value)
          },
        })
        try {
          unexpected = api.captureAuthoritySourceGroundPlanningImageWithReferenceHistory(ground, p.population)
        } catch (cause) {
          error = cause
        }
      } finally {
        define(Object, 'freeze', descriptor)
        edit.restore()
        if (unexpected) api.disposeAuthoritySourceGroundPlanningImage(ground, unexpected)
      }
      try {
        assert.equal(beforeT2, 1, 'fresh genuine H2 InitialRows mint changed the actual Map before T2 read')
        assert.equal(groundMint, 1, 'the actual Ground mint repaired the Map after T2 and before its final assertion')
        assert.equal(unexpected === undefined, true)
        assert.equal(error instanceof Error, true)
        assert.match((error as Error).message, /raw Map membership\/order changed/)
        // Child capture completed; this must be retained Raw T2 evidence, not
        // merely joinState=failed from an earlier child-prefix exception.
        assert.throws(
          () => api.assertOriginalSourceHistoryPlanningLifetime(p.parent, f.history, f.initialRows, f.manager),
          /raw Map membership\/order changed/,
        )
        assert.throws(
          () => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population),
          /raw Map membership\/order changed/,
        )
        api.assertOriginalSourceHistoryPlanningLifetime(independent, f.history, f.initialRows, f.manager)
      } finally {
        api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
      }
      const clean = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references),
        cap = api.captureAuthoritySourceGroundPlanningImageWithReferenceHistory(ground, clean)
      try {
        api.assertAuthoritySourceGroundPlanningImage(ground, cap, clean)
      } finally {
        api.disposeAuthoritySourceGroundPlanningImage(ground, cap)
        api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, clean)
      }
    }
  } finally {
    define(Object, 'freeze', descriptor)
    edit.restore()
    api.disposeOriginalSourceHistoryPlanningLifetime(independent)
  }
})

test('genuine joined child lifetime helpers grant no Map verdict and reject copied foreign retired and Source-revoked relations', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true }),
    ground = f.boot()
  t.after(() => f.close())
  const edit = stockHistoryMapEdits(stockActualHistoryMap(f)),
    p = stockHistoryPopulation(f),
    other = stockHistoryPopulation(f),
    child = api.captureAuthorityRuntimeReferencePlanningGroundHistory(
      f.references,
      p.population,
      f.history,
      f.initialRows,
      f.manager,
    ),
    joined = api.captureAuthoritySourceGroundPlanningImageWithReferenceHistory(ground, other.population),
    independent = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, f.manager),
    children = () =>
      api.assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
        f.references,
        p.population,
        child,
        f.history,
        f.initialRows,
        f.manager,
      ),
    ownChildren = () =>
      api.assertOriginalSourceHistoryPlanningChildLifetimes(p.parent, child, f.history, f.initialRows, f.manager)
  let third: any, thirdChild: any
  try {
    stockHistoryNoCallbacks(
      stockHistoryPublicWindow(() => {
        children()
        ownChildren()
        api.assertOriginalSourceHistoryPlanningLifetime(child, f.history, f.initialRows, f.manager)
      }),
    )
    pure(() =>
      api.assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
        f.references,
        { ...p.population },
        child,
        f.history,
        f.initialRows,
        f.manager,
      ),
    )
    pure(() =>
      api.assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
        f.references,
        other.population,
        child,
        f.history,
        f.initialRows,
        f.manager,
      ),
    )
    pure(() =>
      api.assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
        f.references,
        p.population,
        { ...child },
        f.history,
        f.initialRows,
        f.manager,
      ),
    )
    pure(() =>
      api.assertOriginalSourceHistoryPlanningChildLifetimes(
        { ...p.parent },
        child,
        f.history,
        f.initialRows,
        f.manager,
      ),
    )
    pure(() =>
      api.assertOriginalSourceHistoryPlanningChildLifetimes(other.parent, child, f.history, f.initialRows, f.manager),
    )
    pure(() =>
      api.captureAuthorityRuntimeReferencePlanningGroundHistory(
        f.references,
        p.population,
        f.history,
        f.initialRows,
        f.manager,
      ),
    )
    try {
      edit.reorder()
      stockHistoryNoCallbacks(
        stockHistoryPublicWindow(() => {
          children()
          ownChildren()
        }),
      )
      assert.throws(
        () => api.assertOriginalSourceHistoryPlanningLifetime(child, f.history, f.initialRows, f.manager),
        /raw Map membership\/order changed/,
      )
      assert.throws(
        () => api.assertOriginalSourceHistoryPlanningLifetime(p.parent, f.history, f.initialRows, f.manager),
        /raw Map membership\/order changed/,
      )
      assert.throws(
        () => api.assertOriginalSourceHistoryPlanningLifetime(independent, f.history, f.initialRows, f.manager),
        /raw Map membership\/order changed/,
      )
      assert.throws(
        () => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population),
        /raw Map membership\/order changed/,
      )
      assert.throws(
        () => api.assertAuthoritySourceGroundPlanningImage(ground, joined, other.population),
        /raw Map membership\/order changed/,
      )
    } finally {
      edit.restore()
    }
    api.assertAuthoritySourceGroundPlanningImage(ground, joined, other.population)
    api.disposeOriginalSourceHistoryPlanningLifetime(child)
    pure(children)
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.assertOriginalSourceHistoryPlanningLifetime(p.parent, f.history, f.initialRows, f.manager)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, other.population)
    pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, joined, other.population))
    api.assertOriginalSourceHistoryPlanningLifetime(independent, f.history, f.initialRows, f.manager)
    third = stockHistoryPopulation(f)
    thirdChild = api.captureAuthorityRuntimeReferencePlanningGroundHistory(
      f.references,
      third.population,
      f.history,
      f.initialRows,
      f.manager,
    )
    f.baseline.dispose()
    pure(() =>
      api.assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
        f.references,
        third.population,
        thirdChild,
        f.history,
        f.initialRows,
        f.manager,
      ),
    )
    pure(() => api.assertOriginalSourceHistoryPlanningLifetime(thirdChild, f.history, f.initialRows, f.manager))
    pure(() => api.assertOriginalSourceHistoryPlanningLifetime(independent, f.history, f.initialRows, f.manager))
  } finally {
    edit.restore()
    api.disposeOriginalSourceHistoryPlanningLifetime(child)
    if (thirdChild) api.disposeOriginalSourceHistoryPlanningLifetime(thirdChild)
    api.disposeAuthoritySourceGroundPlanningImage(ground, joined)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, other.population)
    if (third) api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, third.population)
    api.disposeOriginalSourceHistoryPlanningLifetime(independent)
  }
})

test('actual prepared Ref and Ground rollback renews the same joined histories and retains full raw checks before and after rebase', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true }),
    ground = f.boot()
  t.after(() => f.close())
  const edit = stockHistoryMapEdits(stockActualHistoryMap(f)),
    p = stockHistoryPopulation(f),
    cap = api.captureAuthoritySourceGroundPlanningImageWithReferenceHistory(ground, p.population),
    rows = api.readAuthoritySourceGroundPlanningImage(ground, cap),
    reference = f.references.prepareUniverse(f.manager.entities, f.universe()),
    token = {}
  ground.begin(token, reference.allocations, f.manager.entities)
  const links = ground.prepare(token),
    referenceRewind = api.prepareAuthorityRuntimeReferencePlanningRewind(f.references, p.population, reference),
    groundRewind = api.prepareAuthoritySourceGroundPlanningRewind(ground, cap, links, referenceRewind),
    common = api.prepareAuthorityWorldCommit([reference, links]),
    revision = ground.queryRevision()
  let applied = false,
    nextPopulation: any,
    nextCap: any
  try {
    common.preflightApply()
    common.apply()
    applied = true
    pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, cap, p.population))
    common.preflightRollback()
    common.rollback()
    applied = false
    common.discard()
    assert.equal(ground.queryRevision(), revision + 2)
    try {
      edit.reorder()
      assert.throws(
        () => api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, referenceRewind),
        /raw Map membership\/order changed/,
      )
    } finally {
      edit.restore()
    }
    nextPopulation = api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, referenceRewind)
    try {
      edit.reorder()
      assert.throws(
        () => api.rebaseAuthoritySourceGroundPlanningAfterRewind(ground, groundRewind, nextPopulation),
        /raw Map membership\/order changed/,
      )
    } finally {
      edit.restore()
    }
    // Refs already proved H1 when this unchanged callbackful wrapper returns.
    // The genuine Ground rewind tail must still review shared H2 Raw afterward.
    const call = Object.getOwnPropertyDescriptor(Function.prototype, 'call')!,
      apply = Reflect.apply,
      define = Object.defineProperty,
      join = api.References.prototype.assertPlanningRewindJoin
    let afterJoin = 0,
      tailError: unknown
    try {
      define(Function.prototype, 'call', {
        ...call,
        value: function (this: unknown, ...args: unknown[]) {
          const result = apply(call.value, this, args)
          if (this === join && afterJoin === 0) {
            afterJoin++
            edit.reorder()
          }
          return result
        },
      })
      try {
        nextCap = api.rebaseAuthoritySourceGroundPlanningAfterRewind(ground, groundRewind, nextPopulation)
      } catch (cause) {
        tailError = cause
      }
    } finally {
      define(Function.prototype, 'call', call)
      edit.restore()
    }
    assert.equal(afterJoin, 1, 'real Ref rewind join returned before the controlled Map mutation')
    assert.equal(nextCap === undefined, true)
    assert.equal(tailError instanceof Error, true)
    assert.match((tailError as Error).message, /raw Map membership\/order changed/)
    nextCap = api.rebaseAuthoritySourceGroundPlanningAfterRewind(ground, groundRewind, nextPopulation)
    assert.equal(nextPopulation === p.population, false)
    assert.equal(nextCap === cap, false)
    assert.deepEqual(api.readAuthoritySourceGroundPlanningImage(ground, nextCap), rows)
    api.disposeAuthoritySourceGroundPlanningImage(ground, cap)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    api.assertOriginalSourceHistoryPlanningLifetime(p.parent, f.history, f.initialRows, f.manager)
    api.assertAuthoritySourceGroundPlanningImage(ground, nextCap, nextPopulation)
    try {
      edit.replace()
      assert.throws(
        () => api.assertOriginalSourceHistoryPlanningLifetime(p.parent, f.history, f.initialRows, f.manager),
        /raw Map membership\/order changed/,
      )
      assert.throws(
        () => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, nextPopulation),
        /raw Map membership\/order changed/,
      )
      assert.throws(
        () => api.assertAuthoritySourceGroundPlanningImage(ground, nextCap, nextPopulation),
        /raw Map membership\/order changed/,
      )
    } finally {
      edit.restore()
    }
    api.assertAuthoritySourceGroundPlanningImage(ground, nextCap, nextPopulation)
  } finally {
    edit.restore()
    if (applied) {
      common.preflightRollback()
      common.rollback()
    }
    common.discard()
    api.disposeAuthoritySourceGroundPlanningRewind(ground, groundRewind)
    api.disposeAuthorityRuntimeReferencePlanningRewind(f.references, referenceRewind)
    api.disposeAuthoritySourceGroundPlanningImage(ground, cap)
    if (nextCap) api.disposeAuthoritySourceGroundPlanningImage(ground, nextCap)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
    if (nextPopulation) api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, nextPopulation)
  }
})

test('real joined History cleanup revokes parent before child callbacks but child cleanup preserves its independent parent', async t => {
  const f = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true })
  t.after(() => f.close())
  const captures = () => {
      const parent = api.captureOriginalSourceHistoryPlanningLifetime(f.history, f.initialRows, f.manager),
        child = api.captureOriginalSourceHistoryPlanningChild(parent, f.history, f.initialRows, f.manager)
      return { parent, child }
    },
    a = captures(),
    b = captures(),
    c = captures(),
    call = Object.getOwnPropertyDescriptor(Function.prototype, 'call')!,
    apply = Reflect.apply,
    define = Object.defineProperty,
    weakGet = WeakMap.prototype.get,
    full = (stamp: any) => api.assertOriginalSourceHistoryPlanningLifetime(stamp, f.history, f.initialRows, f.manager),
    tail = (pair: any) =>
      api.assertOriginalSourceHistoryPlanningChildLifetimes(
        pair.parent,
        pair.child,
        f.history,
        f.initialRows,
        f.manager,
      ),
    window = (dispose: () => void, observe: () => void, throwCleanup = false) => {
      let observed = 0,
        error: unknown,
        observationError: unknown,
        armed = true
      try {
        define(Function.prototype, 'call', {
          ...call,
          value: function (this: unknown, ...args: unknown[]) {
            if (armed && this === weakGet) {
              armed = false
              observed++
              try {
                observe()
              } catch (cause) {
                observationError = cause
              }
              if (throwCleanup) throw Error('owned History cleanup interruption')
            }
            return apply(call.value, this, args)
          },
        })
        try {
          dispose()
        } catch (cause) {
          error = cause
        }
      } finally {
        define(Function.prototype, 'call', call)
      }
      return { observed, error, observationError }
    }
  try {
    const parent = window(
      () => api.disposeOriginalSourceHistoryPlanningLifetime(a.parent),
      () => tail(a),
    )
    assert.equal(parent.observed, 1, 'actual first InitialRows child-cleanup call was reached')
    assert.equal(parent.error, undefined)
    assert.equal(parent.observationError instanceof Error, true)
    assert.match((parent.observationError as Error).message, /planning Source history parent expired or changed/)
    pure(() => full(a.child))
    pure(() => full(a.parent))
    const child = window(
      () => api.disposeOriginalSourceHistoryPlanningLifetime(b.child),
      () => full(b.parent),
    )
    assert.equal(child.observed, 1)
    assert.equal(child.error, undefined)
    assert.equal(child.observationError, undefined)
    full(b.parent)
    pure(() => full(b.child))
    const interrupted = window(
      () => api.disposeOriginalSourceHistoryPlanningLifetime(c.parent),
      () => tail(c),
      true,
    )
    assert.equal(interrupted.observed, 1)
    assert.equal(interrupted.error instanceof Error, true)
    assert.match((interrupted.error as Error).message, /owned History cleanup interruption/)
    assert.equal(interrupted.observationError instanceof Error, true)
    pure(() => full(c.child))
    // The private record remains for retry; successful retry disposes the
    // original children instead of losing their cleanup ownership on failure.
    api.disposeOriginalSourceHistoryPlanningLifetime(c.parent)
    pure(() => full(c.parent))
    pure(() => full(c.child))
  } finally {
    define(Function.prototype, 'call', call)
    for (const pair of [a, b, c]) {
      api.disposeOriginalSourceHistoryPlanningLifetime(pair.child)
      api.disposeOriginalSourceHistoryPlanningLifetime(pair.parent)
    }
  }
})

test('NPC planning dispatch uses genuine Editor generic scope and genuine Source one-use History scope with unchanged physical fences', async t => {
  const f = await world(t),
    ground = f.order,
    references = f.references,
    population = api.captureAuthorityRuntimeReferencePlanningPopulation(references),
    capture = api.captureAuthoritySourceGroundPlanningImageForNpc,
    location = rawTarget(f.lukan.base.location),
    x = own(location, 'x'),
    define = Object.defineProperty
  let first: any,
    second: any,
    source: any,
    sourceGround: any,
    sourcePopulation: any,
    sourceCap: any,
    edit: ReturnType<typeof stockHistoryMapEdits> | undefined
  try {
    assert.equal(f.map instanceof api.GameMap, true)
    assert.equal(f.history === null, true, 'the actual editor-acquisition factory has no Source History owner')
    assert.equal(!!f.editor, true, 'actual source-loaded Editor owns the Ground acquisition boundary')
    first = capture(ground, population)
    second = capture(ground, population)
    assert.deepEqual(
      api.readAuthoritySourceGroundPlanningImage(ground, first),
      api.readAuthoritySourceGroundPlanningImage(ground, second),
    )
    assert.throws(
      () => api.captureAuthoritySourceGroundPlanningImageWithReferenceHistory(ground, population),
      /joined planning Ground requires Source history/,
      'explicit Source-only API keeps its original boundary',
    )
    try {
      define(location, 'x', { ...x, value: x.value + 1 })
      pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, first, population))
      pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, second, population))
    } finally {
      define(location, 'x', x)
    }
    api.assertAuthoritySourceGroundPlanningImage(ground, first, population)
    api.assertAuthoritySourceGroundPlanningImage(ground, second, population)
    source = await createAuthoritySourceGroundWorld(api, { fixedInitialStructure: true })
    t.after(() => source.close())
    sourceGround = source.boot()
    edit = stockHistoryMapEdits(stockActualHistoryMap(source))
    sourcePopulation = api.captureAuthorityRuntimeReferencePlanningPopulation(source.references)
    sourceCap = capture(sourceGround, sourcePopulation)
    pure(() => capture(sourceGround, sourcePopulation)) // generic dispatch here would wrongly permit this second capture
    api.assertAuthoritySourceGroundPlanningImage(sourceGround, sourceCap, sourcePopulation)
    try {
      edit.reorder()
      assert.throws(
        () => api.assertAuthoritySourceGroundPlanningImage(sourceGround, sourceCap, sourcePopulation),
        /raw Map membership\/order changed/,
      )
    } finally {
      edit.restore()
    }
    api.assertAuthoritySourceGroundPlanningImage(sourceGround, sourceCap, sourcePopulation)
  } finally {
    define(location, 'x', x)
    edit?.restore()
    if (first) api.disposeAuthoritySourceGroundPlanningImage(ground, first)
    if (second) api.disposeAuthoritySourceGroundPlanningImage(ground, second)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(references, population)
    if (sourceCap) api.disposeAuthoritySourceGroundPlanningImage(sourceGround, sourceCap)
    if (sourcePopulation) api.disposeAuthorityRuntimeReferencePlanningPopulation(source.references, sourcePopulation)
  }
})

test('strict Ground capture reader returns the existing genuine Reference DTO with native dispatch and retains pending physical and lifetime checks', async t => {
  const f = await world(t),
    references = f.references,
    population = api.captureAuthorityRuntimeReferencePlanningPopulation(references),
    old = api.readAuthorityRuntimeReferencePlanningPopulation(references, population),
    read = api.readAuthorityRuntimeReferencePlanningPopulationForGroundCapture,
    actor = f.lukan,
    id = own(actor, 'id'),
    define = Object.defineProperty
  let returned: any, prepared: any
  try {
    stockHistoryNoCallbacks(
      stockHistoryPublicWindow(() => {
        returned = read(references, population)
      }),
    )
    assert.equal(returned === old, true, 'the strict boundary returns the existing immutable DTO without reprojection')
    pure(() => read(references, { ...population }))
    prepared = references.prepareUniverse(f.manager.entities, f.mint())
    assert.equal(
      api.readAuthorityRuntimeReferencePlanningPopulation(references, population) === old,
      true,
      'ordinary passive read still permits a genuine prepared candidate',
    )
    pure(() => read(references, population))
    prepared.discard()
    prepared = undefined
    assert.equal(read(references, population) === old, true)
    try {
      define(actor, 'id', { ...id, value: id.value + ':late-mismatch' })
      pure(() => read(references, population))
    } finally {
      define(actor, 'id', id)
    }
    stockHistoryNoCallbacks(
      stockHistoryPublicWindow(() => {
        returned = read(references, population)
      }),
    )
    assert.equal(returned === old, true, 'exact physical repair keeps the original genuine reservation')
    f.initialWorld.dispose()
    pure(() => read(references, population))
    references.dispose()
    pure(() => read(references, population))
  } finally {
    define(actor, 'id', id)
    prepared?.discard()
    api.disposeAuthorityRuntimeReferencePlanningPopulation(references, population)
  }
})

test('strict Reference read before actual Editor child capture keeps the closing Ground fence after callback mutation', async t => {
  const f = await world(t),
    ground = f.order,
    references = f.references,
    registry = f.manager.entities,
    population = api.captureAuthorityRuntimeReferencePlanningPopulation(references),
    entries = [...registry.entries()],
    descriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!,
    freeze = descriptor.value as typeof Object.freeze,
    define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    apply = Reflect.apply,
    clear = Map.prototype.clear,
    set = Map.prototype.set,
    restoreRegistry = () => {
      apply(clear, registry, [])
      for (let i = 0; i < entries.length; i++) apply(set, registry, entries[i]!)
    },
    reorderRegistry = () => {
      apply(clear, registry, [])
      for (let i = 1; i < entries.length; i++) apply(set, registry, entries[i]!)
      apply(set, registry, entries[0]!)
    }
  let childMint = 0,
    groundMint = 0,
    unexpected: any,
    error: unknown,
    clean: any
  assert.equal(f.history === null, true)
  assert.equal(entries.length > 1, true)
  try {
    define(Object, 'freeze', {
      ...descriptor,
      value: function <T>(value: T): Readonly<T> {
        const profile = value && typeof value === 'object' ? describe(value, 'profile')?.value : undefined
        if (profile === 'authority-editor-spatial-order-planning-lifetime-v1' && childMint === 0) {
          childMint++
          reorderRegistry()
        } else if (profile === 'authority-source-ground-planning-image-v1') groundMint++
        return freeze(value)
      },
    })
    try {
      unexpected = api.captureAuthoritySourceGroundPlanningImageForNpc(ground, population)
    } catch (cause) {
      error = cause
    }
  } finally {
    define(Object, 'freeze', descriptor)
    restoreRegistry()
    if (unexpected) api.disposeAuthoritySourceGroundPlanningImage(ground, unexpected)
  }
  try {
    assert.equal(childMint, 1, 'genuine Editor child capture ran after the strict Reference read')
    assert.equal(groundMint, 1, 'the actual image mint reached its final closing Reference fence')
    assert.equal(unexpected === undefined, true)
    assert.equal(error instanceof Error, true)
    assert.match((error as Error).message, /raw Map membership\/order changed/)
    api.assertAuthorityRuntimeReferencePlanningPopulation(references, population)
    clean = api.captureAuthoritySourceGroundPlanningImageForNpc(ground, population)
    api.assertAuthoritySourceGroundPlanningImage(ground, clean, population)
  } finally {
    restoreRegistry()
    if (clean) api.disposeAuthoritySourceGroundPlanningImage(ground, clean)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(references, population)
  }
})

export type {}

// Captured immutable index only: every real planning reservation still owns its
// full physical/raw closing fences. These readers grant no live-world writes.
function canonicalImage(t: import('node:test').TestContext, f: any, ground = f.order) {
  const references = f.references,
    p = image(t, f, ground),
    view = api.captureAuthorityRuntimeReferenceSpatialView(references, f.manager, f.maps, p.population),
    cap = api.captureAuthoritySourceGroundCanonicalSnapshot(ground, p.cap, p.population, view)
  t.after(() => {
    api.disposeAuthoritySourceGroundCanonicalSnapshot(ground, cap)
    api.disposeAuthorityRuntimeReferenceSpatialView(references, view)
  })
  return { ...p, view, snapshot: cap }
}
const canonicalRefused = (action: () => unknown) =>
  assert.throws(action, /[Cc]anonical|[Ss]patial|planning|Planning|foreign|disposed|expired|epoch/)

test('canonical captured Editor index preserves exact loaded and Find order with immutable original rows', async t => {
  const f = await world(t),
    p = canonicalImage(t, f),
    read = api.readAuthoritySourceGroundCanonicalSnapshot,
    loaded = api.queryAuthoritySourceGroundCanonicalLoadedRows,
    find = api.queryAuthoritySourceGroundCanonicalFindRows
  assert.equal(
    read(f.order, p.snapshot) === p.rows,
    true,
    'reuse the already frozen genuine seed instead of reprojecting it',
  )
  const seed = api.readAuthoritySourceGroundCanonicalSeed(f.order, p.snapshot)
  assert.equal(seed.value === p.rows, true)
  assert.equal(seed.actors === p.actors, true)
  for (const bucket of p.rows.loaded) {
    const rows = loaded(f.order, p.snapshot, bucket.tile.mapId, ...bucket.tile.location, 0x3ffff, 0)
    assert.equal(Object.isFrozen(rows), true)
    assert.deepEqual(
      rows.map((row: any) => row.key),
      bucket.keys,
    )
    for (const row of rows)
      assert.equal(
        row === p.rows.rows.find((item: any) => item.key === row.key),
        true,
        'exact private seed row identity',
      )
    const selected = loaded(f.order, p.snapshot, bucket.tile.mapId, ...bucket.tile.location, 0x3ffff, 3)
    assert.deepEqual(
      selected.map((row: any) => row.key),
      rows.filter((row: any) => (row.raw.effectiveBaseFlags & 3) === 0).map((row: any) => row.key),
    )
  }
  for (const bucket of p.rows.find)
    assert.deepEqual(
      find(f.order, p.snapshot, bucket.sector.mapId, ...bucket.sector.sector).map((row: any) => row.key),
      bucket.keys,
    )
  const first = p.rows.rows.find((row: any) => row.active)
  assert.equal(
    api.readAuthoritySourceGroundCanonicalRow(f.order, p.snapshot, first.handle.low, first.handle.high) === first,
    true,
  )
  canonicalRefused(() => read(f.order, { ...p.snapshot }))
  canonicalRefused(() => loaded(f.order, p.snapshot, f.map.id, NaN, 0, 0x3ffff))
  canonicalRefused(() => loaded(f.order, p.snapshot, f.map.id, 0, 0, 0x40000))
  canonicalRefused(() => api.readAuthoritySourceGroundCanonicalRow(f.order, p.snapshot, 0, 0))
  api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population)
})

test('canonical encoded SEC snapshot retains metadata-only rows and unavailable fields without execution grants', async t => {
  const f = await createAuthoritySourceGroundWorld(api, {
      staticFlags: 4,
      staticSceneryFlags: 0x201,
      fixedInitialStructure: true,
    }),
    ground = f.boot()
  t.after(() => f.close())
  const p = canonicalImage(t, f, ground),
    metadata = p.rows.rows.filter((row: any) => row.actorIndex === null)
  assert.equal(metadata.length > 0, true, 'actual encoded source-only records exist')
  for (const row of metadata) {
    const selected = api.readAuthoritySourceGroundCanonicalRow(ground, p.snapshot, row.handle.low, row.handle.high)
    assert.equal(selected === row, true)
    assert.equal(selected.executable, false)
    assert.equal(f.references.resolve(row.handle) === null, true)
    assert.deepEqual(selected.raw?.spellFlags, { available: false })
    assert.deepEqual(selected.raw?.portalFlags, { available: false })
  }
  for (const bucket of p.rows.loaded)
    assert.deepEqual(
      api
        .queryAuthoritySourceGroundCanonicalLoadedRows(
          ground,
          p.snapshot,
          bucket.tile.mapId,
          ...bucket.tile.location,
          0x3ffff,
          0,
        )
        .map((row: any) => row.key),
      bucket.keys,
    )
  let coveredFindBuckets = 0,
    uncoveredMetadataBuckets = 0
  for (const bucket of p.rows.find) {
    const covered = p.rows.coverage.some(
      (sector: any) =>
        sector.mapId === bucket.sector.mapId &&
        sector.sector[0] === bucket.sector.sector[0] &&
        sector.sector[1] === bucket.sector.sector[1],
    )
    if (covered) {
      coveredFindBuckets++
      assert.deepEqual(
        api
          .queryAuthoritySourceGroundCanonicalFindRows(ground, p.snapshot, bucket.sector.mapId, ...bucket.sector.sector)
          .map((row: any) => row.key),
        bucket.keys,
      )
    } else {
      assert.throws(
        () =>
          api.queryAuthoritySourceGroundCanonicalFindRows(
            ground,
            p.snapshot,
            bucket.sector.mapId,
            ...bucket.sector.sector,
          ),
        /canonical query lacks captured loaded coverage/,
      )
      assert.throws(
        () => ground.queryFind(bucket.sector),
        /Find query requires complete already-loaded source coverage/,
      )
      if (bucket.keys.some((key: string) => metadata.some((row: any) => row.key === key))) uncoveredMetadataBuckets++
    }
  }
  assert.equal(coveredFindBuckets > 0, true, 'captured loaded coverage still supports exact ordered Find queries')
  assert.equal(
    uncoveredMetadataBuckets > 0,
    true,
    'unloaded Find partitions retain metadata without granting query coverage',
  )
  api.assertAuthoritySourceGroundPlanningImage(ground, p.cap, p.population)
})

test('canonical snapshots reject copied cross-world and wrong-population joins and borrow parent lifetimes', async t => {
  const f = await world(t),
    other = await world(t),
    p = canonicalImage(t, f),
    q = canonicalImage(t, other),
    another = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references),
    anotherView = api.captureAuthorityRuntimeReferenceSpatialView(f.references, f.manager, f.maps, another)
  try {
    canonicalRefused(() => api.captureAuthoritySourceGroundCanonicalSnapshot(f.order, q.cap, q.population, q.view))
    canonicalRefused(() =>
      api.captureAuthoritySourceGroundCanonicalSnapshot(f.order, p.cap, p.population, { ...p.view }),
    )
    canonicalRefused(() => api.captureAuthoritySourceGroundCanonicalSnapshot(f.order, p.cap, p.population, anotherView))
    canonicalRefused(() => api.readAuthoritySourceGroundCanonicalSnapshot(other.order, p.snapshot))
  } finally {
    api.disposeAuthorityRuntimeReferenceSpatialView(f.references, anotherView)
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, another)
  }
  api.disposeAuthoritySourceGroundPlanningImage(f.order, p.cap)
  canonicalRefused(() => api.assertAuthoritySourceGroundCanonicalSnapshot(f.order, p.snapshot))
  for (const retire of ['population', 'view', 'snapshot'] as const) {
    const fresh = canonicalImage(t, f)
    if (retire === 'population') api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, fresh.population)
    else if (retire === 'view') api.disposeAuthorityRuntimeReferenceSpatialView(f.references, fresh.view)
    else api.disposeAuthoritySourceGroundCanonicalSnapshot(f.order, fresh.snapshot)
    canonicalRefused(() => api.readAuthoritySourceGroundCanonicalSnapshot(f.order, fresh.snapshot))
  }
  const final = canonicalImage(t, f)
  f.order.dispose()
  canonicalRefused(() => api.readAuthoritySourceGroundCanonicalSnapshot(f.order, final.snapshot))
})

test('canonical snapshot scalars survive projection-only damage while the unchanged full parent fence refuses it', async t => {
  const f = await world(t),
    p = canonicalImage(t, f),
    actor = f.lukan,
    handle = f.references.handleFor(actor),
    row = api.readAuthoritySourceGroundCanonicalRow(f.order, p.snapshot, handle.low, handle.high),
    location = rawTarget(actor.base.location),
    x = own(location, 'x'),
    had = actor.base.flags.has('NoBlock'),
    before = JSON.stringify(row)
  try {
    Object.defineProperty(location, 'x', { ...x, value: x.value + 1 })
    had ? actor.base.flags.remove('NoBlock') : actor.base.flags.add('NoBlock')
    assert.equal(
      api.readAuthoritySourceGroundCanonicalRow(f.order, p.snapshot, handle.low, handle.high) === row,
      true,
      'a projection edit cannot rewrite captured authority data',
    )
    assert.equal(JSON.stringify(row), before, 'all captured primitive fields remain unchanged')
    pure(() => api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population))
  } finally {
    Object.defineProperty(location, 'x', x)
    had ? actor.base.flags.add('NoBlock') : actor.base.flags.remove('NoBlock')
  }
  api.assertAuthoritySourceGroundPlanningImage(f.order, p.cap, p.population)
})

test('real Reference apply and rollback invalidate canonical snapshots without reviving an old generation', async t => {
  const f = await world(t),
    p = canonicalImage(t, f),
    reference = f.references.prepareUniverse(f.manager.entities, f.mint())
  let applied = false
  try {
    reference.preflight()
    reference.apply()
    applied = true
    canonicalRefused(() => api.readAuthoritySourceGroundCanonicalSnapshot(f.order, p.snapshot))
    reference.preflightRollback()
    reference.rollback()
    applied = false
    canonicalRefused(() => api.readAuthoritySourceGroundCanonicalSnapshot(f.order, p.snapshot))
  } finally {
    if (applied) {
      reference.preflightRollback()
      reference.rollback()
    }
    reference.discard()
  }
  const fresh = canonicalImage(t, f)
  api.assertAuthoritySourceGroundCanonicalSnapshot(f.order, fresh.snapshot)
})

test('real Ground movement and undo expire captured indexes and selected Manager retirement expires resolution', async t => {
  const f = await world(t),
    p = canonicalImage(t, f),
    actor = f.lukan,
    handle = f.references.handleFor(actor),
    origin = [actor.base.location.x, actor.base.location.y],
    target = [origin[0] + (origin[0] % 64 === 63 ? -1 : 1), origin[1]],
    placement = api.preparePartyPlacement([{ entity: actor, destination: f.map, position: target }]),
    token = {}
  f.order.stage(token, { kind: 'loaded-move', handle, tile: { mapId: f.map.id, location: target } })
  const links = f.order.prepare(token)
  let physical = false,
    linked = false
  try {
    links.preflightApply()
    placement.apply()
    physical = true
    links.apply()
    linked = true
    canonicalRefused(() => api.readAuthoritySourceGroundCanonicalSnapshot(f.order, p.snapshot))
    links.preflightRollback()
    links.rollback()
    linked = false
    placement.rollback()
    physical = false
    canonicalRefused(() => api.readAuthoritySourceGroundCanonicalSnapshot(f.order, p.snapshot))
  } finally {
    if (linked) {
      links.preflightRollback()
      links.rollback()
    }
    if (physical) placement.rollback()
    links.discard()
  }
  const fresh = canonicalImage(t, f),
    selected = api.readAuthoritySourceGroundCanonicalRow(f.order, fresh.snapshot, handle.low, handle.high)
  assert.equal(selected !== null, true)
  f.manager.removeEntity(actor)
  canonicalRefused(() => api.readAuthoritySourceGroundCanonicalRow(f.order, fresh.snapshot, handle.low, handle.high))
})

test('canonical indexing captures native constructors and revokes parent and owner before cleanup reentry', async t => {
  const f = await world(t),
    p = image(t, f),
    view = api.captureAuthorityRuntimeReferenceSpatialView(f.references, f.manager, f.maps, p.population),
    mapDescriptor = own(globalThis, 'Map'),
    setDescriptor = own(globalThis, 'Set'),
    NativeMap = Map,
    NativeSet = Set,
    define = Object.defineProperty,
    apply = Reflect.apply
  let constructors = 0,
    snapshot: any
  try {
    define(globalThis, 'Map', {
      ...mapDescriptor,
      value: class extends NativeMap {
        constructor() {
          constructors++
          super()
        }
      },
    })
    define(globalThis, 'Set', {
      ...setDescriptor,
      value: class extends NativeSet {
        constructor() {
          constructors++
          super()
        }
      },
    })
    snapshot = api.captureAuthoritySourceGroundCanonicalSnapshot(f.order, p.cap, p.population, view)
  } finally {
    define(globalThis, 'Map', mapDescriptor)
    define(globalThis, 'Set', setDescriptor)
  }
  assert.equal(constructors, 0, 'private snapshot indexing invokes no replaced constructor')
  t.after(() => {
    api.disposeAuthoritySourceGroundCanonicalSnapshot(f.order, snapshot)
    api.disposeAuthorityRuntimeReferenceSpatialView(f.references, view)
  })
  const callDescriptor = own(Function.prototype, 'call'),
    nativeCall = callDescriptor.value,
    weakGet = WeakMap.prototype.get
  let entered = false,
    rejected = false,
    injected = false,
    caught: unknown
  try {
    define(Function.prototype, 'call', {
      ...callDescriptor,
      value: function (this: Function, ...args: any[]) {
        if (!entered && this === weakGet) {
          entered = true
          try {
            api.readAuthoritySourceGroundCanonicalSeed(f.order, snapshot)
          } catch {
            rejected = true
          }
          if (!injected) {
            injected = true
            throw new Error('canonical child cleanup interruption')
          }
        }
        return apply(nativeCall, this, args)
      },
    })
    try {
      api.disposeAuthoritySourceGroundPlanningImage(f.order, p.cap)
    } catch (error) {
      caught = error
    }
  } finally {
    define(Function.prototype, 'call', callDescriptor)
  }
  assert.equal(entered, true, 'real child cleanup was reached')
  assert.equal(rejected, true, 'parent revokes before child cleanup')
  assert.equal(caught instanceof Error && caught.message === 'canonical child cleanup interruption', true)
  canonicalRefused(() => api.readAuthoritySourceGroundCanonicalSeed(f.order, snapshot))
  api.disposeAuthoritySourceGroundPlanningImage(f.order, p.cap)
  api.disposeAuthoritySourceGroundPlanningImage(f.order, p.cap)
  const fresh = canonicalImage(t, f)
  entered = false
  rejected = false
  try {
    define(Function.prototype, 'call', {
      ...callDescriptor,
      value: function (this: Function, ...args: any[]) {
        if (!entered && this === api.Ground.prototype.disposePlanningImage) {
          entered = true
          try {
            api.readAuthoritySourceGroundCanonicalSeed(f.order, fresh.snapshot)
          } catch {
            rejected = true
          }
        }
        return apply(nativeCall, this, args)
      },
    })
    f.order.dispose()
  } finally {
    define(Function.prototype, 'call', callDescriptor)
  }
  assert.equal(entered, true, 'actual owner cleanup reached its captured child disposer')
  assert.equal(rejected, true, 'owner invalidates snapshots before first child cleanup')
})
