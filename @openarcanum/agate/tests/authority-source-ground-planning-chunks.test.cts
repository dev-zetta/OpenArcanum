// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine encoded Source multi-chunk image regressions. Full raw limits and
// every complete owner boundary remain in force; no Source gameplay grant.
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

async function largeWorld(t: import('node:test').TestContext) {
  const f = await createAuthoritySourceGroundWorld(api, { staticCount: 130 }),
    ground = f.boot()
  t.after(() => f.close())
  return { f, ground }
}
function selectedPositions(rows: readonly any[]) {
  const first = rows.findIndex(row => row.actorIndex !== null),
    last =
      rows.length -
      1 -
      Array.from(rows)
        .reverse()
        .findIndex(row => row.actorIndex !== null),
    positions = [first, 63, 64, 127, 128, last]
  assert.equal(first >= 0 && last >= 128, true, 'owned byte-backed population crosses at least three fixed chunks')
  for (const index of positions)
    assert.equal(
      rows[index]?.actorIndex !== null && rows[index]?.actorIndex !== undefined,
      true,
      'every tested chunk boundary is a genuine selected allocation',
    )
  return [...new Set(positions)]
}
function withChangedPrototype(actor: any, run: () => void) {
  const target = rawTarget(actor.base),
    descriptor = Object.getOwnPropertyDescriptor(target, 'prototype'),
    prototype = actor.base.prototype
  assert.equal(Number.isSafeInteger(prototype), true, 'genuine native Base prototype value')
  assert.equal(
    descriptor
      ? Object.hasOwn(descriptor, 'value') && (descriptor.writable || descriptor.configurable)
      : Object.isExtensible(target),
    true,
    'this owned fixture uses the genuine mutable allocation profile',
  )
  try {
    Object.defineProperty(
      target,
      'prototype',
      descriptor
        ? { ...descriptor, value: prototype + 1 }
        : { value: prototype + 1, writable: true, configurable: true, enumerable: true },
    )
    run()
  } finally {
    restore(target, 'prototype', descriptor)
  }
}
function withChangedFlag(actor: any, run: () => void) {
  const flags = actor.base.flags,
    had = flags.has('NoBlock')
  try {
    if (had) flags.remove('NoBlock')
    else flags.add('NoBlock')
    run()
  } finally {
    if (had) flags.add('NoBlock')
    else flags.remove('NoBlock')
  }
}

test('three genuine encoded SEC chunks retain all rows and catch first boundary and last raw mutation in both owners', async t => {
  const { f, ground } = await largeWorld(t),
    p = image(t, f, ground),
    population = api.readAuthorityRuntimeReferencePlanningPopulation(f.references, p.population),
    snapshot = ground.snapshot(),
    referenceSnapshot = f.references.snapshot(),
    deref = WeakRef.prototype.deref
  assert.equal(
    f.history.objects.filter((row: any) => row.kind === 'static' && row.type === 3).length,
    130,
    'all source records were encoded before loader admission',
  )
  assert.equal(p.rows.rows.length > 128 && population.rows.length > 128, true)
  assert.deepEqual(p.rows.coverage, snapshot.coverage)
  assert.deepEqual(p.rows.loaded, snapshot.loaded)
  assert.deepEqual(p.rows.find, snapshot.find)
  assert.deepEqual(
    p.rows.rows.map((row: any) => row.key),
    snapshot.rows.map((row: any) => row.key),
    'complete ordered Ground list',
  )
  assert.deepEqual(
    population.rows.map((row: any) => row.row.key),
    referenceSnapshot.rows.map((row: any) => row.key),
    'complete ordered Ref list including metadata',
  )
  for (const index of selectedPositions(population.rows)) {
    const actor = deref.call(population.actors[population.rows[index].actorIndex])
    assert.equal(!!actor, true)
    withChangedPrototype(actor, () =>
      pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)),
    )
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
  }
  for (const index of selectedPositions(p.rows.rows)) {
    const actor = deref.call(p.actors[p.rows.rows[index].actorIndex])
    assert.equal(!!actor, true)
    withChangedFlag(actor, () => {
      api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
      pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, p.cap))
    })
    api.assertAuthoritySourceGroundPlanningImage(ground, p.cap)
  }
  const entries = [...f.manager.entities],
    first = entries[0]!
  try {
    f.manager.entities.delete(first[0])
    f.manager.entities.set(first[0], first[1])
    pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population))
  } finally {
    f.manager.entities.clear()
    for (const [id, actor] of entries) f.manager.entities.set(id, actor)
  }
  api.assertAuthoritySourceGroundPlanningImage(ground, p.cap)
})

test('actual multi-chunk Ref and Ground rewind transfers every row proof to the new cap without renewing old caps', async t => {
  const { f, ground } = await largeWorld(t),
    p = image(t, f, ground),
    pair = preparedPair(f, p, ground)
  pair.common.preflightApply()
  pair.common.apply()
  pair.common.rollback()
  pair.common.discard()
  const next = renew(t, f, pair, ground),
    values = api.readAuthoritySourceGroundPlanningImage(ground, next.cap),
    population = api.readAuthorityRuntimeReferencePlanningPopulation(f.references, next.population),
    deref = WeakRef.prototype.deref
  assert.deepEqual(values, p.rows, 'all ordered rows, coverage and buckets remain exact across actual +2 owner epochs')
  pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, p.population))
  pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, p.cap))
  api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, p.population)
  api.disposeAuthoritySourceGroundPlanningImage(ground, p.cap)
  for (const index of selectedPositions(population.rows)) {
    const actor = deref.call(population.actors[population.rows[index].actorIndex])
    withChangedPrototype(actor, () =>
      pure(() => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, next.population)),
    )
    api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, next.population)
  }
  for (const index of selectedPositions(values.rows)) {
    const actor = deref.call(p.actors[values.rows[index].actorIndex])
    withChangedFlag(actor, () => pure(() => api.assertAuthoritySourceGroundPlanningImage(ground, next.cap)))
    api.assertAuthoritySourceGroundPlanningImage(ground, next.cap)
  }
  retireReceipts(f, pair, ground)
  api.disposeAuthoritySourceGroundPlanningImage(ground, next.cap)
  api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, next.population)
  api.disposeAuthoritySourceGroundPlanningImage(ground, next.cap)
  api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, next.population)
  pure(() => api.readAuthoritySourceGroundPlanningImage(ground, next.cap))
  pure(() => api.readAuthorityRuntimeReferencePlanningPopulation(f.references, next.population))
})

export type {}
