// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine loaded GameMap/Sector + native-byte Source bindings; World constructs its actual Queue.
// Genuine shared World/Core ownership and finite native boundaries; no automatic Server RunTo acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcRouteWorld } =
  require('./fixtures/original-npc-route-world.cts') as import('./fixtures/original-npc-route-world.cts').OriginalNpcRouteWorldFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
const { createSourceIdleSpellServices } =
  require('./fixtures/original-source-idle-spell-services.cts') as import('./fixtures/original-source-idle-spell-services.cts').SourceIdleSpellServiceFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {captureAuthorityOriginalNpcMotionPlanningState,assertAuthorityOriginalNpcMotionPlanningState,assertAuthorityOriginalNpcMotionPlanningInstallFence} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {applyPartyPlacementWithOriginalNpcPlanningFence} from './server/authority/AuthorityPartyPlacement'",
        "export {default as Casting} from './server/authority/AuthorityOriginalSpellCasting'",
        "export {default as Runs} from './server/authority/AuthorityOriginalSpellRuns'",
        "export {loadOriginalItemSpellContent} from './server/authority/OriginalItemSpellContent'",
        "export {loadOriginalSpellGoalContent} from './server/authority/OriginalSpellGoalContent'",
        "export {default as OriginalMerchantInventoryHost,readOriginalItemSpellSource} from './server/authority/OriginalMerchantInventoryHost'",
        "export * from './server/authority/OriginalMerchantInventoryContent'",
        "export * from './server/authority/OriginalGenerators'",
        "export * from './server/authority/OriginalInventorySources'",
        "export * from './server/authority/OriginalStartup'",
        "export {originalStartingInventoryEcsItemMatches} from './server/authority/OriginalStartingInventoryEcs'",
        "export * from './server/authority/OriginalInventoryRecipeContent'",
        "export * from './server/authority/OriginalItemBirthTerrain'",
        "export * from './server/trade/OriginalInventoryGrid'",
        "export {default as InventoryOwnership} from './server/authority/InventoryOwnership'",
        "export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions'",
        "export {default as AuthorityGold} from './server/authority/AuthorityGold'",
        "export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle'",
        "export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths'",
        "export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths'",
        "export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer'",
        "export {initializeOriginalBirthPrototypes} from './server/authority/OriginalInventoryRecipePrototypes'",
        "export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement'",
        "export {default as AuthorityScripts} from './server/authority/AuthorityScripts'",
        "export {assertAuthoritySourceCastingActorGoalsExcluded} from './server/authority/AuthorityOriginalSpellCasting'",
        "export {assertAuthoritySourceActorEffectTargetsExcluded} from './server/authority/AuthorityEyeCandyPool'",
        "export {default as GoalEngine} from './server/authority/OriginalSpellGoalEngine'",
        "export {readAuthorityOriginalNpcRunGoalSlot} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs,readAuthorityOriginalNpcRunInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {stageAuthorityOriginalAnimationClock,drainAuthorityOriginalAnimationScheduler,prepareAuthorityOriginalAnimationFinalizedWorld,stepAuthorityOriginalAnimationEvent,readAuthorityOriginalAnimationView,requestAuthorityOriginalNpcAgendaMove} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {default as SpatialJournal} from './server/authority/AuthoritySpatialJournal'",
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
        "export {default as RunQueue,inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunQueueStatus,readAuthorityOriginalNpcRunPumpCell,captureAuthorityOriginalNpcRunMotionCapsule,assertAuthorityOriginalNpcRunMotionCapsule,readAuthorityOriginalNpcRunMotionIntrinsics,requestAuthorityOriginalNpcRunQueue,stepAuthorityOriginalNpcRunQueue,requestAuthorityOriginalNpcRunShared,stepAuthorityOriginalNpcRunSharedEvent} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {assertAuthorityOriginalNpcRunQueueWorld,accountAuthorityOriginalNpcRun,readAuthorityOriginalNpcRunCasting} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {assertAuthorityOriginalNpcMotionRunQueueBindings} from './server/authority/AuthorityOriginalNpcMotion'",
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
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const resourceRoot = 'Critter/Human/Male/Villager/None/Unarmed'
/** Two real palette blocks; palette1 is not renumbered to0. */
function art(fps: number, count = 3, flags = 2): Buffer {
  const frames = count * 8,
    head = 132 + 2048,
    raw = Buffer.alloc(head + frames * 28 + frames * 4)
  raw.writeUInt32LE(flags, 0)
  raw.writeUInt32LE(fps, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(1, 12)
  raw.writeUInt32LE(1, 16)
  raw.writeInt32LE(count, 32)
  raw.writeUInt32LE(0x00112233, 132 + 17 * 4)
  raw.writeUInt32LE(0x00332211, 132 + 1024 + 17 * 4)
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < count; frame++) {
      const ordinal = rotation * count + frame,
        at = head + ordinal * 28,
        delta = (
          [
            [0, -6],
            [10, -5],
            [10, 1],
            [10, 5],
            [0, 6],
            [-10, 5],
            [-10, -1],
            [-10, -5],
          ] as const
        )[rotation]!
      raw.writeUInt32LE(2, at)
      raw.writeUInt32LE(2, at + 4)
      raw.writeUInt32LE(4, at + 8)
      raw.writeInt32LE(1, at + 12)
      raw.writeInt32LE(2, at + 16)
      raw.writeInt32LE(delta[0], at + 20)
      raw.writeInt32LE(delta[1], at + 24)
      raw.fill(17, head + frames * 28 + ordinal * 4, head + frames * 28 + (ordinal + 1) * 4)
    }
  return raw
}
async function fixture(
  t: import('node:test').TestContext,
  badPalette = false,
  planner = false,
  standing = false,
  scene = false,
) {
  const cleanup: (() => unknown)[] = [],
    box: any = {},
    f = await createOriginalNpcRouteWorld(
      {
        after(close: () => unknown) {
          cleanup.push(close)
        },
      } as import('node:test').TestContext,
      api,
      {
        deferBackend: true,
        sourcePool: false,
        sourceBlitScale: 100,
        motionOccupancy: true,
        ...(scene ? { routeObjects: true } : {}),
        ...(planner ? { npcInventory: true, plannerFire: true } : {}),
        sourceOffset: (actor: any) =>
          box.motion ? api.NpcMotion.prototype.sourceOffset.call(box.motion, actor) : null,
      },
    ),
    root = path.resolve(__dirname, '../../..'),
    parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'npc-motion-world-'))
  const prior = Reflect.get(globalThis, 'AGate')
  Reflect.set(globalThis, 'AGate', {
    getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)),
  })
  t.after(async () => {
    box.route?.dispose()
    box.planner?.dispose()
    box.world?.dispose()
    if (!box.world) {
      box.motion?.dispose()
      box.inputs?.dispose()
    }
    box.content?.dispose()
    box.reader?.dispose()
    for (const close of cleanup.reverse()) await close()
    await fs.rm(directory, { recursive: true, force: true })
    if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', prior)
  })
  const loader = new api.AssetLoader()
  f.manager.gameEngine.assetLoader = loader
  const files = new Map<string, Buffer>(f.sceneArtFiles),
    put = (name: string, raw: Uint8Array | string) => {
      const value = Buffer.from(raw)
      files.set(name, value)
      return { path: name, sha256: hash(value) }
    },
    missing = Buffer.alloc(332),
    clips: any = {}
  // The official resolver's Human/Male missing-art body mask admits Villager1.
  missing.writeUInt32LE(0x37e1, 8)
  const missingArt = { ...put('source/OriginalNpcMotion/missing.dat', missing), sourceEntry: 'art/missing.dat' }
  const contentRequests: readonly (readonly [string, number, string])[] = [
    ['walk', 17, 'b'],
    ['run', 20, 'g'],
    ...(standing ? [['standing', 6, 'a'] as const] : []),
  ]
  for (const [gait, fps, code] of contentRequests) {
    const sourceEntry = 'art/critter/hmm/hmmv1xa' + code + '.ART',
      resource = resourceRoot + '/' + (gait === 'walk' ? 'Walk' : gait === 'run' ? 'Run' : 'Stand'),
      raw = gait === 'standing' ? art(fps, 1, 0) : art(fps),
      built = buildArtAtlases(raw, sourceEntry, resource),
      sheets = built.sheets.filter(sheet => sheet.paletteSlot === 1)
    clips[gait] = {
      source: { ...put('source/OriginalNpcMotion/hmmv1xa' + code + '.ART', raw), sourceEntry },
      meta: put('Gfx/2D/' + resource + '/Meta.json', JSON.stringify(built.meta)),
      stages: sheets.map(sheet => ({
        rotation: directions.indexOf(sheet.direction),
        stage: put('Gfx/2D/' + resource + '/1/' + sheet.direction + '/Stage.json', JSON.stringify(sheet.stage)),
        texture: put('Gfx/2D/' + resource + '/1/' + sheet.direction + '/Sprite.png', sheet.png),
      })),
    }
  }
  const owner = f.lightContent.owners.find((row: any) => row.sourcePath === f.lukan.sourcePath),
    document = {
      format: 'openarcanum-original-npc-motion',
      version: 1,
      profile: 'selected-source-npc17106-walk-run-content-v1',
      actors: [
        {
          actorId: f.lukan.sourcePath,
          sourceSha256: owner.envelope.record.sourceSha256,
          prototypeSha256: owner.envelope.prototype.sourceSha256,
          missingArt,
          clips,
        },
      ],
    }
  if (badPalette)
    document.actors[0]!.clips.walk.stages[0].stage.path = document.actors[0]!.clips.walk.stages[0].stage.path.replace(
      '/1/',
      '/0/',
    )
  put('rules/OriginalNpcMotion.json', JSON.stringify(document))
  for (const [name, raw] of files) {
    const target = path.join(directory, name)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, raw)
  }
  const capture = api.captureContentIdentity(loader, { dataPath: directory }),
    reader = (box.reader = api.captureOriginalNpcMotionContentReader(capture, loader)),
    options = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      actor: f.lukan,
      scripts: f.scripts,
      catalog: f.source.value,
      reader,
      lightContent: f.lightContent,
    },
    load = async () => (box.content = await api.loadOriginalNpcMotionContent(options))
  const bind = async () => {
    const content = await load(),
      inputs = (box.inputs = new api.NpcInputs({
        manager: f.manager,
        map: f.map,
        player: f.player,
        scripts: f.scripts,
        resources: f.resources,
        ownership: f.ownership,
        catalog: f.source.value,
        groundSources: f.sources,
        actorIds: [f.lukan.sourcePath],
      })),
      motion = (box.motion = new api.NpcMotion({
        manager: f.manager,
        maps: f.maps,
        map: f.map,
        player: f.player,
        actor: f.lukan,
        scripts: f.scripts,
        resources: f.resources,
        references: f.references,
        lights: f.lights,
        catalog: f.source.value,
        inputs,
        content,
      })),
      { currentAid: _aid, modifiers: _modifiers, overlayPool: _pool, ...worldOptions } = f.backendOptions,
      world = (box.world = new api.SourceWorld({
        ...worldOptions,
        references: f.references,
        progression: f.progression,
        campaign: f.campaign,
        content: f.content,
        epoch: () => 1,
      }))
    world.bindNpcMotion(motion, inputs, f.lukan)
    // Also prove the public genuine CurrentAid reader directly; this is the
    // SAME owner/actor as SourceWorld's internally bound CurrentAid delegate.
    f.aid.bindNpcMotion(motion, f.lukan, f.references)
    const services = await createSourceIdleSpellServices(api, t, { ...f, world })
    world.bindSourceCasting(services.casting)
    capture.finish(f.map.id)
    return { content, inputs, motion, world, services }
  }
  return { ...f, loader, capture, reader, document, files, options, load, bind, box }
}

function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

const native = (x: number, y: number) => ({ low: y, high: x })
async function queueFixture(t: import('node:test').TestContext, bind = true) {
  const f = await fixture(t, false, true, true),
    bound = await f.bind(),
    planner = (f.box.planner = new api.PlannerInputs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      actor: f.lukan,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      inputs: bound.inputs,
      catalog: f.source.value,
      groundSources: f.sources,
    })),
    portals = new api.PortalActions({
      map: f.map,
      doors: f.doors,
      scripts: f.scripts,
      ownership: f.ownership,
      social: f.social,
      calendar: null,
      packets: new Map(),
      noncombat() {
        throw Error('unreached Portal Use in Queue owner fixture')
      },
    }),
    options = {
      manager: f.manager,
      maps: f.maps,
      map: f.map,
      player: f.player,
      actor: f.lukan,
      scripts: f.scripts,
      resources: f.resources,
      references: f.references,
      ground: f.order,
      sources: f.sources,
      world: bound.world,
      inputs: bound.inputs,
      planner,
      motion: bound.motion,
      terrain: f.routeTerrain,
      portals,
      doors: f.doors,
      ownership: f.ownership,
      social: f.social,
      catalog: f.source.value,
    },
    route = (f.box.route = new api.RouteWorld(options)),
    queueOptions = { ...options, route },
    queue = bind ? bound.world.bindNpcRunQueue(queueOptions) : null,
    spatial = new api.SpatialJournal({ manager: f.manager, maps: f.maps, references: f.references, order: f.order }),
    wordPool = bound.world.pool
  let fault = false,
    omitted = false,
    last: any = null
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    if (omitted) return undefined
    const bundle = bound.world.prepareNpcQueuedFinalizedWorld(draft)
    last = bundle ?? null
    const parts: any[] = bundle ? [bundle.queue, bundle.route, bundle.motion].filter(Boolean) : []
    // The actual native word write owns its real same-reference light prefix.
    // Join the same Queue -> Route -> Motion -> Ground -> Light -> Pool order
    // as the Server, rather than omitting the reached derived finalizer.
    if (bundle?.motion && f.lights.hasOverlayLightOperations(draft)) {
      if (bundle.motion.movementOperations.length) parts.push(spatial.prepareMoves(bundle.motion.movementOperations))
      const operations = bundle.motion.lightOperations.map((operation: any) => {
        if (operation.kind === 'offset') return { kind: 'offset', actor: operation.actor, offset: operation.offset }
        if (operation.kind === 'move')
          return {
            kind: 'move',
            actor: operation.actor,
            mapId: operation.mapId,
            location: operation.location,
            offset: operation.offset,
          }
        throw Error('owned Queue native frame cannot provide a non-motion light operation')
      })
      parts.push(
        f.lights.prepareSourceFrame({ references: f.references, registry: f.manager.entities, draft, operations }),
      )
      const words = wordPool.prepareFinalizedWorld(draft)
      if (words) parts.push(words)
    }
    // Physical/Route preparation may still require the genuine candidate clock.
    // Seal Core last, then install it first and publish it last.
    const core = api.prepareAuthorityOriginalAnimationFinalizedWorld(bound.world, draft),
      joined: any[] = [...(core ? [core] : []), ...parts]
    if (fault)
      joined.push({
        preflightApply() {},
        apply() {
          throw Error('late actual Queue common fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    return joined.length ? api.prepareAuthorityWorldCommit(joined) : undefined
  }
  return {
    ...f,
    ...bound,
    planner,
    portals,
    route,
    queueOptions,
    queue,
    prepareClock: (elapsed: number) =>
      f.engine.prepareAdvance(elapsed, undefined, (draft: any) => {
        api.stageAuthorityOriginalAnimationClock(bound.world, elapsed, false, draft)
      }),
    common: () => api.readAuthorityOriginalAnimationView(bound.world),
    drain: () => api.drainAuthorityOriginalAnimationScheduler(bound.world),
    step: (draft: any) => api.stepAuthorityOriginalAnimationEvent(bound.world, draft),
    fault(value = true) {
      fault = value
    },
    omitFinalizer(value = true) {
      omitted = value
    },
    lastBundle() {
      return last
    },
  }
}
const inspect = (f: any) => api.inspectAuthorityOriginalNpcRunQueue(f.queue)
const queueStatus = (f: any) => api.readAuthorityOriginalNpcRunQueueStatus(f.queue, f.world)
function inactive(f: any, draft: any) {
  const result = api.stepAuthorityOriginalNpcRunSharedEvent(f.queue, draft)
  assert.deepEqual(result, { status: 'inactive', operation: null })
}
/** Accept real Source time only between native events. A retained process keeps
 * its actual in-flight event/time; no test supplies a key or dispatch clock. */
function prepareRunBoundary(f: any): void {
  let view = f.common()
  if (view.phase === 'pumping') {
    if (view.inFlight || (view.main[0] && view.main[0].dueNative <= view.clockNative)) return
    assert.deepEqual(
      f.drain(),
      { operations: 0, events: 0 },
      'only an event-empty pump is closed before accepting more actual time',
    )
    view = f.common()
  }
  assert.equal(view.phase, 'idle')
  const state = inspect(f).state
  assert.equal(state.active, true, 'a real active Run must own the next event')
  const elapsed = Math.max(5, Math.ceil((state.dueAnimationMs - view.clockNative) / 8))
  assert.equal(elapsed <= 250, true, 'the fixture advances one existing bounded Source clock interval')
  commit(f.prepareClock(elapsed))
  const accepted = f.common()
  assert.equal(accepted.phase, 'pumping')
  assert.equal(
    accepted.main[0]?.dueNative <= accepted.clockNative,
    true,
    'actual World time makes its retained MAIN head due',
  )
}
function stepRunBoundary(f: any, draft: any): void {
  assert.equal(f.step(draft)?.lane, 'run', 'World selects the genuine Run head/continuation')
}
function assertQueueOnly(bundle: any) {
  assert.equal(!!bundle, true)
  assert.equal(!!bundle.queue, true)
  assert.equal(bundle.route, undefined)
  assert.equal(bundle.motion, undefined)
}

test('genuine World constructs and retains one cold200 Queue over acquired source membership', async t => {
  const f = await queueFixture(t),
    rows = f.order.queryLoadedRows({ mapId: f.map.id, location: [84163, 90219] }, 0x1800c, 3),
    before = inspect(f)
  assert.equal(f.map instanceof api.GameMap, true)
  assert.equal(f.map.getSector(1315, 1409) instanceof api.Sector, true)
  assert.equal(f.editor.profile, 'authority-editor-acquired-spatial-order-v1')
  assert.deepEqual(
    rows.map((row: any) => f.references.resolve(row.handle).entity.sourcePath),
    [f.lukan.sourcePath, f.player.sourcePath],
  )
  assert.equal(f.queue instanceof api.RunQueue, true)
  assert.deepEqual([f.common().phase, f.common().cells.length, f.common().physicalScratch.length], ['idle', 0, 216])
  assert.throws(
    () =>
      f.prepare((draft: any) => api.requestAuthorityOriginalNpcRunQueue(f.queue, native(84165, 90219), 3, 0, draft)),
    /bound Queue requires genuine shared request/,
  )
  assert.throws(
    () => f.prepare((draft: any) => api.stepAuthorityOriginalNpcRunQueue(f.queue, 0, 'current', draft)),
    /bound Queue requires actual shared selection/,
  )
  api.assertAuthorityOriginalNpcRunQueueWorld(f.world, f.queue, f.queueOptions, null, 'live')
  const capsule = api.captureAuthorityOriginalNpcRunMotionCapsule(f.queue, f.motion, f.world),
    provider = api.readAuthorityOriginalNpcRunMotionIntrinsics()
  api.assertAuthorityOriginalNpcRunMotionCapsule(f.queue, capsule, f.motion, f.world, provider)
  api.assertAuthorityOriginalNpcMotionRunQueueBindings(f.motion, f.queue, capsule, provider)
  assert.equal(api.captureAuthorityOriginalNpcRunMotionCapsule(f.queue, f.motion, f.world) === capsule, true)
  assert.deepEqual(before, {
    state: {
      actorId: f.lukan.sourcePath,
      active: false,
      flags: 0,
      currentState: 0,
      frames: [],
      path: {
        flags: 1,
        capacity: 200,
        index: 0,
        count: 0,
        maximumSteps: 0,
        maximumLimit: 0,
        ownerDepth: 0,
        from: { low: 0, high: 0 },
        target: { low: 0, high: 0 },
        directions: Array<number>(200).fill(0),
      },
      extraTarget: null,
      frameIntervalMs: 0,
      dueAnimationMs: 0,
      process: null,
    },
    partialCount: 0,
    pending: false,
  })
  assert.deepEqual(queueStatus(f), {
    initialized: true,
    active: false,
    processing: false,
    pending: false,
    dueAnimationMs: 0,
    goals: [],
  })
  assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], [84163, 90219])
  assert.equal(f.motion.sourcePose().animation, null)
})

test('retained genuine capsule and intrinsic identities reject copies, foreign Motion and a second Queue', async t => {
  const f = await queueFixture(t),
    capsule = api.captureAuthorityOriginalNpcRunMotionCapsule(f.queue, f.motion, f.world),
    provider = api.readAuthorityOriginalNpcRunMotionIntrinsics(),
    otherMotion = new api.NpcMotion({
      manager: f.manager,
      maps: f.maps,
      map: f.map,
      player: f.player,
      actor: f.lukan,
      scripts: f.scripts,
      resources: f.resources,
      references: f.references,
      lights: f.lights,
      catalog: f.source.value,
      inputs: f.inputs,
      content: f.content,
    }),
    second = new api.RunQueue(f.queueOptions)
  try {
    assert.throws(
      () => api.assertAuthorityOriginalNpcRunMotionCapsule(f.queue, Object.freeze({}), f.motion, f.world, provider),
      /capsule/,
    )
    assert.throws(
      () =>
        api.assertAuthorityOriginalNpcRunMotionCapsule(
          f.queue,
          Object.freeze({ ...capsule }),
          f.motion,
          f.world,
          provider,
        ),
      /capsule/,
    )
    assert.throws(
      () =>
        api.assertAuthorityOriginalNpcRunMotionCapsule(
          f.queue,
          capsule,
          f.motion,
          f.world,
          Object.freeze({ ...provider }),
        ),
      /intrinsic|capsule/,
    )
    assert.throws(
      () => api.assertAuthorityOriginalNpcRunMotionCapsule(f.queue, capsule, otherMotion, f.world, provider),
      /capsule/,
    )
    assert.throws(
      () => api.assertAuthorityOriginalNpcMotionRunQueueBindings(otherMotion, f.queue, capsule, provider),
      /binding/,
    )
    assert.throws(
      () => api.assertAuthorityOriginalNpcRunQueueWorld(f.world, second, f.queueOptions, null, 'live'),
      /not owned/,
    )
    assert.throws(() => second.initialize(), /one-use private Motion capsule/)
    assert.throws(() => f.world.bindNpcRunQueue(f.queueOptions), /movement actor already has its one Queue payload/)
    api.assertAuthorityOriginalNpcRunMotionCapsule(f.queue, capsule, f.motion, f.world, provider)
    assert.equal(queueStatus(f).pending, false)
  } finally {
    second.dispose()
    otherMotion.dispose()
  }
})

test('owned inactive accounting admits and debits without touching actor resources or saved RNG', async t => {
  const f = await queueFixture(t),
    before = inspect(f),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot(),
    foreign = new api.RunQueue(f.queueOptions)
  try {
    commit(
      f.prepare((draft: any) => {
        for (const operation of ['admit', 'debit'])
          for (const cost of [1, 2])
            assert.equal(
              api.accountAuthorityOriginalNpcRun(f.world, f.queue, f.queueOptions, draft, operation, cost),
              1,
            )
        assert.equal(api.accountAuthorityOriginalNpcRun(f.world, f.queue, f.queueOptions, draft, 'stop', 0), 1)
        assert.throws(
          () => api.accountAuthorityOriginalNpcRun(f.world, foreign, f.queueOptions, draft, 'admit', 1),
          /not owned/,
        )
        assert.throws(
          () =>
            api.accountAuthorityOriginalNpcRun(
              f.world,
              f.queue,
              { ...f.queueOptions, actor: f.player },
              draft,
              'debit',
              2,
            ),
          /foreign NPC run supplier/,
        )
        assert.throws(
          () => api.accountAuthorityOriginalNpcRun(f.world, f.queue, f.queueOptions, draft, 'debit', 0),
          /accounting cost/,
        )
      }),
    )
    assert.deepEqual(inspect(f), before)
    assert.deepEqual(f.resources.snapshot(), resources)
    assert.deepEqual(f.engine.snapshot(), scripts)
  } finally {
    foreign.dispose()
  }
})

test('retained Queue checkpoints and malformed restoration preserve its private state', async t => {
  const f = await queueFixture(t),
    before = inspect(f),
    scripts = f.engine.snapshot(),
    resourceEpoch = f.resources.publicView().epoch
  const motion = f.world.npcMotionCheckpointSnapshot(),
    queue = f.world.npcRunCheckpointSnapshot()
  assert.equal(motion.profile, 'selected-source-npc17106-queued-motion-checkpoint-v1')
  assert.deepEqual(JSON.parse(JSON.stringify(queue.state)), before.state)
  assert.equal(f.world.pcMotionCheckpointSnapshot(), null)
  const overlay = f.world.snapshot()
  assert.equal(overlay.version, 2)
  assert.equal(overlay.profile, 'source-overlay-current-words-v2')
  assert.throws(() => f.world.prepareRestore(null, {}))
  assert.throws(() => f.world.prepareRegistration({}), /genuine prepared registry context required/)
  assert.deepEqual(inspect(f), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.equal(f.resources.publicView().epoch, resourceEpoch)
})

test('genuine retained writer exclusion admits the actual initial Lukan request and retains its generation', async t => {
  const f = await queueFixture(t),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot(),
    word = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan),
    pose = f.motion.sourcePose(),
    read = () => api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null)
  assert.equal(read().generation, 0)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft), true)
      const slot = api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, draft)
      assert.equal(slot.generation, 0)
      assert.equal(slot.candidateGeneration, 1)
      assert.equal(slot.active, true)
    }),
  )
  const acquired = read(),
    common = f.common(),
    actual = common.cells[0]
  assert.equal(acquired.generation, 1)
  assert.equal(acquired.slot, 0, 'the actual common first-free cell is zero in this empty writer fixture')
  assert.deepEqual([actual.slot, actual.lane, actual.subject], [acquired.slot, 'run', f.lukan.sourcePath])
  assert.deepEqual(
    [acquired.commonCell.generation, acquired.commonCell.allocationSerial],
    [actual.generation, actual.allocationSerial],
  )
  assert.equal(inspect(f).state.frames[0].goal, 0x37)
  assert.deepEqual(inspect(f).state.frames[0].target, native(84165, 90219))
  assert.equal(inspect(f).state.dueAnimationMs, 5)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcRunShared(f.queue, native(84166, 90219), 3, draft), true)
    }),
  )
  assert.equal(read().generation, 1, 'retarget retains the acquired slot generation')
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.resources.snapshot(), resources)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
  assert.deepEqual(f.motion.sourcePose(), pose)
})

test('inactive Queue step requires its genuine common finalizer and supports prepared discard and publication', async t => {
  const f = await queueFixture(t),
    before = inspect(f),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot()
  f.omitFinalizer()
  const missing = f.prepare((draft: any) => {
    inactive(f, draft)
  })
  assert.throws(() => missing.commit(), /Queue common finalizer was omitted/)
  assert.deepEqual(inspect(f), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  f.omitFinalizer(false)
  const prepared = f.prepare((draft: any) => {
    inactive(f, draft)
  })
  assertQueueOnly(f.lastBundle())
  assert.equal(queueStatus(f).pending, true)
  assert.throws(() => inspect(f), /transaction is outstanding/)
  prepared.rollback()
  assert.deepEqual(inspect(f), before)
  const installed = f.prepare((draft: any) => {
    inactive(f, draft)
  })
  assertQueueOnly(f.lastBundle())
  installed.commit()
  assert.equal(queueStatus(f).pending, true)
  assert.throws(() => inspect(f), /transaction is outstanding/)
  installed.flushEffects()
  assert.equal(installed.publicationErrors.length, 0)
  assert.deepEqual(inspect(f), before)
  assert.deepEqual(f.resources.snapshot(), resources)
})

test('late common failure retains Queue quarantine until genuine outer Resource rewind then retries', async t => {
  const f = await queueFixture(t),
    before = inspect(f),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot(),
    prior = api.readAuthorityResourceActor(f.resources, f.npc),
    refs = f.references.allocationRevision()
  assert.equal(prior.maxHitPoints - prior.hitPoints, 3, 'the actual byte-backed Gnome starts with HP damage3')
  let observed = false
  f.fault()
  const tx = f.prepare((draft: any) => {
    f.resources.healHp(f.npc.sourcePath, 3, draft)
    // Resource enlists first, this observer second, Queue guard third. Common
    // rollback/discard runs before the observer and before Resource rewind.
    draft.enlist({
      apply() {},
      preflightRollback() {},
      rollback() {
        assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).hitPoints, prior.maxHitPoints)
        assert.equal(queueStatus(f).pending, true)
        assert.throws(
          () => f.queue.dispose(),
          (error: unknown) => error instanceof Error && error.message.includes('finish Queue/outer rollback'),
        )
        assert.throws(() => inspect(f), /transaction is outstanding/)
        observed = true
      },
      publish() {},
      discard() {},
    })
    inactive(f, draft)
  })
  assertQueueOnly(f.lastBundle())
  assert.throws(() => tx.commit(), /late actual Queue common fault/)
  assert.equal(observed, true, 'actual common discard must not retire the Queue before Resource outer undo')
  assert.deepEqual(inspect(f), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.resources.snapshot(), resources)
  assert.equal(f.references.allocationRevision() === refs, true)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).hitPoints, prior.hitPoints)
  f.fault(false)
  commit(
    f.prepare((draft: any) => {
      inactive(f, draft)
    }),
  )
  assertQueueOnly(f.lastBundle())
  assert.deepEqual(inspect(f), before)
})

test('unbound genuine World owns no native Work and rejects an unretained genuine Queue', async t => {
  const f = await queueFixture(t, false),
    unretained = new api.RunQueue(f.queueOptions),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot()
  try {
    assert.throws(() => unretained.initialize(), /one-use private Motion capsule/)
    assert.throws(
      () => api.assertAuthorityOriginalNpcRunQueueWorld(f.world, unretained, f.queueOptions, null, 'live'),
      /not owned/,
    )
    commit(
      f.prepare((draft: any) => {
        assert.equal(f.world.prepareNpcQueuedFinalizedWorld(draft), undefined)
      }),
    )
    assert.equal(f.lastBundle(), null)
    assert.deepEqual(f.engine.snapshot(), scripts)
    assert.deepEqual(f.resources.snapshot(), resources)
    assert.equal(f.world.npcMotion === f.motion, true)
    assert.equal(f.world.npcMotionCheckpointSnapshot() !== null, true)
    // The rejection of *existing native Work* without Queue finalization is
    // static-only here: only actual private Queue callbacks mint physical step
    // tokens. This unbound World cannot authorize those callbacks.
    // This owned test does not fabricate Work or a private Source step token.
  } finally {
    unretained.dispose()
  }
})

test('genuine writer exclusion refuses controlled/effect actors and foreign Source tuples', async t => {
  const f = await queueFixture(t),
    expected = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      references: f.references,
      resources: f.resources,
    },
    words = {
      profile: 'selected-source-salve-current-words-v1',
      maps: f.maps,
      currentAid: f.aid,
      resources: f.resources,
      scripts: f.scripts,
      lights: f.lights,
    },
    pool = new api.EyeCandyPool({
      ...f.poolOptions,
      originalEmptyOverlays: f.lightContent,
      originalCurrentWords: words,
    })
  t.after(() => pool.clear())
  api.assertAuthoritySourceCastingActorGoalsExcluded(f.services.casting, f.world.backend, expected, f.lukan)
  api.assertAuthoritySourceActorEffectTargetsExcluded(pool, f.map, words, f.lukan)
  assert.throws(
    () => api.assertAuthoritySourceCastingActorGoalsExcluded(f.services.casting, f.world.backend, expected, f.player),
    /not excluded/,
  )
  assert.throws(
    () =>
      api.assertAuthoritySourceCastingActorGoalsExcluded(
        f.services.casting,
        f.world.backend,
        { ...expected, resources: {} },
        f.lukan,
      ),
    /another Source tuple/,
  )
  assert.throws(
    () => api.assertAuthoritySourceActorEffectTargetsExcluded(pool, f.map, words, f.npc),
    /actual Source effect target/,
  )
  assert.throws(
    () =>
      api.assertAuthoritySourceCastingActorGoalsExcluded(
        Object.create(Object.getPrototypeOf(f.services.casting)),
        f.world.backend,
        expected,
        f.lukan,
      ),
    TypeError,
  )
  pool.clear()
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null).generation, 0)
})
test('actual initial request generation and writer proof rewind after late common failure before retry', async t => {
  const f = await queueFixture(t),
    before = inspect(f),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot()
  f.fault()
  const tx = f.prepare((draft: any) => {
    assert.equal(api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft), true)
  })
  assert.throws(() => tx.commit(), /late actual Queue common fault/)
  assert.deepEqual(inspect(f), before)
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null).generation, 0)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.resources.snapshot(), resources)
  f.fault(false)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft), true)
    }),
  )
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null).generation, 1)
})

test('actual nonempty goal cells are checked by subject rather than fixed goal kind alone', async t => {
  const f = await queueFixture(t),
    parent = f.references.handleFor(f.player),
    excluded = f.references.handleFor(f.lukan),
    target = f.references.handleFor(f.npc),
    nil = { low: 0, high: 0 },
    engine = new api.GoalEngine(f.services.goals),
    foreign = new api.GoalEngine(f.services.goals),
    captures: any[] = []
  assert.ok(parent && excluded && target)
  // Pure GoalEngine fixture only: actual genuine saved-reference captures,
  // no Source step/goal token or positive Source runtime host is manufactured.
  const start = (owner: any, self: any) => {
    const batch = f.references.prepareCaptures(
      [self, target, nil, nil, nil].map(handle => ({ handle, previousSaved: new Uint8Array(40) })),
    )
    captures.push(batch)
    const tx = owner.prepareStart(
      { objects: batch.references, spellRunId: 7, capturedTargetLocation: nil },
      { validate() {} },
    )
    tx.preflightApply()
    tx.apply()
    tx.publish()
    tx.discard()
  }
  try {
    start(engine, parent)
    engine.assertActorSubjectExcluded(f.services.goals, parent, excluded)
    assert.throws(() => engine.assertActorSubjectExcluded(f.services.goals, parent, parent), /not excluded/)
    start(foreign, excluded)
    assert.throws(
      () => foreign.assertActorSubjectExcluded(f.services.goals, parent, excluded),
      /actual goal subject escaped/,
    )
    assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null).generation, 0)
  } finally {
    engine.dispose()
    foreign.dispose()
    for (const batch of captures) f.references.discardCaptures(batch)
  }
})

test('native placement fence rejects copied Prepared values and forged tokens before physical writes', async t => {
  const f = await queueFixture(t),
    before = [f.lukan.base.location.x, f.lukan.base.location.y],
    beforeOffset = [...f.motion.sourceOffset(f.lukan)],
    prepared = api.preparePartyPlacement([
      { entity: f.lukan, destination: f.map, position: [84164, 90219], sourceOffset: beforeOffset },
    ])
  assert.throws(
    () => api.applyPartyPlacementWithOriginalNpcPlanningFence({ ...prepared }, {}),
    /Genuine prepared party placement required/,
  )
  assert.throws(
    () => api.assertAuthorityOriginalNpcMotionPlanningInstallFence({}),
    /foreign or expired planning install fence/,
  )
  assert.throws(
    () => api.applyPartyPlacementWithOriginalNpcPlanningFence(prepared, {}),
    /foreign or expired planning install fence/,
  )
  assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], before)
  assert.deepEqual(f.motion.sourceOffset(f.lukan), beforeOffset)
  assert.equal(f.map.getTile(...before).Npc[f.lukan.id] === f.lukan, true)
})

test('actual private Queue callback enters the genuine Motion install fence and late common undo restores its image', async t => {
  const f = await queueFixture(t),
    expected = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      actor: f.lukan,
      scripts: f.scripts,
      resources: f.resources,
      references: f.references,
      inputs: f.inputs,
    }
  commit(
    f.prepare((draft: any) => {
      api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft)
    }),
  )
  const original = f.engine.host.prepareFinalizedWorld
  let cap: any,
    draftRef: any,
    observed = false,
    fail = true,
    found = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const common = original(draft)
    if (!f.lastBundle()?.motion || !fail) return common
    return api.prepareAuthorityWorldCommit([
      common,
      {
        preflightApply() {
          api.assertAuthorityOriginalNpcMotionPlanningState(cap, f.motion, draft, 'pre-motion')
        },
        apply() {
          observed = true
          assert.throws(
            () => api.assertAuthorityOriginalNpcMotionPlanningState(cap, f.motion, draft, 'pre-motion'),
            /private prefix changed/,
          )
          throw Error('late actual Queue planning fence undo')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      },
    ])
  }
  try {
    for (let boundary = 0; boundary < 32; boundary++) {
      prepareRunBoundary(f)
      const prior = inspect(f),
        word = f.motion.sourceCurrentAid(f.lukan),
        offset = [...f.motion.sourceOffset(f.lukan)]
      const tx = f.prepare((draft: any) => {
        draftRef = draft
        cap = api.captureAuthorityOriginalNpcMotionPlanningState(f.motion, expected, draft)
        stepRunBoundary(f, draft)
      })
      if (!f.lastBundle()?.motion) {
        commit(tx)
        cap.dispose()
        cap = null
        continue
      }
      found = true
      assert.throws(() => tx.commit(), /late actual Queue planning fence undo/)
      assert.equal(observed, true)
      api.assertAuthorityOriginalNpcMotionPlanningState(cap, f.motion, draftRef, 'outer-undo')
      assert.deepEqual(inspect(f), prior)
      assert.equal(f.motion.sourceCurrentAid(f.lukan), word)
      assert.deepEqual(f.motion.sourceOffset(f.lukan), offset)
      cap.dispose()
      cap = null
      fail = false
      const retry = f.prepare((draft: any) => {
        cap = api.captureAuthorityOriginalNpcMotionPlanningState(f.motion, expected, draft)
        stepRunBoundary(f, draft)
      })
      commit(retry)
      cap.dispose()
      cap = null
      assert.equal(!!f.lastBundle()?.motion, true)
      break
    }
    assert.equal(
      found,
      true,
      'a bounded genuine ordinary route reaches its first physical callback without fake Work/step injection',
    )
  } finally {
    cap?.dispose()
    f.engine.host.prepareFinalizedWorld = original
  }
})

/** Observe only readStep's public detached projection, not Queue/kernel clones. */
function isNativeStepProjection(value: unknown): value is Record<string, any> {
  if (value === null || typeof value !== 'object') return false
  const keys = [
      'actorId',
      'depth',
      'slotFlags',
      'spellFlags',
      'path',
      'frame',
      'extraTarget',
      'frameIntervalMs',
      'process',
    ],
    own = Reflect.ownKeys(value)
  return (
    own.length === keys.length &&
    keys.every(key => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      return !!descriptor && Object.hasOwn(descriptor, 'value')
    })
  )
}

test('real native gait begin clones one detached Step view while effort and adjacency retain fresh private guards', async t => {
  const f = await queueFixture(t),
    descriptor = Object.getOwnPropertyDescriptor(globalThis, 'structuredClone')!,
    original = globalThis.structuredClone
  commit(
    f.prepare((draft: any) => {
      api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft)
    }),
  )
  let projections: { goal: number; slotFlags: number; pathCapacity: number; hasProcess: boolean }[] = [],
    began = false,
    physical = 0
  Object.defineProperty(globalThis, 'structuredClone', {
    ...descriptor,
    value: (value: any, options?: any) => {
      if (isNativeStepProjection(value))
        projections.push({
          goal: value.frame.goal,
          slotFlags: value.slotFlags,
          pathCapacity: value.path.directions.length,
          hasProcess: value.process !== null,
        })
      return original(value, options)
    },
  })
  try {
    for (let boundary = 0; boundary < 64; boundary++) {
      prepareRunBoundary(f)
      const beforeAnimation = (f.motion.sourceCurrentAid(f.lukan) >>> 6) & 31
      projections = []
      const tx = f.prepare((draft: any) => {
          stepRunBoundary(f, draft)
        }),
        motion = !!f.lastBundle()?.motion
      if (motion) {
        physical++
        assert.equal(
          projections.length,
          1,
          'one detached full projection belongs to the actual Motion entry; leaf guards do not project it again',
        )
        assert.equal(projections[0]!.pathCapacity, 200)
        assert.equal(projections[0]!.hasProcess, true)
      } else assert.equal(projections.length, 0, 'nonphysical boundaries do not manufacture a Motion view')
      commit(tx)
      const animation = (f.motion.sourceCurrentAid(f.lukan) >>> 6) & 31
      if (beforeAnimation === 0 && (animation === 1 || animation === 6)) {
        began = true
        assert.equal(motion, true)
        assert.equal(projections[0]!.goal, 5)
        assert.equal(
          projections[0]!.slotFlags & 0x20,
          0,
          'actual first moveBegin reaches both effort admission and native adjacent-location lookup',
        )
        break
      }
    }
    assert.equal(began, true, 'the bounded genuine ordinary Queue route reaches byte-backed Walk/Run begin')
    assert.equal(physical > 0, true)
  } finally {
    Object.defineProperty(globalThis, 'structuredClone', descriptor)
  }
})

test('a Source mutation inside the real Step projection callback is rejected and exact repair permits outer rollback and retry', async t => {
  const f = await queueFixture(t),
    descriptor = Object.getOwnPropertyDescriptor(globalThis, 'structuredClone')!,
    original = globalThis.structuredClone,
    off = Object.getOwnPropertyDescriptor(f.lukan, 'scriptOff')
  const restoreOff = () => {
    if (off) Object.defineProperty(f.lukan, 'scriptOff', off)
    else Reflect.deleteProperty(f.lukan, 'scriptOff')
  }
  commit(
    f.prepare((draft: any) => {
      api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft)
    }),
  )
  let armed = true,
    injected = false,
    rejected = false
  Object.defineProperty(globalThis, 'structuredClone', {
    ...descriptor,
    value: (value: any, options?: any) => {
      const cloned = original(value, options)
      if (armed && isNativeStepProjection(value) && value.frame.goal === 5 && (value.slotFlags & 0x20) === 0) {
        armed = false
        injected = true
        Object.defineProperty(f.lukan, 'scriptOff', {
          value: true,
          writable: true,
          configurable: true,
          enumerable: true,
        })
      }
      return cloned
    },
  })
  try {
    for (let boundary = 0; boundary < 64; boundary++) {
      prepareRunBoundary(f)
      const prior = inspect(f),
        scripts = f.engine.snapshot(),
        resources = f.resources.snapshot(),
        word = f.motion.sourceCurrentAid(f.lukan),
        offset = [...f.motion.sourceOffset(f.lukan)],
        location = [f.lukan.base.location.x, f.lukan.base.location.y],
        refs = f.references.allocationRevision()
      let tx: any, failure: unknown
      try {
        tx = f.prepare((draft: any) => {
          try {
            stepRunBoundary(f, draft)
          } catch (error) {
            restoreOff()
            throw error
          }
        })
      } catch (error) {
        failure = error
      }
      if (!injected) {
        assert.equal(failure, undefined)
        commit(tx)
        continue
      }
      restoreOff()
      rejected = true
      assert.equal(
        tx,
        undefined,
        'the actual guarded prepare rejects the callback mutation before a transaction can escape',
      )
      assert.equal(
        failure instanceof Error && failure.message.includes('source NPC is off or destroyed'),
        true,
        'fresh Source admission remains inside the actual leaf guard after full-view materialization',
      )
      assert.deepEqual(inspect(f), prior)
      assert.deepEqual(f.engine.snapshot(), scripts)
      assert.deepEqual(f.resources.snapshot(), resources)
      assert.equal(queueStatus(f).pending, false)
      assert.equal(f.references.allocationRevision() === refs, true)
      assert.equal(f.motion.sourceCurrentAid(f.lukan), word)
      assert.deepEqual(f.motion.sourceOffset(f.lukan), offset)
      assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], location)
      commit(
        f.prepare((draft: any) => {
          stepRunBoundary(f, draft)
        }),
      )
      assert.equal(!!f.lastBundle()?.motion, true)
      assert.equal([1, 6].includes((f.motion.sourceCurrentAid(f.lukan) >>> 6) & 31), true)
      break
    }
    assert.equal(
      rejected,
      true,
      'the genuine moveBegin callback was reached without forged Work/step/provider injection',
    )
  } finally {
    restoreOff()
    Object.defineProperty(globalThis, 'structuredClone', descriptor)
  }
})

test('finite genuine World goal7 request owns the actual common cell and retargets without enabling running or replacing native history', async t => {
  const f = await queueFixture(t),
    scriptBefore = f.engine.snapshot(),
    resourceBefore = f.resources.snapshot(),
    word = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan),
    pose = f.motion.sourcePose()
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcAgendaMove(f.world, f.lukan, native(84165, 90219), 1, draft), true)
    }),
  )
  const initial = inspect(f).state,
    pump = api.readAuthorityOriginalNpcRunPumpCell(f.queue),
    slot = api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null),
    common = f.common()
  assert.equal(initial.frames[0].goal, 7)
  assert.equal(initial.frames[0].opaque7, 1)
  assert.equal(initial.flags, 1, '4341C0 does not enable the native running bit')
  assert.deepEqual(initial.frames[0].target, native(84165, 90219))
  assert.equal(initial.dueAnimationMs, 5)
  assert.deepEqual(
    [common.cells.length, common.cells[0].slot, common.cells[0].lane, common.cells[0].subject],
    [1, slot.slot, 'run', f.lukan.sourcePath],
  )
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcAgendaMove(f.world, f.lukan, native(84166, 90219), 3, draft), true)
    }),
  )
  const retarget = inspect(f).state,
    sameSlot = api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null)
  assert.deepEqual(
    [retarget.frames[0].goal, retarget.frames[0].opaque7, retarget.dueAnimationMs, retarget.flags],
    [7, 1, 5, 1],
  )
  assert.equal(retarget.path.flags, initial.path.flags | 4)
  assert.deepEqual(retarget.frames[0].target, native(84166, 90219))
  assert.equal(sameSlot.commonCell.key, slot.commonCell.key)
  assert.equal(sameSlot.generation, slot.generation)
  assert.deepEqual(
    api.readAuthorityOriginalNpcRunPumpCell(f.queue),
    pump,
    'retarget creates no second native event or lifetime',
  )
  // A later real SCR74/434400 request may enable running while retaining the
  // compatible goal7 root and the original frame+40 value.
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcRunShared(f.queue, native(84167, 90219), 3, draft), true)
    }),
  )
  const runRetarget = inspect(f).state
  assert.deepEqual([runRetarget.frames[0].goal, runRetarget.frames[0].opaque7, runRetarget.dueAnimationMs], [7, 1, 5])
  assert.equal(runRetarget.flags & 0x40, 0x40)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
  assert.deepEqual(f.resources.snapshot(), resourceBefore)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
  assert.deepEqual(f.motion.sourcePose(), pose, 'request-only production does not move or rotate the actor')
})

test('genuine World goal7 preserves an existing Run55 root and rejects copied actors and unsupported operands before mutation', async t => {
  const f = await queueFixture(t)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft), true)
    }),
  )
  const before = inspect(f).state,
    pump = api.readAuthorityOriginalNpcRunPumpCell(f.queue),
    slot = api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcAgendaMove(f.world, f.lukan, native(84166, 90219), 1, draft), true)
    }),
  )
  const after = inspect(f).state
  assert.deepEqual(
    [after.frames[0].goal, after.frames[0].opaque7, after.flags, after.dueAnimationMs],
    [0x37, 3, before.flags, before.dueAnimationMs],
  )
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null).commonCell.key, slot.commonCell.key)
  assert.deepEqual(api.readAuthorityOriginalNpcRunPumpCell(f.queue), pump)
  const stable = inspect(f),
    core = f.common(),
    scripts = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare((draft: any) =>
        api.requestAuthorityOriginalNpcAgendaMove(f.world, Object.create(f.lukan), native(84167, 90219), 1, draft),
      ),
    /actual bound Source movement actor/,
  )
  assert.throws(
    () =>
      f.prepare((draft: any) =>
        api.requestAuthorityOriginalNpcAgendaMove(f.world, f.lukan, native(84167, 90219), 2, draft),
      ),
    /standpoint\/waypoint operand/,
  )
  assert.deepEqual(inspect(f), stable)
  assert.deepEqual(f.common(), core)
  assert.deepEqual(f.engine.snapshot(), scripts)
})

test('a late genuine goal7 common failure rewinds cell, scratch, event and Queue lifetime before retry', async t => {
  const f = await queueFixture(t),
    before = inspect(f),
    core = f.common(),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot(),
    pose = f.motion.sourcePose()
  f.fault()
  const tx = f.prepare((draft: any) => {
    assert.equal(api.requestAuthorityOriginalNpcAgendaMove(f.world, f.lukan, native(84165, 90219), 1, draft), true)
  })
  assert.throws(() => tx.commit(), /late actual Queue common fault/)
  assert.deepEqual(inspect(f), before)
  assert.deepEqual(f.common(), core)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.resources.snapshot(), resources)
  assert.deepEqual(f.motion.sourcePose(), pose)
  f.fault(false)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcAgendaMove(f.world, f.lukan, native(84165, 90219), 1, draft), true)
    }),
  )
  assert.equal(inspect(f).state.frames[0].goal, 7)
  assert.equal(inspect(f).state.flags, 1)
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null).generation, 1)
})

test('actual Run admission rechecks full carrying at native encumbrance after fresh flag admission and allocation', async t => {
  const f = await queueFixture(t),
    entry = f.ownership.ownedEntries(f.lukan.sourcePath)[0],
    item = f.ownership.itemView(entry.id).entity,
    parent = Object.getOwnPropertyDescriptor(item.item, 'parent'),
    descriptor = Object.getOwnPropertyDescriptor(globalThis, 'structuredClone')!,
    original = globalThis.structuredClone
  assert.ok(parent)
  const state = () =>
      hash(
        JSON.stringify({
          queue: inspect(f),
          core: f.common(),
          scripts: f.engine.snapshot(),
          resources: f.resources.snapshot(),
        }),
      ),
    before = state(),
    nativeFacts = api.readAuthorityOriginalNpcRunInputs(f.inputs, f.lukan),
    restore = () => Object.defineProperty(item.item, 'parent', parent)
  let injected = false
  // The real constructor clones its acquired physical path after admission,
  // before goalAdded -> host.encumbrance. This transparent callback observes
  // that existing seam and corrupts one actual carrying edge for the negative.
  Object.defineProperty(globalThis, 'structuredClone', {
    ...descriptor,
    value: (value: any, options?: any) => {
      const cloned = original(value, options)
      if (
        !injected &&
        value &&
        typeof value === 'object' &&
        Object.hasOwn(value, 'directions') &&
        Array.isArray(value.directions) &&
        value.directions.length === 200 &&
        value.capacity === 200
      ) {
        injected = true
        Object.defineProperty(item.item, 'parent', { ...parent, value: f.player.sourcePath })
      }
      return cloned
    },
  })
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          try {
            api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft)
          } catch (error) {
            restore()
            throw error
          }
        }),
      /Ownership content changed|Item content changed/,
    )
    assert.equal(
      injected,
      true,
      'the actual acquired-path constructor callback was reached after native flag admission',
    )
    restore()
    assert.equal(queueStatus(f).pending, false)
    assert.equal(state(), before, 'late carrying refusal rewinds actual Queue/Core/Script/Resource state')
    assert.deepEqual(api.readAuthorityOriginalNpcRunInputs(f.inputs, f.lukan), nativeFacts)
  } finally {
    restore()
    Object.defineProperty(globalThis, 'structuredClone', descriptor)
  }
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcRunShared(f.queue, native(84165, 90219), 3, draft), true)
    }),
  )
  assert.equal(inspect(f).state.active, true)
  assert.equal(inspect(f).state.flags & 0x40, 0x40, 'exact repair reaches the real carrying branch and enables running')
})

// Genuine retained World/Queue policy only. No Source frame is edited and this
// does not claim that a running native61 selected its row9 callback.
test('genuine owned inactive accounting accepts debit4 only and leaves native state unchanged through discard and commit', async t => {
  const f = await queueFixture(t),
    before = inspect(f),
    resources = f.resources.snapshot(),
    scripts = f.engine.snapshot(),
    allocation = f.references.allocationRevision(),
    registry = f.queueOptions.manager.entities,
    core = f.common(),
    unchanged = () => {
      assert.deepEqual(inspect(f), before)
      assert.deepEqual(f.resources.snapshot(), resources)
      assert.deepEqual(f.engine.snapshot(), scripts)
      assert.equal(
        f.references.allocationRevision() === allocation,
        true,
        'cost4 does not replace actual Reference allocations',
      )
      assert.equal(
        f.queueOptions.manager.entities === registry,
        true,
        'cost4 does not replace the actual Manager registry',
      )
      assert.deepEqual(f.common(), core)
    }
  const discarded = f.prepare((draft: any) => {
    assert.equal(api.accountAuthorityOriginalNpcRun(f.world, f.queue, f.queueOptions, draft, 'debit', 4), 1)
  })
  discarded.rollback()
  unchanged()
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.accountAuthorityOriginalNpcRun(f.world, f.queue, f.queueOptions, draft, 'debit', 4), 1)
      for (const operation of ['admit', 'stop'])
        assert.throws(
          () => api.accountAuthorityOriginalNpcRun(f.world, f.queue, f.queueOptions, draft, operation, 4),
          /invalid NPC accounting cost/,
        )
      for (const cost of [-1, 0, 3, 5, 0x100000000, Number.NaN])
        assert.throws(
          () => api.accountAuthorityOriginalNpcRun(f.world, f.queue, f.queueOptions, draft, 'debit', cost),
          /invalid NPC accounting cost/,
        )
    }),
  )
  unchanged()
})
