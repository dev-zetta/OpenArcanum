// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine loaded GameMap/Sector + native-byte Source bindings; World constructs its actual Queue.
// Actual restore through World-created Source generations, real Resource/Reference candidates and the shared Core; no SDK grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcCohortRouteWorld } =
  require('./fixtures/original-npc-cohort-route-world.cts') as import('./fixtures/original-npc-cohort-route-world.cts').OriginalNpcCohortRouteWorldFixtures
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
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        "export {requestAuthorityOriginalNpcRunShared,prepareAuthorityOriginalNpcPickupTarget,readAuthorityOriginalNpcPickupTargetForCapture,captureAuthorityOriginalNpcPickupRegistrationObjects,ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {default as AnimationPump,selectOriginalNpcAnimationDispatch} from './server/authority/AuthorityOriginalNpcAnimationPump'",
        "export {captureAuthorityOriginalEmptyRegistrationClock,assertAuthorityOriginalEmptyRegistrationClock,readAuthorityOriginalSpellCastingEmptyClock} from './server/authority/AuthorityOriginalSpellCasting'",
        "export {default as Calendar} from './server/authority/OriginalCalendar'",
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
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,readOriginalNpcMotionQueuedCheckpoint,snapshotAuthorityOriginalNpcQueuedMotion,prepareAuthorityOriginalNpcQueuedMotionRestore,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded,readAuthorityOriginalNpcActorPriority,matchesAuthorityOriginalNpcRunCapturedRouteRevision} from './server/authority/AuthorityOriginalSpellWorld'",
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
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Entity} from './shared/entity/Entity'",
        "export {default as Progression, LEVEL_EXPERIENCE} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {getFixedAllocationStructure,isFixedAllocationStructureIdentityCallbackFree} from './server/authority/AuthorityFixedAllocationStructure'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate,readAuthorityRuntimeReferenceCandidateSelectedMember,reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier,readAuthorityRuntimeReferenceRegistrationNativeMapInvocation,performAuthorityRuntimeReferenceRegistrationNativeMapInvocation,prepareAuthorityRuntimeReferenceRegistrationUniverse,withAuthorityRuntimeReferenceRegistrationUniverse,prepareAuthorityRuntimeReferenceCapturesCommit} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground,assertAuthoritySourceGroundPreparedRouteRead,readAuthoritySourceGroundPreparedRouteRollbackRevision} from './server/authority/AuthoritySourceGroundOrder'",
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
        "export {default as RunQueue,inspectAuthorityOriginalNpcRunQueue,assertAuthorityOriginalNpcRunQueueGoalPolicy,readAuthorityOriginalNpcRunQueueStatus,captureAuthorityOriginalNpcRunMotionCapsule,assertAuthorityOriginalNpcRunMotionCapsule,readAuthorityOriginalNpcRunMotionIntrinsics,requestAuthorityOriginalNpcRunQueue,stepAuthorityOriginalNpcRunQueue,interruptAuthorityOriginalNpcRunQueue,interruptAuthorityOriginalNpcRunUnselectedShared,readAuthorityOriginalNpcRunPumpCell,readAuthorityOriginalNpcRunGoalSlot,readAuthorityOriginalNpcRunPrioritySlot,stepAuthorityOriginalNpcRunSharedExternal,readOriginalNpcRunSharedSnapshot} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {reserveAuthorityOriginalNpcRunRegistration} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {hasAuthorityOriginalNpcRunRetainedPickupTarget,reserveAuthorityOriginalNpcRunRegistrationPrefix,reviewAuthorityOriginalNpcRunRegistrationPrefix,captureAuthorityOriginalNpcRunRegistrationOperands,completeAuthorityOriginalNpcRunRegistrationPrefix} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {hasAuthorityOriginalSourceRetainedNpcPickupTarget,prepareAuthorityOriginalSourceRegistrationPrefix,withAuthorityOriginalSourceRegistrationSuppliers,completeAuthorityOriginalSourceRegistrationPrefix,bindAuthorityOriginalSourceRegistrationReferences,disposeAuthorityOriginalSourceRegistrationPrefix,assertAuthorityOriginalSourceRegistrationOperation} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {prepareAuthorityOriginalSourceRegistration,readAuthorityOriginalSourceRestore} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {assertAuthorityOriginalNpcRunQueueWorld,readAuthorityOriginalNpcRunCasting} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {requestAuthorityOriginalNpcPickup,stageAuthorityOriginalAnimationClock,drainAuthorityOriginalAnimationScheduler,prepareAuthorityOriginalAnimationFinalizedWorld,stepAuthorityOriginalAnimationEvent,readAuthorityOriginalAnimationView,snapshotAuthorityOriginalAnimationScheduler,requestAuthorityOriginalNpcAgendaMove,arbitrateAuthorityOriginalNpcAgendaPickupPriority,readAuthorityOriginalNpcRunCaptures,prepareAuthorityOriginalNpcRunCaptureFinalizedWorld,prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld,withAuthorityOriginalNpcRunCapturedUniverse,withAuthorityOriginalNpcRunCaptureSuppliers} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {assertAuthorityOriginalNpcMotionRunQueueBindings} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as RouteWorld,bindAuthorityOriginalNpcRoutePlanningGroundRewind} from './server/authority/AuthorityOriginalNpcRouteWorld'",
        "export {default as PortalActions} from './server/authority/OriginalPortalActions'",
        "export {default as GameMap} from './shared/map/GameMap'",
        "export {default as Sector} from './shared/map/Sector'",
        "export * from './server/authority/AuthorityEditorSpatialOrder'",
        "export * from './server/authority/AuthorityInitialSpatialOrder'",
        "export {default as SpatialJournal} from './server/authority/AuthoritySpatialJournal'",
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
async function pumpFixture(
  t: import('node:test').TestContext,
  queueCount = 2,
  referenceOptions: Pick<
    import('./fixtures/original-npc-cohort-route-world.cts').OriginalNpcCohortRouteWorldOptions,
    'referenceAnnex' | 'observeReferenceScope' | 'referenceFixedInitialStructure' | 'referenceControlledFirst'
  > = {},
) {
  const cleanup: (() => unknown)[] = [],
    box: any = { motions: new Map(), routes: [], planners: [], pumps: [], contents: [], readers: [] },
    publicationEpoch = { value: 1 },
    f = await createOriginalNpcCohortRouteWorld(
      {
        after(close: () => unknown) {
          cleanup.push(close)
        },
      } as import('node:test').TestContext,
      api,
      {
        ...referenceOptions,
        publicationEpoch: () => publicationEpoch.value,
        deferBackend: true,
        sourcePool: false,
        sourceBlitScale: 100,
        motionOccupancy: true,
        routeDryTerrain: true,
        npcInventory: true,
        plannerFire: true,
        sourceOffset: actor => box.motions.get(actor)?.sourceOffset(actor) ?? null,
      },
    ),
    root = path.resolve(__dirname, '../../..'),
    parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'npc-movement-registry-')),
    prior = Reflect.get(globalThis, 'AGate'),
    actors = [f.lukan, f.other]
  Reflect.set(globalThis, 'AGate', {
    getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)),
  })
  t.after(async () => {
    try {
      box.world?.assertNpcMovementCanDispose()
      for (const pump of box.pumps) pump.dispose()
      for (const owner of box.routes) owner.dispose()
      for (const owner of box.planners) owner.dispose()
      box.world?.dispose()
      for (const c of box.contents) c.dispose()
      for (const r of box.readers) r.dispose()
      for (const close of cleanup.reverse()) await close()
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
      if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
      else Reflect.set(globalThis, 'AGate', prior)
    }
  })
  const loader = new api.AssetLoader()
  f.manager.gameEngine.assetLoader = loader
  const files = new Map<string, Buffer>(f.sceneArtFiles),
    put = (name: string, raw: Uint8Array | string) => {
      const bytes = Buffer.from(raw)
      files.set(name, bytes)
      return { path: name, sha256: hash(bytes) }
    },
    missing = Buffer.alloc(332),
    clips: any = {}
  missing.writeUInt32LE(0x37e1, 8)
  const missingArt = { ...put('source/OriginalNpcMotion/missing.dat', missing), sourceEntry: 'art/missing.dat' }
  for (const [gait, fps, code] of [
    ['walk', 17, 'b'],
    ['run', 20, 'g'],
    ['standing', 6, 'a'],
  ] as const) {
    const entry = 'art/critter/hmm/hmmv1xa' + code + '.ART',
      resource = resourceRoot + '/' + (gait === 'walk' ? 'Walk' : gait === 'run' ? 'Run' : 'Stand'),
      raw = gait === 'standing' ? art(fps, 1, 0) : art(fps),
      built = buildArtAtlases(raw, entry, resource)
    clips[gait] = {
      source: { ...put('source/OriginalNpcMotion/hmmv1xa' + code + '.ART', raw), sourceEntry: entry },
      meta: put('Gfx/2D/' + resource + '/Meta.json', JSON.stringify(built.meta)),
      stages: built.sheets
        .filter(s => s.paletteSlot === 1)
        .map(s => ({
          rotation: directions.indexOf(s.direction),
          stage: put('Gfx/2D/' + resource + '/1/' + s.direction + '/Stage.json', JSON.stringify(s.stage)),
          texture: put('Gfx/2D/' + resource + '/1/' + s.direction + '/Sprite.png', s.png),
        })),
    }
  }
  const declared = actors.map(actor => {
    const owner = f.lightContent.owners.find((row: any) => row.sourcePath === actor.sourcePath)
    return {
      actorId: actor.sourcePath,
      sourceSha256: owner.envelope.record.sourceSha256,
      prototypeSha256: owner.envelope.prototype.sourceSha256,
      missingArt,
      clips,
    }
  })
  put(
    'rules/OriginalNpcMotion.json',
    JSON.stringify({
      format: 'openarcanum-original-npc-motion',
      version: 1,
      profile: 'source-critter-walk-run-content-v1',
      actors: declared,
    }),
  )
  for (const [name, raw] of files) {
    const file = path.join(directory, name)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, raw)
  }
  const capture = api.captureContentIdentity(loader, { dataPath: directory }),
    inputs = new api.NpcInputs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      catalog: f.source.value,
      groundSources: f.sources,
      actorIds: actors.map(actor => actor.sourcePath),
    }),
    { currentAid: _aid, modifiers: _modifiers, overlayPool: _pool, ...worldOptions } = f.backendOptions,
    world = (box.world = new api.SourceWorld({
      ...worldOptions,
      references: f.references,
      progression: f.progression,
      campaign: f.campaign,
      content: f.content,
      epoch: () => publicationEpoch.value,
    }))
  for (const actor of actors) {
    const reader = api.captureOriginalNpcMotionContentReader(capture, loader)
    box.readers.push(reader)
    const content = await api.loadOriginalNpcMotionContent({
      manager: f.manager,
      map: f.map,
      player: f.player,
      actor,
      scripts: f.scripts,
      catalog: f.source.value,
      reader,
      lightContent: f.lightContent,
    })
    box.contents.push(content)
    const motion = new api.NpcMotion({
      manager: f.manager,
      maps: f.maps,
      map: f.map,
      player: f.player,
      actor,
      scripts: f.scripts,
      resources: f.resources,
      references: f.references,
      lights: f.lights,
      catalog: f.source.value,
      inputs,
      content,
    })
    box.motions.set(actor, motion)
    world.bindNpcMotion(motion, inputs, actor, { profile: 'source-critter-motion-v1' })
    f.aid.bindNpcMotion(motion, actor, f.references)
  }
  const services = await createSourceIdleSpellServices(api, t, { ...f, world })
  world.bindSourceCasting(services.casting)
  capture.finish(f.map.id)
  const portals = new api.PortalActions({
      map: f.map,
      doors: f.doors,
      scripts: f.scripts,
      ownership: f.ownership,
      social: f.social,
      calendar: null,
      packets: new Map(),
      noncombat() {
        throw Error('unreached Portal Use')
      },
    }),
    owners: any[] = []
  for (const actor of actors.slice(0, queueCount)) {
    const motion = box.motions.get(actor),
      planner = new api.PlannerInputs({
        manager: f.manager,
        map: f.map,
        player: f.player,
        actor,
        scripts: f.scripts,
        resources: f.resources,
        ownership: f.ownership,
        inputs,
        catalog: f.source.value,
        groundSources: f.sources,
      })
    box.planners.push(planner)
    const options = {
        manager: f.manager,
        maps: f.maps,
        map: f.map,
        player: f.player,
        actor,
        scripts: f.scripts,
        resources: f.resources,
        references: f.references,
        ground: f.order,
        sources: f.sources,
        world,
        inputs,
        planner,
        motion,
        terrain: f.routeTerrain,
        portals,
        doors: f.doors,
        ownership: f.ownership,
        social: f.social,
        catalog: f.source.value,
      },
      route = new api.RouteWorld(options)
    box.routes.push(route)
    const queueOptions = { ...options, route },
      queue = world.bindNpcRunQueue(queueOptions)
    const pump = new api.AnimationPump({ world, queue, queueOptions })
    box.pumps.push(pump)
    owners.push({ actor, motion, planner, route, queue, pump, queueOptions })
  }
  const calendarBytes = Buffer.from('{4}{1885} {5}{15}'),
    calendarContent = await api.loadOriginalCalendar(
      {
        format: 'openarcanum-original-calendar',
        version: 1,
        profile: 'source-arcanum-calendar-v1',
        sourceEntry: 'rules/gameinit.mes',
        source: { path: 'owned/GameInit.mes', sha256: hash(calendarBytes) },
      },
      {
        async readBytes() {
          return calendarBytes
        },
      },
    ),
    calendar = new api.Calendar(calendarContent),
    spatial = new api.SpatialJournal({ manager: f.manager, maps: f.maps, references: f.references, order: f.order })
  t.after(() => calendar.dispose())
  let late = false
  const classifications: Readonly<{
      actorId: string
      pickupRequestOnly: boolean
      hasMotion: boolean
      hasRoute: boolean
    }>[][] = [],
    preparedPaths: string[][] = [],
    finalizations: { rows: string[]; motionRows: string[]; core: boolean }[] = []
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const bundle = world.prepareNpcMovementFinalizedWorld(draft),
      parts: any[] = [],
      moves: any[] = [],
      lightOps: any[] = [],
      paths: string[] = []
    classifications.push(
      (bundle?.rows ?? []).map((row: any) => ({
        actorId: row.actor.sourcePath,
        pickupRequestOnly: row.pickupRequestOnly,
        hasMotion: !!row.motion,
        hasRoute: !!row.route,
      })),
    )
    for (const row of bundle?.rows ?? []) {
      paths.push(row.actor.sourcePath)
      for (const child of [row.queue, row.route, row.motion]) if (child) parts.push(child)
      for (const move of row.motion?.movementOperations ?? []) moves.push(move)
      for (const op of row.motion?.lightOperations ?? []) lightOps.push(op)
    }
    if (paths.length) preparedPaths.push(paths)
    if (moves.length) parts.push(spatial.prepareMoves(moves))
    if (f.lights.hasOverlayLightOperations(draft))
      parts.push(
        f.lights.prepareSourceFrame({
          references: f.references,
          registry: f.manager.entities,
          draft,
          operations: lightOps,
        }),
      )
    const core = api.prepareAuthorityOriginalAnimationFinalizedWorld(world, draft)
    if (core) parts.unshift(core)
    finalizations.push({
      rows: [...paths],
      motionRows: (bundle?.rows ?? []).filter((row: any) => row.motion).map((row: any) => row.actor.sourcePath),
      core: !!core,
    })
    if (late)
      parts.push({
        preflightApply() {},
        apply() {
          throw Error('owned late cohort common failure')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    return parts.length ? api.prepareAuthorityWorldCommit(parts) : undefined
  }
  const prepareClock = (elapsed: number) =>
    f.engine.prepareAdvance(
      elapsed,
      (draft: any) => {
        draft.enlist(calendar.prepareAdvance(draft.gameClockMs()))
      },
      (draft: any) => {
        api.stageAuthorityOriginalAnimationClock(world, elapsed, false, draft)
      },
    )
  return {
    ...f,
    publicationEpoch,
    actors,
    owners,
    inputs,
    world,
    services,
    calendar,
    spatial,
    classifications,
    preparedPaths,
    finalizations,
    prepareClock,
    drain: () => world.drainAnimationScheduler(),
    step: (draft: any) => api.stepAuthorityOriginalAnimationEvent(world, draft),
    late(value = true) {
      late = value
    },
  }
}
const copy = (value: any) => JSON.parse(JSON.stringify(value))
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
const movement = (f: any) => f.world.npcMovementCheckpointSnapshot(),
  common = (f: any) => f.world.animationSchedulerSnapshot()
function stable(value: any) {
  const result = copy(value)
  delete result.budget.ageMs
  return result
}
function request(f: any, order = [0, 1]) {
  commit(
    f.prepare((draft: any) => {
      for (const index of order) {
        const row = f.owners[index],
          point = { low: row.actor.base.location.y, high: row.actor.base.location.x }
        assert.equal(api.requestAuthorityOriginalNpcRunShared(row.queue, point, 3, draft), true)
      }
    }),
  )
}
function boundary(f: any) {
  let result: any
  commit(
    f.prepare((draft: any) => {
      result = f.step(draft)
    }),
  )
  assert.equal(result?.lane, 'run')
  return result
}
function saved(f: any) {
  return copy({
    movement: movement(f),
    core: common(f),
    words: f.world.snapshot(),
    resources: f.resources.snapshot(),
    references: f.references.snapshot(),
    scripts: f.scripts.snapshot(),
    runs: f.services.runs.snapshot(),
    casting: f.services.casting.snapshot(),
    ground: f.order.snapshot(),
    lights: f.lights.snapshot(),
    calendar: f.calendar.snapshot(),
  })
}
function blocked(f: any) {
  assert.throws(() => movement(f), /restor|checkpoint|quiescent|outstanding|reserv/)
  assert.throws(() => f.world.assertNpcMovementCanDispose(), /transaction|dispos|finish/)
  for (const row of f.owners) {
    assert.throws(() => row.queue.dispose(), /restore|finish Queue|checkpoint/)
    assert.throws(() => row.route.dispose(), /finish route reads|restore|reservation/)
  }
  assert.throws(() => f.inputs.dispose(), /finish NPC input/)
  f.priorityBlocked?.()
}
/** One actual aggregate placement and genuine Resource/Reference receipts.
 * World itself creates the Source generation and remints common keys. */
function restore(
  f: any,
  image: any,
  late = false,
  observeRollback?: (phase: 'after-logical-rollback' | 'after-manager-rollback') => void,
) {
  const oldEpoch = f.publicationEpoch.value,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    locations = new Map<any, [number, number]>(),
    poses = new Map<any, any>()
  for (const row of f.owners) {
    const saved = image.movement.actors.find((value: any) => value.sourcePath === row.actor.sourcePath)
    assert.equal(Boolean(saved), true)
    locations.set(row.actor, [...saved.motion.location] as [number, number])
    poses.set(row.actor, saved.motion)
  }
  const placement = api.preparePartyPlacement(
      f.owners.map((row: any) => ({
        entity: row.actor,
        destination: f.map,
        position: locations.get(row.actor),
        sourceOffset: [0, 0],
      })),
      'validated-overlap',
      undefined,
      'restore',
    ),
    resources = f.resources.prepareRestore(image.resources, image.resources.clockMs),
    scripts = f.scripts.prepareRestore(image.scripts),
    references = f.references.prepareRestore(image.references, registry, f.mint(registration), registration),
    runs = f.services.runs.prepareRestore(image.runs, { references, registry, resources }),
    calendar = f.calendar.prepareRestore(image.calendar, scripts.transaction.candidate.clockMs)
  let source: any,
    ground: any,
    light: any,
    group: any,
    faulted = false
  try {
    source = f.world.prepareRestore(image.words, {
      resources,
      references,
      registry,
      registration,
      restoredEpoch: oldEpoch + 1,
      casting: f.services.casting,
      castingSnapshot: image.casting,
      runs,
      npcMovementSnapshot: image.movement,
      npcLocations: locations,
      actorAnimationSnapshot: null,
      animationSnapshot: image.core,
    })
    ground = f.order.prepareRestore(image.ground, { allocations: references.allocations, registry })
    const rows = api.readAuthorityRuntimeReferenceCandidate(references.allocations, f.references, f.manager, registry),
      bindings = rows
        .filter((row: any) => row.row.active && row.actor)
        .map((row: any) => {
          const saved = poses.get(row.actor)
          return {
            actor: row.actor,
            seed: f.seeds.capture(row.actor, { allocations: references.allocations, registry, registration }),
            initialRenderWord: f.lights.renderState.read(row.actor),
            mapId: row.actor.map.id,
            location: saved ? [...saved.location] : [row.actor.base.location.x, row.actor.base.location.y],
            offset: saved ? [...saved.locomotion.screenOffset] : [row.actor.base.offset.x, row.actor.base.offset.y],
          }
        }),
      fault = {
        preflightApply() {},
        apply() {
          faulted = true
          throw Error('owned late aggregate Source restore fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      }
    light = f.lights.preparePopulation({
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      bindings,
      operations: [],
      restore: image.lights,
    })
    group = api.prepareAuthorityWorldCommit([
      references,
      ...(source.beforeDerived ?? []),
      ground,
      light,
      ...source.participants,
      ...(late ? [fault] : []),
    ])
  } catch (error) {
    source?.discard()
    light?.discard()
    ground?.discard()
    runs.discard()
    references.discard()
    resources.discard()
    calendar.discard()
    scripts.transaction.rollback()
    registration.rollback()
    placement.rollback()
    throw error
  }
  let applied = false
  return {
    faulted: () => faulted,
    preflight() {
      placement.preflightApply()
      registration.preflight()
      resources.preflightApply()
      scripts.metadata.preflight(false)
      group.preflightApply()
    },
    apply() {
      placement.apply()
      registration.apply()
      resources.apply()
      f.scripts.restore(scripts)
      calendar.apply()
      f.publicationEpoch.value = oldEpoch + 1
      applied = true
      group.apply()
    },
    publish() {
      resources.publish()
      scripts.transaction.flushEffects()
      assert.deepEqual(scripts.transaction.publicationErrors, [])
      calendar.publish()
      group.publish()
      registration.publish()
      group.discard()
      source.discard()
      resources.discard()
      calendar.discard()
    },
    undo() {
      assert.equal(applied, true)
      resources.preflightRollback()
      scripts.transaction.preflightRollback()
      calendar.preflightRollback()
      group.preflightRollback()
      group.rollback()
      source.discard()
      blocked(f)
      observeRollback?.('after-logical-rollback')
      f.scripts.rollbackRestore(scripts)
      calendar.rollback()
      resources.rollback()
      registration.rollback()
      placement.rollback()
      f.publicationEpoch.value = oldEpoch
      blocked(f)
      observeRollback?.('after-manager-rollback')
      source.rollbackComplete()
      source.discard()
      resources.discard()
      calendar.discard()
      f.world.backend.validate()
    },
  }
}
function load(f: any, image: any) {
  const p = restore(f, image)
  p.preflight()
  blocked(f)
  p.apply()
  blocked(f)
  p.publish()
}
function assertRestored(f: any, image: any) {
  assert.deepEqual(stable(movement(f)), stable(image.movement))
  assert.deepEqual(common(f), image.core)
  assert.deepEqual(f.resources.snapshot(), image.resources)
  assert.deepEqual(f.scripts.snapshot(), image.scripts)
  assert.deepEqual(f.calendar.snapshot(), image.calendar)
}

const native = (x: number, y: number) => ({ low: y, high: x })
const priority = (f: any, index: number, draft: any) =>
  api.readAuthorityOriginalNpcActorPriority(f.world, f.actors[index], draft)
const inspect = (f: any, index: number) => api.inspectAuthorityOriginalNpcRunQueue(f.owners[index].queue).state
function observation(f: any) {
  const image = saved(f)
  image.movement = stable(image.movement)
  const result = copy({
    ...image,
    queues: f.owners.map((row: any) => api.inspectAuthorityOriginalNpcRunQueue(row.queue)),
    pumps: f.owners.map((row: any) => api.readAuthorityOriginalNpcRunPumpCell(row.queue)),
    clocks: f.owners.map((row: any) => row.pump.readClock()),
    resourceRevision: api.readAuthorityResourceRevision(f.resources),
    sourceEpoch: f.publicationEpoch.value,
  })
  Object.defineProperty(result, 'identities', {
    value: {
      references: f.references.allocationRevision(),
      pumps: f.owners.map((row: any) => api.readAuthorityOriginalNpcRunPumpCell(row.queue)),
      keys: f.owners.map(
        (row: any) => api.readAuthorityOriginalNpcRunGoalSlot(row.queue, f.world, null).commonCell?.key ?? null,
      ),
    },
  })
  return result
}
function assertObservation(f: any, expected: any, message?: string) {
  const actual = observation(f)
  assert.equal(
    actual.identities.references === expected.identities.references,
    true,
    'actual Reference revision identity is unchanged',
  )
  for (let index = 0; index < f.owners.length; index++) {
    assert.equal(
      actual.identities.pumps[index] === expected.identities.pumps[index],
      true,
      'actual retained pump value is unchanged',
    )
    assert.equal(
      actual.identities.keys[index] === expected.identities.keys[index],
      true,
      'actual common runtime key is unchanged',
    )
  }
  assert.deepEqual(actual, expected, message)
}
/** One genuine Resource apply increments its monotonic revision, and its
 * actual rollback increments again while restoring epoch/clock/sequence. */
function assertAppliedResourceUndo(f: any, expected: any, message?: string) {
  const parts = expected.resourceRevision.split('/')
  assert.equal(parts.length, 4)
  const revision = Number(parts[1])
  assert.equal(Number.isSafeInteger(revision) && revision >= 0 && Number.isSafeInteger(revision + 2), true)
  const after = { ...expected, resourceRevision: [parts[0], String(revision + 2), parts[2], parts[3]].join('/') }
  Object.defineProperty(after, 'identities', { value: expected.identities })
  assertObservation(f, after, message)
}
function readBoth(f: any) {
  let values: number[] = []
  commit(
    f.prepare((draft: any) => {
      values = f.actors.map((_actor: any, index: number) => priority(f, index, draft))
    }),
  )
  return values
}
function queryBlocked(f: any) {
  let entered = false
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        entered = true
        priority(f, 0, draft)
      }),
    /restor|registration|reserv|quarantin|transition|outstanding/i,
  )
  assert.equal(entered, true, 'a genuine active draft reaches the World quarantine check')
}
/** Advance only through the real Engine/common-clock acceptance. The null
 * event commits no leaf; drain then closes that actual empty pump. */
function nextWithPriority(f: any) {
  if (common(f).phase === 'idle') commit(f.prepareClock(5))
  let result: any
  const values: number[] = []
  commit(
    f.prepare((draft: any) => {
      for (let index = 0; index < f.owners.length; index++) values.push(priority(f, index, draft))
      result = f.step(draft)
      for (let index = 0; index < f.owners.length; index++) assert.equal(priority(f, index, draft), values[index])
    }),
  )
  if (result === null) f.drain()
  return result
}

test('genuine cohort priority reads leave inactive World Queue pump budget clock and finalizer state unchanged', async t => {
  const f = await pumpFixture(t),
    before = observation(f),
    paths = f.preparedPaths.length
  let draftRef: any
  commit(
    f.prepare((draft: any) => {
      draftRef = draft
      for (let repeat = 0; repeat < 3; repeat++)
        assert.deepEqual([priority(f, 0, draft), priority(f, 1, draft)], [0, 0])
    }),
  )
  assertObservation(f, before)
  assert.equal(f.preparedPaths.length, paths)
  assert.deepEqual(f.finalizations.at(-1), { rows: [], motionRows: [], core: false })
  assert.throws(() => priority(f, 0, draftRef), /draft|expired|invocation/i)
  f.late()
  const failed = f.prepare((draft: any) => {
    assert.deepEqual([priority(f, 0, draft), priority(f, 1, draft)], [0, 0])
  })
  assert.throws(() => failed.commit(), /owned late cohort common failure|commit/)
  f.late(false)
  assert.deepEqual(f.finalizations.at(-1), { rows: [], motionRows: [], core: false })
  assertObservation(
    f,
    before,
    'a late real host failure rewinds the enlisted passive read receipts without a Core or budget candidate',
  )
  assert.deepEqual(readBoth(f), [0, 0])
  assertObservation(f, before)
})

test('readonly actor A and real actor B requests compose with root7 and Run55 priority without extra deadlines or opaque changes', async t => {
  const f = await pumpFixture(t),
    before = observation(f),
    action = (draft: any) => {
      assert.deepEqual([priority(f, 0, draft), priority(f, 1, draft)], [0, 0])
      assert.equal(
        api.requestAuthorityOriginalNpcAgendaMove(
          f.world,
          f.actors[1],
          native(f.actors[1].base.location.x, f.actors[1].base.location.y),
          1,
          draft,
        ),
        true,
      )
      assert.deepEqual([priority(f, 0, draft), priority(f, 1, draft)], [0, 2])
      assert.equal(
        f.owners[1].pump.request(native(f.actors[1].base.location.x, f.actors[1].base.location.y), 3, draft),
        true,
      )
      assert.equal(priority(f, 1, draft), 2)
    }
  f.late()
  assert.throws(() => {
    const tx = f.prepare(action)
    tx.commit()
  }, /owned late cohort common failure|commit/)
  f.late(false)
  assertAppliedResourceUndo(f, before)
  commit(f.prepare(action))
  assert.deepEqual(
    f.preparedPaths.at(-1),
    [f.actors[1].sourcePath],
    'readonly first touch is absent from the actual dirty-row order',
  )
  const b = inspect(f, 1),
    first = common(f),
    pumpB = api.readAuthorityOriginalNpcRunPumpCell(f.owners[1].queue),
    keyB = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell.key,
    budget = stable(movement(f)).budget
  assert.deepEqual([b.frames[0].goal, b.frames[0].opaque7, b.dueAnimationMs, b.flags & 0x40], [7, 1, 5, 0x40])
  assert.deepEqual([first.scheduled, first.consumed, first.cancelled, first.clockNative], [1, 0, 0, 0])
  commit(
    f.prepare((draft: any) => {
      assert.equal(priority(f, 1, draft), 2)
      assert.equal(
        f.owners[0].pump.request(native(f.actors[0].base.location.x, f.actors[0].base.location.y), 3, draft),
        true,
      )
      assert.deepEqual([priority(f, 0, draft), priority(f, 1, draft)], [2, 2])
      assert.equal(
        api.requestAuthorityOriginalNpcAgendaMove(
          f.world,
          f.actors[0],
          native(f.actors[0].base.location.x, f.actors[0].base.location.y),
          1,
          draft,
        ),
        true,
      )
      assert.equal(priority(f, 0, draft), 2)
    }),
  )
  const a = inspect(f, 0),
    after = common(f)
  assert.deepEqual([a.frames[0].goal, a.frames[0].opaque7, a.dueAnimationMs], [0x37, 3, 5])
  assert.deepEqual([after.scheduled, after.consumed, after.cancelled, after.clockNative], [2, 0, 0, 0])
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell.key === keyB, true)
  assert.deepEqual(api.readAuthorityOriginalNpcRunPumpCell(f.owners[1].queue), pumpB)
  assert.deepEqual(stable(movement(f)).budget, budget)
  const active = observation(f),
    keys = f.owners.map((row: any) => api.readAuthorityOriginalNpcRunGoalSlot(row.queue, f.world, null).commonCell.key)
  assert.deepEqual(readBoth(f), [2, 2])
  assertObservation(f, active)
  for (let index = 0; index < 2; index++)
    assert.equal(
      api.readAuthorityOriginalNpcRunGoalSlot(f.owners[index].queue, f.world, null).commonCell.key === keys[index],
      true,
    )
})

test('readonly priority promotes to one actual selected boundary and cannot authorize a second step or interrupt', async t => {
  const f = await pumpFixture(t)
  request(f)
  commit(f.prepareClock(5))
  const before = observation(f)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        assert.deepEqual([priority(f, 0, draft), priority(f, 1, draft)], [2, 2])
        assert.equal(f.step(draft)?.lane, 'run')
        assert.equal(priority(f, 1, draft), 2)
        f.step(draft)
      }),
    /one native boundary|one.*boundary|retarget/i,
  )
  assertObservation(
    f,
    before,
    'the real second-boundary refusal discards both the first boundary and readonly reservations',
  )
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        priority(f, 1, draft)
        f.step(draft)
        priority(f, 1, draft)
        api.interruptAuthorityOriginalNpcRunQueue(f.owners[1].queue, before.core.clockNative, draft)
      }),
    /one native boundary|one.*boundary|retarget/i,
  )
  assertObservation(f, before)
  let selected: any
  const action = (draft: any) => {
    assert.deepEqual([priority(f, 0, draft), priority(f, 1, draft)], [2, 2])
    selected = f.step(draft)
    assert.equal(selected?.subject, f.actors[1].sourcePath)
    assert.equal(priority(f, 1, draft), 2)
  }
  f.late()
  assert.throws(() => {
    const tx = f.prepare(action)
    tx.commit()
  }, /owned late cohort common failure|commit/)
  f.late(false)
  assertAppliedResourceUndo(f, before)
  commit(f.prepare(action))
  const core = common(f),
    state = inspect(f, 1),
    local = api.readAuthorityOriginalNpcRunPumpCell(f.owners[1].queue)
  assert.equal(selected.continuation, false)
  assert.deepEqual(selected.result, { status: 'continued', operation: '0042B940' })
  assert.equal(core.inFlight.eventId, selected.eventId)
  assert.deepEqual(
    [
      state.process.origin,
      state.process.phase,
      state.process.callbacks,
      state.process.animationMs,
      state.process.eventMs,
      state.process.scheduleBase,
      state.process.control,
      state.process.delay,
    ],
    ['event', 'control', 1, before.core.clockNative, before.queues[1].state.dueAnimationMs, 'current', 2, 0],
  )
  assert.deepEqual(
    [core.scheduled, core.consumed, core.cancelled, core.main.length, core.pending.length, core.pumpEvents],
    [2, 0, 0, 1, 0, 0],
    'the common event remains in flight until actual finishEvent',
  )
  assert.deepEqual(
    [local.scheduled, local.consumed, local.cancelled, local.queuedType2],
    [1, 1, 0, 0],
    'the genuine Queue has already dequeued its event exactly once',
  )
  assert.equal(
    api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell.key ===
      before.identities.keys[1],
    true,
  )
  const committed = observation(f)
  assert.deepEqual(readBoth(f), [2, 2])
  assertObservation(f, committed)
})

test('priority read coalesces with real external interruption and retains future event cancellation without clock or budget work', async t => {
  const f = await pumpFixture(t)
  request(f, [1])
  const before = observation(f),
    clock = before.core.clockNative
  commit(
    f.prepare((draft: any) => {
      assert.equal(priority(f, 0, draft), 0)
      assert.equal(priority(f, 1, draft), 2)
      api.interruptAuthorityOriginalNpcRunQueue(f.owners[1].queue, clock, draft)
      assert.equal(priority(f, 1, draft), 0)
      assert.equal(priority(f, 0, draft), 0)
    }),
  )
  const after = observation(f),
    state = inspect(f, 1)
  assert.equal(state.active, true)
  assert.equal(state.flags & 3, 3)
  assert.equal(state.process.origin, 'external')
  assert.equal(state.process.eventMs > state.process.animationMs, true)
  assert.deepEqual(
    [after.core.clockNative, after.core.scheduled, after.core.consumed, after.core.cancelled, after.core.main.length],
    [clock, 1, 0, 0, 1],
  )
  assert.deepEqual(after.pumps, before.pumps)
  assert.deepEqual(after.movement.budget, before.movement.budget)
  assert.deepEqual(after.movement.externalOrder, [f.actors[1].sourcePath])
  const marked = observation(f)
  assert.deepEqual(readBoth(f), [0, 0])
  assertObservation(f, marked)
  commit(f.prepareClock(1))
  const beforeStep = observation(f)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        priority(f, 1, draft)
        api.stepAuthorityOriginalNpcRunSharedExternal(f.owners[1].queue, draft)
        assert.equal(priority(f, 1, draft), 0)
        api.stepAuthorityOriginalNpcRunSharedExternal(f.owners[1].queue, draft)
      }),
    /one native boundary|one.*boundary|retarget/i,
  )
  assertObservation(f, beforeStep)
  let result: any
  commit(
    f.prepare((draft: any) => {
      assert.equal(priority(f, 1, draft), 0)
      result = api.stepAuthorityOriginalNpcRunSharedExternal(f.owners[1].queue, draft)
      assert.equal(priority(f, 1, draft), 0)
    }),
  )
  assert.equal(result.operation, 'cancel-animation-events')
  assert.deepEqual([common(f).consumed, common(f).cancelled, common(f).main.length], [0, 1, 0])
  f.drain()
  assert.deepEqual([common(f).cells.length, common(f).consumed, common(f).cancelled], [0, 0, 1])
  assert.deepEqual(readBoth(f), [0, 0])
})

test('selected flags2 and actual inactive post-free retained event report zero priority before and after genuine Source restore', async t => {
  const f = await pumpFixture(t)
  request(f, [0])
  commit(f.prepareClock(5))
  boundary(f)
  const before = observation(f),
    cell = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[0].queue, f.world, null).commonCell
  commit(
    f.prepare((draft: any) => {
      assert.equal(priority(f, 0, draft), 2)
      api.interruptAuthorityOriginalNpcRunQueue(f.owners[0].queue, before.core.clockNative, draft)
      assert.equal(priority(f, 0, draft), 0)
    }),
  )
  const marked = inspect(f, 0)
  assert.equal(marked.active, true)
  assert.equal(marked.flags & 3, 3)
  assert.deepEqual(marked.process, before.queues[0].state.process)
  assert.deepEqual(api.readAuthorityOriginalNpcRunPumpCell(f.owners[0].queue), before.pumps[0])
  assert.deepEqual(common(f), before.core)
  assert.deepEqual(readBoth(f), [0, 0])
  let post = false
  for (let n = 0; n < 32; n++) {
    commit(
      f.prepare((draft: any) => {
        assert.equal(priority(f, 0, draft), 0)
        assert.equal(f.step(draft)?.subject, f.actors[0].sourcePath)
        assert.equal(priority(f, 0, draft), 0)
      }),
    )
    if (inspect(f, 0).process?.phase === 'post-interrupt') {
      post = true
      break
    }
  }
  assert.equal(
    post,
    true,
    'actual native finish leaves the event-origin post-interrupt tail for its next real boundary',
  )
  const tail = inspect(f, 0),
    image = saved(f)
  assert.deepEqual([tail.active, tail.flags, tail.frames.length, tail.process.phase], [false, 0, 0, 'post-interrupt'])
  assert.equal(image.core.inFlight !== null, true)
  assert.equal(
    api.readAuthorityOriginalNpcRunGoalSlot(f.owners[0].queue, f.world, null).commonCell.key === cell.key,
    true,
  )
  assert.deepEqual(readBoth(f), [0, 0])
  load(f, image)
  assertRestored(f, image)
  assert.equal(
    api.readAuthorityOriginalNpcRunGoalSlot(f.owners[0].queue, f.world, null).commonCell.key !== cell.key,
    true,
  )
  const restored = observation(f)
  assert.deepEqual(readBoth(f), [0, 0])
  assertObservation(f, restored)
  let ended: any
  commit(
    f.prepare((draft: any) => {
      assert.equal(priority(f, 0, draft), 0)
      ended = f.step(draft)
      assert.equal(priority(f, 0, draft), 0)
    }),
  )
  assert.equal(ended.result.operation, 'post-interrupt')
  assert.equal(common(f).inFlight, null)
  assert.equal(common(f).cells.length, 0)
  assert.deepEqual(readBoth(f), [0, 0])
  f.drain()
})

test('actual child6 retry and child53 rotation plus child5 gait retain their root7 or Run55 header priority', async t => {
  const f = await pumpFixture(t),
    actor = f.actors[1],
    seen = new Set<number>(),
    original = f.engine.host.prepareFinalizedWorld
  let gait = false,
    physicalFaults = 0,
    retried = false,
    failPhysical = true
  // Use the same real common wrapper pattern as the existing Source World
  // physical-undo tests; the fault follows an actual prepared Motion receipt.
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const common = original(draft)
    if (!failPhysical || !f.finalizations.at(-1)?.motionRows.includes(actor.sourcePath)) return common
    assert.equal(Boolean(common), true)
    return api.prepareAuthorityWorldCommit([
      common,
      {
        preflightApply() {},
        apply() {
          physicalFaults++
          throw Error('owned late physical priority fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      },
    ])
  }
  try {
    // (0,0) is the native route sentinel handled by the real root callback; it
    // reaches the genuine retry child6 without a fabricated planner or state DTO.
    commit(
      f.prepare((draft: any) => {
        assert.equal(api.requestAuthorityOriginalNpcAgendaMove(f.world, f.actors[0], native(0, 0), 1, draft), true)
        assert.equal(priority(f, 0, draft), 2)
        assert.equal(
          f.owners[1].pump.request(native(actor.base.location.x + 2, actor.base.location.y + 2), 3, draft),
          true,
        )
        assert.equal(priority(f, 1, draft), 2)
      }),
    )
    for (let n = 0; n < 192; n++) {
      if (common(f).phase === 'idle') commit(f.prepareClock(5))
      const before = observation(f)
      let failure: unknown
      try {
        nextWithPriority(f)
      } catch (error) {
        failure = error
      }
      if (failure) {
        if (physicalFaults !== 1 || retried) throw failure
        assertAppliedResourceUndo(
          f,
          before,
          'the real physical apply fault restores readonly actor A, native actor B, word, pose, Core and outer Source owners',
        )
        failPhysical = false
        nextWithPriority(f)
        retried = true
      }
      for (let index = 0; index < 2; index++) {
        const state = inspect(f, index)
        if (state.frames.length > 1) {
          assert.equal(state.frames[0].goal, index === 0 ? 7 : 0x37)
          seen.add(state.frames.at(-1).goal)
        }
      }
      const animation = (f.owners[1].motion.sourceCurrentAid(actor) >>> 6) & 31
      if (animation === 1 || animation === 6) {
        gait = true
        assert.equal(
          f.finalizations.some((row: any) => row.motionRows.includes(actor.sourcePath)),
          true,
        )
      }
      if (seen.has(6) && seen.has(0x35) && seen.has(5) && gait) break
    }
    assert.deepEqual(
      [seen.has(6), seen.has(0x35), seen.has(5), gait, physicalFaults, retried],
      [true, true, true, true, 1, true],
      'real callbacks, child controls, private Motion and physical-fault retry reach all three child classes',
    )
    assert.deepEqual(readBoth(f), [2, 2])
    assert.equal(common(f).cells.length, 2)
  } finally {
    f.engine.host.prepareFinalizedWorld = original
  }
})

test('genuine Source registration quarantines passive priority reads and late aggregate undo releases the exact owners for retry', async t => {
  const f = await pumpFixture(t)
  request(f)
  commit(f.prepareClock(5))
  boundary(f)
  const image = saved(f),
    before = observation(f),
    keys = f.owners.map((row: any) => api.readAuthorityOriginalNpcRunGoalSlot(row.queue, f.world, null).commonCell.key)
  const passive = f.prepare((draft: any) => {
    assert.deepEqual([priority(f, 0, draft), priority(f, 1, draft)], [2, 2])
  })
  assert.throws(() => restore(f, image), /outstanding|quiescent|pending|registration|reserve|finish/i)
  passive.rollback()
  assertObservation(
    f,
    before,
    'failed real registration preparation leaves no reservation after passive receipt rollback',
  )
  let blockedReads = 0
  f.priorityBlocked = () => {
    blockedReads++
    queryBlocked(f)
  }
  const held = restore(f, image, true)
  try {
    held.preflight()
    queryBlocked(f)
    assert.throws(() => held.apply(), /restore fault|commit/)
    queryBlocked(f)
    held.undo()
  } finally {
    delete f.priorityBlocked
  }
  assert.equal(blockedReads, 2, 'both logical-undo and physical-undo held tails refuse a new priority draft')
  assertAppliedResourceUndo(f, before)
  load(f, image)
  assertRestored(f, image)
  for (let index = 0; index < 2; index++)
    assert.equal(
      api.readAuthorityOriginalNpcRunGoalSlot(f.owners[index].queue, f.world, null).commonCell.key !== keys[index],
      true,
    )
  const restored = observation(f)
  assert.deepEqual(readBoth(f), [2, 2])
  assertObservation(f, restored)
  f.drain()
  assert.deepEqual(readBoth(f), [0, 0])
})

test('priority refuses actual foreign unbound retired disposed actors and expired drafts without leaking readonly reservations', async t => {
  const f = await pumpFixture(t),
    other = await pumpFixture(t, 1),
    before = observation(f),
    foreignBefore = observation(other)
  for (const actor of [f.player, f.npc, other.actors[0]])
    assert.throws(
      () => f.prepare((draft: any) => api.readAuthorityOriginalNpcActorPriority(f.world, actor, draft)),
      /actual|bound|cohort|actor|movement/i,
    )
  assert.throws(
    () => other.prepare((draft: any) => api.readAuthorityOriginalNpcActorPriority(other.world, other.actors[1], draft)),
    /actual|bound|cohort|actor|movement/i,
  )
  assert.throws(() => other.prepare((draft: any) => priority(f, 0, draft)), /draft|invocation|owner|engine/i)
  let expired: any
  const tx = f.prepare((draft: any) => {
    expired = draft
    assert.equal(priority(f, 0, draft), 0)
  })
  tx.rollback()
  assert.throws(() => priority(f, 0, expired), /draft|expired|invocation/i)
  assertObservation(f, before)
  assertObservation(other, foreignBefore)
  assert.deepEqual(readBoth(f), [0, 0])
  f.manager.removeEntity(f.actors[0])
  assert.throws(
    () => f.prepare((draft: any) => priority(f, 0, draft)),
    /Source|source|allocation|retired|expired|membership|registry/i,
  )
  f.world.dispose()
  assert.throws(() => f.prepare((draft: any) => priority(f, 1, draft)), /dispos|Source|world/i)
})

test('actual unselected priority3 synchronously cancels reverse-cleans and frees a future Run before its deadline with late fault rollback and checkpoint restore', async t => {
  const f = await pumpFixture(t)
  request(f, [1])
  const actor = f.actors[1],
    before = observation(f),
    from = [actor.base.location.x, actor.base.location.y]
  assert.deepEqual(
    [before.core.phase, before.core.inFlight, before.queues[1].state.active, before.queues[1].state.process],
    ['idle', null, true, null],
  )
  assert.equal(
    before.queues[1].state.dueAnimationMs > before.core.clockNative,
    true,
    'the actor is active with a future real event, not idle',
  )
  const action = (draft: any) => {
    assert.equal(priority(f, 1, draft), 2)
    assert.equal(api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, actor, draft), 1)
    assert.equal(priority(f, 1, draft), 0)
  }
  f.late()
  assert.throws(() => {
    const tx = f.prepare(action)
    tx.commit()
  }, /owned late cohort common failure|commit/)
  f.late(false)
  assertAppliedResourceUndo(
    f,
    before,
    'late actual common failure restores canceled event, physical slot, Queue pump, word, pose and receipts',
  )
  commit(f.prepare(action))
  const after = observation(f),
    state = inspect(f, 1),
    pump = api.readAuthorityOriginalNpcRunPumpCell(f.owners[1].queue)
  assert.deepEqual([state.active, state.flags, state.frames.length, state.process], [false, 0, 0, null])
  assert.deepEqual(
    [
      after.core.phase,
      after.core.inFlight,
      after.core.cells.length,
      after.core.main.length,
      after.core.pending.length,
      after.core.clockNative,
      after.core.consumed,
      after.core.cancelled,
    ],
    ['idle', null, 0, 0, 0, before.core.clockNative, 0, 1],
  )
  assert.deepEqual(
    [pump.activeCount, pump.queuedType2, pump.cancelCalls, pump.freed, pump.cancelled, pump.scheduled],
    [0, 0, 1, 1, 1, 1],
  )
  assert.deepEqual([actor.base.location.x, actor.base.location.y], from)
  assert.deepEqual(f.owners[1].motion.sourcePose().screenOffset, [0, 0])
  assert.equal((f.owners[1].motion.sourceCurrentAid(actor) >>> 6) & 31, 0)
  assert.deepEqual(f.finalizations.at(-1), { rows: [actor.sourcePath], motionRows: [actor.sourcePath], core: true })
  const image = saved(f)
  load(f, image)
  assertRestored(f, image)
})

/** Reach a real retained child using native planner/control callbacks. Each
 * iteration finishes the genuine Core pump; no state/image or fake lane is
 * injected to obtain the reverse-cleanup stack. */
async function retainedCleanupChild(t: import('node:test').TestContext, goal: 5 | 53) {
  const f = await pumpFixture(t),
    actor = f.actors[1]
  commit(
    f.prepare((draft: any) => {
      assert.equal(
        f.owners[1].pump.request(native(actor.base.location.x + 2, actor.base.location.y + 2), 3, draft),
        true,
      )
    }),
  )
  for (let count = 0; count < 192; count++) {
    if (common(f).phase === 'idle') commit(f.prepareClock(5))
    f.drain()
    const state = inspect(f, 1),
      pose = f.owners[1].motion.sourcePose()
    if (
      state.active &&
      state.process === null &&
      state.frames.at(-1)?.goal === goal &&
      (goal !== 5 || pose.screenOffset.some((value: number) => value !== 0))
    ) {
      assert.deepEqual([common(f).phase, common(f).inFlight], ['idle', null])
      return f
    }
  }
  assert.fail('native callbacks did not reach the requested retained child at an actual between-pump boundary')
}

test('actual synchronous child53 cleanup feeds its staged target rotation into root Stand and both leaves rewind on late physical failure', async t => {
  const f = await retainedCleanupChild(t, 53),
    actor = f.actors[1],
    state = inspect(f, 1),
    target = state.frames.at(-1).rotation,
    before = observation(f),
    from = [actor.base.location.x, actor.base.location.y]
  assert.equal(state.frames.length >= 2, true)
  assert.equal(Number.isInteger(target) && target >= 0 && target < 8, true)
  const action = (draft: any) => {
    assert.equal(api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, actor, draft), 1)
  }
  f.late()
  assert.throws(() => {
    const tx = f.prepare(action)
    tx.commit()
  }, /owned late cohort common failure|commit/)
  f.late(false)
  assertAppliedResourceUndo(f, before)
  commit(f.prepare(action))
  const word = f.owners[1].motion.sourceCurrentAid(actor),
    after = inspect(f, 1)
  assert.deepEqual([after.active, after.frames.length, after.process], [false, 0, null])
  assert.deepEqual(
    [(word >>> 11) & 7, (word >>> 6) & 31, (word >>> 14) & 31],
    [target, 0, 0],
    'root cleanup keeps the preceding genuine53 cleanup rotation rather than the old committed direction',
  )
  assert.deepEqual([actor.base.location.x, actor.base.location.y], from)
  assert.deepEqual(f.owners[1].motion.sourcePose().screenOffset, [0, 0])
  assert.equal(common(f).cancelled, before.core.cancelled + 1)
  assert.deepEqual(f.finalizations.at(-1), { rows: [actor.sourcePath], motionRows: [actor.sourcePath], core: true })
})

test('actual synchronous child5 discards Stand before root stop at accepted midflight location and all effects rollback on a thrown undefined', async t => {
  const f = await retainedCleanupChild(t, 5),
    actor = f.actors[1],
    before = observation(f),
    from = [actor.base.location.x, actor.base.location.y],
    word = f.owners[1].motion.sourceCurrentAid(actor)
  let caught = false
  try {
    f.prepare((draft: any) => {
      assert.equal(api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, actor, draft), 1)
      throw undefined
    })
  } catch (error) {
    caught = true
    const fault = error as { name: string; code: string; message: string; source: unknown }
    assert.deepEqual(
      [fault.name, fault.code, fault.message, fault.source],
      ['ScriptError', 'SCRIPT_FAILED', 'undefined (engine:draft:0)', { scriptId: 'engine:draft', line: 0 }],
    )
  }
  assert.equal(caught, true, 'the public Engine preserves the actual thrown-undefined ScriptError diagnostic')
  assertObservation(f, before)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, actor, draft), 1)
    }),
  )
  assert.deepEqual(
    [actor.base.location.x, actor.base.location.y],
    from,
    'no target-center snap is invented by reverse cleanup',
  )
  assert.deepEqual(f.owners[1].motion.sourcePose().screenOffset, [0, 0])
  const next = f.owners[1].motion.sourceCurrentAid(actor)
  assert.deepEqual([(next >>> 11) & 7, (next >>> 6) & 31, (next >>> 14) & 31], [(word >>> 11) & 7, 0, 0])
  assert.equal(inspect(f, 1).active, false)
  const image = saved(f)
  load(f, image)
  assertRestored(f, image)
})

test('actual priority1 ordinarily refuses the owned priority2 frame without cleanup and priority3 refuses a selected common event before mutation', async t => {
  const f = await pumpFixture(t)
  request(f, [1])
  const before = observation(f),
    paths = f.preparedPaths.length
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.interruptAuthorityOriginalNpcRunUnselectedShared(f.owners[1].queue, 1, draft), 0)
    }),
  )
  // The real Input read enlists one canonical Resource candidate. Its normal
  // no-op apply advances only the monotonic revision, even when values match.
  const refused = observation(f),
    parts = before.resourceRevision.split('/'),
    revision = Number(parts[1])
  assert.equal(
    parts.length === 4 && Number.isSafeInteger(revision) && revision >= 0 && Number.isSafeInteger(revision + 1),
    true,
  )
  assert.equal(refused.resourceRevision, [parts[0], String(revision + 1), parts[2], parts[3]].join('/'))
  assert.equal(
    refused.identities.references === before.identities.references,
    true,
    'ordinary refusal retains the actual Reference allocation revision',
  )
  for (let index = 0; index < f.owners.length; index++) {
    assert.equal(
      refused.identities.pumps[index] === before.identities.pumps[index],
      true,
      'ordinary refusal retains the actual pump value',
    )
    assert.equal(
      refused.identities.keys[index] === before.identities.keys[index],
      true,
      'ordinary refusal retains the actual common runtime key',
    )
  }
  // Both observations are already detached JSON DATA. Hash comparison keeps a
  // failure bounded while checking every original no-op snapshot field.
  assert.equal(
    hash(JSON.stringify({ ...refused, resourceRevision: before.resourceRevision })),
    hash(JSON.stringify(before)),
    'ordinary refusal changes only the one committed Resource revision',
  )
  assert.equal(f.preparedPaths.length, paths + 1)
  assert.deepEqual(f.finalizations.at(-1), { rows: [f.actors[1].sourcePath], motionRows: [], core: true })
  commit(f.prepareClock(5))
  boundary(f)
  const selected = observation(f)
  assert.throws(
    () => f.prepare((draft: any) => api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, f.actors[1], draft)),
    /between pumps|selected|Core boundary/,
  )
  assertObservation(f, selected)
  assert.throws(
    () =>
      f.prepare((draft: any) =>
        api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, { ...f.actors[1] }, draft),
      ),
    /actual generic Source movement actor/,
  )
  assertObservation(f, selected)
})

test('completed actual synchronous cleanup promotes the same private Work to lazy common Run registration and late failure restores the original cell', async t => {
  const f = await pumpFixture(t)
  request(f, [1])
  const actor = f.actors[1],
    before = observation(f),
    oldKey = before.identities.keys[1],
    target = native(actor.base.location.x, actor.base.location.y)
  const action = (draft: any) => {
    assert.equal(api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, actor, draft), 1)
    assert.equal(api.requestAuthorityOriginalNpcRunShared(f.owners[1].queue, target, 3, draft), true)
    assert.equal(priority(f, 1, draft), 2)
  }
  f.late()
  assert.throws(() => {
    const tx = f.prepare(action)
    tx.commit()
  }, /owned late cohort common failure|commit/)
  f.late(false)
  assertAppliedResourceUndo(f, before)
  commit(f.prepare(action))
  const state = inspect(f, 1),
    core = common(f),
    pump = api.readAuthorityOriginalNpcRunPumpCell(f.owners[1].queue),
    cell = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell
  assert.deepEqual(
    [state.active, state.frames.length, state.frames[0].goal, state.frames[0].opaque7, state.process],
    [true, 1, 55, 3, null],
  )
  assert.equal(
    cell.key === oldKey,
    false,
    'completed cleanup releases the original common runtime key before the genuine allocator remints it',
  )
  assert.deepEqual(
    [pump.generation, pump.activeCount, pump.freed, pump.scheduled, pump.cancelled, pump.queuedType2],
    [2, 1, 1, 2, 1, 1],
  )
  assert.deepEqual(
    [core.phase, core.inFlight, core.cells.length, core.scheduled, core.cancelled, core.consumed],
    ['idle', null, 1, 2, 1, 0],
  )
  assert.equal(state.dueAnimationMs, core.clockNative + 5)
  assert.deepEqual(f.finalizations.at(-1), { rows: [actor.sourcePath], motionRows: [actor.sourcePath], core: true })
})

/** Real CAP receipt joined ahead of the unchanged actual common/native World.
 * The returned NPC participant owns its receipt through the enlisted tail. */
function installNpcCaptureJoin(f: any) {
  const original = f.engine.host.prepareFinalizedWorld
  let joins = 0
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const existing = original(draft),
      batch = api.readAuthorityOriginalNpcRunCaptures(f.world, draft)
    if (!batch) return existing
    const captures = api.prepareAuthorityOriginalNpcRunCaptureFinalizedWorld(f.world, draft)
    assert.equal(!!captures, true)
    joins++
    return api.prepareAuthorityWorldCommit([captures, ...(existing ? [existing] : [])])
  }
  return {
    count: () => joins,
    close() {
      f.engine.host.prepareFinalizedWorld = original
    },
  }
}
function sourcePickupItems(f: any) {
  const rows = f.ownership.ownedEntries(f.actors[0].sourcePath).map((row: any) => f.ownership.itemView(row.id).entity),
    armor = rows.find((row: any) => row.base.type === 'Armor'),
    key = rows.find((row: any) => row.base.type === 'Key')
  assert.equal(!!armor && !!key, true)
  return [armor, key]
}
function pickupGameProjection(f: any) {
  return copy({
    queues: f.owners.map((row: any) => api.inspectAuthorityOriginalNpcRunQueue(row.queue)),
    core: common(f),
    movement: stable(movement(f)),
    resources: f.resources.snapshot(),
    scripts: f.scripts.snapshot(),
    ground: f.order.snapshot(),
    lights: f.lights.snapshot(),
  })
}

test('actual Queue target capability binds initial Source Item lineage and World cumulatively commits two real five-object registration capture prefixes without replacing allocation table', async t => {
  const f = await pumpFixture(t),
    items = sourcePickupItems(f),
    before = pickupGameProjection(f),
    allocation = f.references.allocationRevision(),
    join = installNpcCaptureJoin(f)
  let retained: any,
    notices: any[] = []
  try {
    commit(
      f.prepare((draft: any) => {
        for (let index = 0; index < 2; index++) {
          const queue = f.owners[index].queue,
            item = items[index],
            cap = api.prepareAuthorityOriginalNpcPickupTarget(queue, item, draft),
            view = api.readAuthorityOriginalNpcPickupTargetForCapture(queue, f.world, cap, draft)
          assert.equal(view.entity === item, true)
          assert.equal(view.lineage.sourceRowKey !== null, true)
          assert.equal(view.lineage.typeId >= 5 && view.lineage.typeId <= 14, true)
          assert.equal(
            f.references.resolve(view.handle).entity === item,
            true,
            'runtime handle is resolved by the actual current Reference owner',
          )
          const refs = api.captureAuthorityOriginalNpcPickupRegistrationObjects(queue, cap, draft)
          assert.equal(refs.length, 5)
          notices.push(refs)
          assert.deepEqual(refs[1].currentHandle, view.handle)
          assert.equal(/^[a-f0-9]{48}$/.test(refs[1].saved.rawObjectId), true)
          assert.deepEqual(
            refs.slice(2).map((row: any) => ({
              handle: row.currentHandle,
              tag: row.saved.rawObjectId.slice(0, 4),
              location: row.saved.location,
              mapId: row.saved.mapId,
            })),
            Array.from({ length: 3 }, () => ({
              handle: { low: 0, high: 0 },
              tag: '0000',
              location: { low: 0, high: 0 },
              mapId: 0,
            })),
          )
          retained = cap
        }
        assert.equal(api.readAuthorityOriginalNpcRunCaptures(f.world, draft).references.length, 10)
        assert.equal(f.references.allocationRevision() === allocation, true)
      }),
    )
    assert.equal(join.count(), 1)
    assert.equal(
      f.references.allocationRevision() === allocation,
      true,
      'actual CAP commit preserves the original allocation table token',
    )
    assert.equal(hash(JSON.stringify(pickupGameProjection(f))), hash(JSON.stringify(before)))
    assert.equal(notices.length, 2)
    assert.throws(
      () =>
        f.prepare((draft: any) =>
          api.readAuthorityOriginalNpcPickupTargetForCapture(f.owners[1].queue, f.world, retained, draft),
        ),
      /preparing Queue draft|foreign|expired|different-draft/,
    )
  } finally {
    join.close()
  }
})

test('actual target preparation rejects copied handles foreign Source Items accessors and expired capabilities before any registration capture', async t => {
  const f = await pumpFixture(t),
    foreign = await pumpFixture(t),
    item = sourcePickupItems(f)[0],
    other = sourcePickupItems(foreign)[0],
    before = pickupGameProjection(f),
    h = f.references.handleFor(item)
  for (const target of [{ ...h }, { ...item }, other])
    assert.throws(
      () => f.prepare((draft: any) => api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, target, draft)),
      /actual Source Item|another Source world|initial Source Item/,
    )
  const descriptor = Object.getOwnPropertyDescriptor(item, 'item')!
  let calls = 0
  try {
    Object.defineProperty(item, 'item', {
      configurable: true,
      get() {
        calls++
        return descriptor.value
      },
    })
    assert.throws(
      () => f.prepare((draft: any) => api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft)),
      /DATA|accessor|Source|allocation/,
    )
  } finally {
    Object.defineProperty(item, 'item', descriptor)
  }
  assert.equal(calls, 0, 'unsupported Item accessor is never executed')
  let cap: any
  commit(
    f.prepare((draft: any) => {
      cap = api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft)
    }),
  )
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        const fresh = api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft)
        assert.equal(fresh === cap, false)
        api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, { ...cap }, draft)
      }),
    /foreign|copied|expired|different-draft/,
  )
  assert.throws(
    () =>
      f.prepare((draft: any) =>
        api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, cap, draft),
      ),
    /prepare actual pickup target|foreign|expired|different-draft/,
  )
  assert.equal(hash(JSON.stringify(pickupGameProjection(f))), hash(JSON.stringify(before)))
})

test('actual pending53 plus root cleanup composes with target captures in the same draft and capture-only metadata rolls back through the genuine late World failure', async t => {
  const f = await retainedCleanupChild(t, 53),
    actor = f.actors[1],
    item = sourcePickupItems(f)[0],
    before = observation(f),
    allocation = f.references.allocationRevision(),
    join = installNpcCaptureJoin(f)
  const action = (draft: any) => {
    const cap = api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft)
    assert.equal(api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, actor, draft), 1)
    const refs = api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, cap, draft)
    assert.equal(refs.length, 5)
    assert.equal(api.readAuthorityOriginalNpcRunCaptures(f.world, draft).references.length, 5)
  }
  try {
    f.late()
    assert.throws(() => {
      const tx = f.prepare(action)
      tx.commit()
    }, /owned late cohort common failure|commit/)
    f.late(false)
    assertAppliedResourceUndo(f, before)
    assert.equal(f.references.allocationRevision() === allocation, true)
    assert.equal(api.readAuthorityOriginalNpcRunQueueStatus(f.owners[1].queue, f.world).pending, false)
    commit(f.prepare(action))
    assert.equal(inspect(f, 1).active, false)
    assert.equal(f.references.allocationRevision() === allocation, true)
    assert.equal(join.count(), 2)
    assert.deepEqual(f.owners[1].motion.sourcePose().screenOffset, [0, 0])
    assert.equal((f.owners[1].motion.sourceCurrentAid(actor) >>> 6) & 31, 0)
  } finally {
    f.late(false)
    join.close()
  }
})

test('actual private modern registration scratch preserves five saved slots on copy capture without granting authority to copied scratch data', async t => {
  const f = await pumpFixture(t),
    item = sourcePickupItems(f)[0],
    join = installNpcCaptureJoin(f)
  let copied: any
  try {
    commit(
      f.prepare((draft: any) => {
        const cap = api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft),
          first = api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, cap, draft),
          second = api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, cap, draft)
        assert.equal(
          api.ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
          'modern-zeroed-goal15-registration-saved-slots-v1',
        )
        assert.deepEqual(
          first.map((row: any) => row.saved),
          second.map((row: any) => row.saved),
          'same private saved bytes are the source of the next genuine capture',
        )
        for (let index = 0; index < 5; index++)
          assert.equal(
            second[index].saved.reservedTail,
            '00000000',
            'native capture leaves the owned reserved tail unchanged',
          )
        assert.deepEqual(
          second.slice(2).map((row: any) => row.saved.rawObjectId),
          Array(3).fill('0'.repeat(48)),
          'null capture preserves the deterministic owned unused union padding',
        )
        assert.equal(
          first[1].saved.rawObjectId,
          f.references.allocationRow(f.references.handleFor(item)).row.currentObjectId,
          'nonnull captured ID bytes come from the actual Source Reference owner',
        )
        copied = {
          profile: api.ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
          slots: second.map((row: any) => row.saved),
        }
        assert.equal(api.readAuthorityOriginalNpcRunCaptures(f.world, draft).references.length, 10)
      }),
    )
    assert.equal(join.count(), 1)
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft)
          api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, copied, draft)
        }),
      /foreign|copied|expired|different-draft/,
    )
  } finally {
    join.close()
  }
})

function pickupOwnershipProjection(f: any, item: any) {
  const view = f.ownership.itemView(item.sourcePath)
  return copy({
    owners: [f.player, ...f.actors].map((actor: any) => ({
      id: actor.sourcePath,
      entries: f.ownership.ownedEntries(actor.sourcePath),
    })),
    item: {
      parent: view.parent,
      invLocation: view.invLocation,
      location: view.location,
      mapId: view.map.id,
      destroyed: view.destroyed,
    },
  })
}

test('actual pickup4356C0 registers root15 after common reverse cleanup captures real target and schedules event5 before slot4000 with late rollback', async t => {
  const f = await pumpFixture(t),
    join = installNpcCaptureJoin(f),
    actor = f.actors[1],
    item = sourcePickupItems(f)[0]
  try {
    request(f, [1])
    const before = observation(f),
      oldKey = before.identities.keys[1],
      heldBefore = hash(JSON.stringify(pickupOwnershipProjection(f, item))),
      action = (draft: any) => {
        assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
        assert.equal(priority(f, 1, draft), 3)
        assert.equal(api.readAuthorityOriginalNpcRunCaptures(f.world, draft).references.length, 5)
      }
    f.late()
    assert.throws(() => {
      const tx = f.prepare(action)
      tx.commit()
    }, /owned late cohort common failure|commit/)
    f.late(false)
    assertAppliedResourceUndo(f, before)
    commit(f.prepare(action))
    const state = inspect(f, 1),
      core = common(f),
      pump = api.readAuthorityOriginalNpcRunPumpCell(f.owners[1].queue),
      cell = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell
    assert.equal(cell.key === oldKey, false)
    assert.deepEqual(
      [state.active, state.frames.length, state.frames[0].goal, state.currentState, state.flags, state.process],
      [true, 1, 15, 0, 0x4001, null],
    )
    assert.deepEqual(state.frames[0].objectTarget, f.references.handleFor(item))
    assert.deepEqual(state.frames[0].target, { low: 0, high: 0 })
    assert.equal(state.dueAnimationMs, core.clockNative + 5)
    assert.deepEqual(
      [pump.generation, pump.activeCount, pump.freed, pump.scheduled, pump.cancelled, pump.queuedType2],
      [2, 1, 1, 2, 1, 1],
    )
    assert.deepEqual([core.main.length, core.main[0].dueNative, core.cells.length], [1, core.clockNative + 5, 1])
    assert.equal(join.count(), 2)
    assert.equal(
      hash(JSON.stringify(pickupOwnershipProjection(f, item))),
      heldBefore,
      'constructor registration never substitutes a direct inventory transfer',
    )
  } finally {
    f.late(false)
    join.close()
  }
})

test('actual retained pickup checkpoint omits runtime handles remints Source target and preserves five saved slots through late aggregate undo and retry', async t => {
  const f = await pumpFixture(t),
    join = installNpcCaptureJoin(f),
    item = sourcePickupItems(f)[0],
    actor = f.actors[1]
  try {
    commit(
      f.prepare((draft: any) => assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)),
    )
    const image = saved(f),
      run = image.movement.actors.find((row: any) => row.sourcePath === actor.sourcePath).run,
      before = observation(f),
      oldKey = before.identities.keys[1]
    assert.deepEqual([run.version, run.profile], [2, 'source-npc-run-shared-pickup-checkpoint-v1'])
    assert.equal(run.pickupTarget.slots.length, 5)
    assert.equal(Object.hasOwn(run.state.frames[0], 'objectTarget'), false)
    assert.equal(JSON.stringify(run.pickupTarget).includes('currentHandle'), false)
    const wrong = copy(image)
    wrong.movement.actors.find(
      (row: any) => row.sourcePath === actor.sourcePath,
    ).run.pickupTarget.slots[1].rawObjectId = '0200000000000000' + '00'.repeat(16)
    assert.throws(() => restore(f, wrong), /ObjectID|Source|lineage|allocation/)
    assertObservation(f, before)
    const raw = copy(run)
    raw.state.frames[0].objectTarget = f.references.handleFor(item)
    assert.throws(
      () => api.readOriginalNpcRunSharedSnapshot({ ...raw, budget: image.movement.budget }),
      /exact|DATA|field/,
    )
    const planned = restore(f, image, true)
    planned.preflight()
    assert.throws(() => planned.apply(), /late aggregate Source restore fault/)
    assert.equal(planned.faulted(), true)
    planned.undo()
    assertAppliedResourceUndo(f, before)
    load(f, image)
    assertRestored(f, image)
    const after = inspect(f, 1),
      newKey = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell.key
    assert.equal(newKey === oldKey, false)
    assert.deepEqual(after.frames[0].objectTarget, f.references.handleFor(item))
    assert.equal(f.references.resolve(after.frames[0].objectTarget).entity === item, true)
    assert.deepEqual(
      movement(f).actors.find((row: any) => row.sourcePath === actor.sourcePath).run.pickupTarget.slots,
      run.pickupTarget.slots,
    )
    commit(f.prepare((draft: any) => assert.equal(priority(f, 1, draft), 3)))
  } finally {
    join.close()
  }
})

test('actual pickup callback refuses held selector20 and missing geometry through its real common event without direct transfer or losing retained target on fault', async t => {
  const f = await pumpFixture(t),
    join = installNpcCaptureJoin(f),
    item = sourcePickupItems(f)[0],
    actor = f.actors[1]
  try {
    commit(
      f.prepare((draft: any) => assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)),
    )
    const held = hash(JSON.stringify(pickupOwnershipProjection(f, item)))
    commit(f.prepareClock(5))
    let refused = false
    for (let index = 0; index < 24; index++) {
      const before = observation(f)
      try {
        commit(
          f.prepare((draft: any) => {
            f.step(draft)
          }),
        )
      } catch (error) {
        assert.match(String((error as Error).message), /selector20|425130|425840|geometry/)
        assertObservation(f, before)
        refused = true
        break
      }
    }
    assert.equal(
      refused,
      true,
      'a real reached callback remains closed until its genuine geometry/held-LOCATION owner is joined',
    )
    assert.equal(hash(JSON.stringify(pickupOwnershipProjection(f, item))), held)
    assert.deepEqual(inspect(f, 1).frames[0].objectTarget, f.references.handleFor(item))
  } finally {
    join.close()
  }
})

test('actual retained pickup pins exact Manager registry and admits only the genuine restore pair until physical undo or publication completes', async t => {
  const f = await pumpFixture(t),
    join = installNpcCaptureJoin(f),
    actor = f.actors[1],
    queue = f.owners[1].queue,
    item = sourcePickupItems(f)[0]
  const nativePolicy = () => api.assertAuthorityOriginalNpcRunQueueGoalPolicy(queue, f.world, actor),
    rejectRegistry = (replacement: Map<string, unknown>) => {
      const descriptor = Object.getOwnPropertyDescriptor(f.manager, 'entities')!
      assert.equal(Object.hasOwn(descriptor, 'value'), true)
      Object.defineProperty(f.manager, 'entities', { ...descriptor, value: replacement })
      try {
        assert.throws(nativePolicy, /retained pickup exact Manager registry identity changed/)
      } finally {
        Object.defineProperty(f.manager, 'entities', descriptor)
      }
      nativePolicy()
    }
  try {
    commit(
      f.prepare((draft: any) => assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)),
    )
    const beforeRegistry = f.manager.entities,
      image = saved(f),
      before = observation(f)
    nativePolicy()
    rejectRegistry(new Map(beforeRegistry))
    const seen: string[] = [],
      held = restore(f, image, true, (phase: string) => {
        seen.push(phase)
        assert.equal(f.manager.entities === beforeRegistry, phase === 'after-manager-rollback')
        // This defining-owner read invokes NO Reference/Source provider. Its pass
        // during logical undo therefore witnesses the private pair allowance itself.
        nativePolicy()
        rejectRegistry(new Map(f.manager.entities))
      })
    held.preflight()
    nativePolicy()
    rejectRegistry(new Map(f.manager.entities))
    assert.throws(() => held.apply(), /late aggregate Source restore fault/)
    assert.equal(held.faulted(), true)
    nativePolicy()
    rejectRegistry(new Map(f.manager.entities))
    held.undo()
    assert.deepEqual(seen, ['after-logical-rollback', 'after-manager-rollback'])
    assert.equal(f.manager.entities === beforeRegistry, true)
    assertAppliedResourceUndo(f, before)
    nativePolicy()
    rejectRegistry(new Map(f.manager.entities))
    load(f, image)
    assertRestored(f, image)
    const installed = f.manager.entities
    assert.equal(installed === beforeRegistry, false)
    nativePolicy()
    rejectRegistry(beforeRegistry)
    rejectRegistry(new Map(installed))
    assert.deepEqual(inspect(f, 1).frames[0].objectTarget, f.references.handleFor(item))
    assert.equal(f.references.resolve(inspect(f, 1).frames[0].objectTarget).entity === item, true)
  } finally {
    join.close()
  }
})

test('actual same-draft fresh movement request is reverse-cleaned before pickup4356C0 and its full CAP common prefix undoes on late apply', async t => {
  const f = await pumpFixture(t),
    join = installNpcCaptureJoin(f),
    actor = f.actors[1],
    queue = f.owners[1].queue,
    item = sourcePickupItems(f)[0],
    before = observation(f),
    held = hash(JSON.stringify(pickupOwnershipProjection(f, item)))
  let firstKey: any = null,
    secondKey: any = null
  const action = (draft: any) => {
    assert.equal(
      api.requestAuthorityOriginalNpcRunShared(queue, native(actor.base.location.x, actor.base.location.y), 3, draft),
      true,
    )
    firstKey = api.readAuthorityOriginalNpcRunGoalSlot(queue, f.world, draft).commonCell.key
    assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
    secondKey = api.readAuthorityOriginalNpcRunGoalSlot(queue, f.world, draft).commonCell.key
    assert.equal(
      firstKey === secondKey,
      false,
      'real priority3 cleanup releases the same-draft movement allocation before pickup allocates its genuine root15',
    )
    assert.equal(priority(f, 1, draft), 3)
    assert.equal(api.readAuthorityOriginalNpcRunCaptures(f.world, draft).references.length, 5)
  }
  try {
    f.late()
    assert.throws(() => {
      const tx = f.prepare(action)
      tx.commit()
    }, /owned late cohort common failure|commit/)
    f.late(false)
    assertAppliedResourceUndo(f, before)
    assert.equal(api.readAuthorityOriginalNpcRunQueueStatus(queue, f.world).pending, false)
    commit(f.prepare(action))
    const s = inspect(f, 1),
      pump = api.readAuthorityOriginalNpcRunPumpCell(queue),
      core = common(f)
    assert.deepEqual(
      [s.active, s.frames.length, s.frames[0].goal, s.currentState, s.flags, s.process],
      [true, 1, 15, 0, 0x4001, null],
    )
    assert.deepEqual(
      [pump.generation, pump.freed, pump.activeCount, pump.scheduled, pump.cancelled, pump.queuedType2],
      [2, 1, 1, 2, 1, 1],
    )
    assert.equal(s.dueAnimationMs, core.clockNative + 5)
    assert.equal(f.finalizations.at(-1).motionRows.includes(actor.sourcePath), true)
    assert.equal(join.count(), 2)
    assert.equal(
      hash(JSON.stringify(pickupOwnershipProjection(f, item))),
      held,
      'registration never substitutes an inventory effect',
    )
  } finally {
    f.late(false)
    join.close()
  }
})

test('actual same-draft retargeted committed movement request retains its real prefix until pickup priority3 frees the original allocation', async t => {
  const f = await pumpFixture(t),
    join = installNpcCaptureJoin(f),
    actor = f.actors[1],
    queue = f.owners[1].queue,
    item = sourcePickupItems(f)[0]
  try {
    request(f, [1])
    const before = observation(f),
      oldKey = before.identities.keys[1],
      held = hash(JSON.stringify(pickupOwnershipProjection(f, item)))
    const action = (draft: any) => {
      assert.equal(
        api.requestAuthorityOriginalNpcRunShared(
          queue,
          native(actor.base.location.x + 1, actor.base.location.y),
          1,
          draft,
        ),
        true,
      )
      assert.equal(
        api.readAuthorityOriginalNpcRunGoalSlot(queue, f.world, draft).commonCell.key === oldKey,
        true,
        'retarget keeps its genuine earlier common cell',
      )
      assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
      assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(queue, f.world, draft).commonCell.key === oldKey, false)
    }
    f.late()
    assert.throws(() => {
      const tx = f.prepare(action)
      tx.commit()
    }, /owned late cohort common failure|commit/)
    f.late(false)
    assertAppliedResourceUndo(f, before)
    commit(f.prepare(action))
    const s = inspect(f, 1),
      pump = api.readAuthorityOriginalNpcRunPumpCell(queue)
    assert.deepEqual([s.frames[0].goal, s.flags, s.process], [15, 0x4001, null])
    assert.deepEqual([pump.generation, pump.freed, pump.scheduled, pump.cancelled, pump.queuedType2], [2, 1, 2, 1, 1])
    assert.equal(hash(JSON.stringify(pickupOwnershipProjection(f, item))), held)
    assert.equal(join.count(), 2)
  } finally {
    f.late(false)
    join.close()
  }
})

test('same-draft pickup continuation keeps ordinary interrupt and repeated constructor entries closed without losing actual CAP or Queue cleanup', async t => {
  const f = await pumpFixture(t),
    join = installNpcCaptureJoin(f),
    actor = f.actors[1],
    queue = f.owners[1].queue,
    item = sourcePickupItems(f)[0],
    before = observation(f)
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          api.requestAuthorityOriginalNpcRunShared(
            queue,
            native(actor.base.location.x, actor.base.location.y),
            3,
            draft,
          )
          api.interruptAuthorityOriginalNpcRunUnselectedShared(queue, 3, draft)
        }),
      /one native boundary/,
    )
    assertObservation(f, before)
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
          api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft)
        }),
      /one actual pickup constructor/,
    )
    assertObservation(f, before)
    assert.equal(api.readAuthorityOriginalNpcRunQueueStatus(queue, f.world).pending, false)
    commit(
      f.prepare((draft: any) => assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)),
    )
    assert.equal(inspect(f, 1).frames[0].goal, 15)
    assert.equal(join.count(), 1)
  } finally {
    join.close()
  }
})

// Actual Source fixture only. The unchanged registration is minted by the
// real Manager; capture inputs come from Queue's actual private target role.
// Preparation/rollback is exercised here; Root's real ItemCandidate integration
// owns publication and the physical maintenance/constructor mixed frame.
function prepareNpcCapturedUniverseProbe(f: any, action: (draft: any) => void) {
  const original = f.engine.host.prepareFinalizedWorld
  let registration: any,
    joined: any,
    draftRef: any,
    scopedReads = 0
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const existing = original(draft),
      batch = api.readAuthorityOriginalNpcRunCaptures(f.world, draft)
    if (!batch) return existing
    draftRef = draft
    registration = f.manager.prepareUnchangedEntityRegistration()
    let universe: any,
      escaped: any,
      supplierCalls = 0
    try {
      api.withAuthorityOriginalNpcRunCaptureSuppliers(f.world, draft, (review: any) => {
        assert.equal(typeof review, 'function')
        escaped = review
        universe = f.mint(registration, review)
      })
      assert.throws(
        () =>
          escaped(() => {
            supplierCalls++
          }),
        /supplier scope expired/,
      )
      assert.equal(supplierCalls, 0)
      joined = api.prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld(
        f.world,
        draft,
        registration.entityRegistry,
        universe,
        registration,
      )
      assert.ok(joined)
      api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, draft, joined.references, () => {
        const rows = api.readAuthorityRuntimeReferenceCandidate(
          joined.references.allocations,
          f.references,
          f.manager,
          registration.entityRegistry,
        )
        assert.equal(
          rows.some((row: any) => row.actor === f.actors[1]),
          true,
          'actual joined Reference candidate retains the real Queue subject',
        )
        scopedReads++
      })
      let child = existing
      const scoped = (body: () => unknown) =>
          api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, draft, joined.references, body),
        wrapped = child
          ? {
              preflightApply() {
                scoped(() => child.preflightApply())
              },
              apply() {
                scoped(() => child.apply())
              },
              preflightRollback() {
                scoped(() => child.preflightRollback())
              },
              rollback() {
                scoped(() => child.rollback())
              },
              publish() {
                try {
                  scoped(() => child.publish())
                } finally {
                  child = undefined
                }
              },
              discard() {
                if (!child) return
                try {
                  scoped(() => child.discard())
                } finally {
                  child = undefined
                }
              },
            }
          : undefined
      return api.prepareAuthorityWorldCommit([joined.participant, ...(wrapped ? [wrapped] : [])])
    } catch (error) {
      // The factory result is still caller-owned until the real Reference
      // receipt exists; Engine guards own native Work release afterward.
      const failures: unknown[] = [error]
      try {
        if (joined)
          api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, draft, joined.references, () => existing?.discard())
        else existing?.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
      if (!joined)
        try {
          universe?.dispose()
        } catch (cleanup) {
          failures.push(cleanup)
        }
      if (failures.length > 1) throw new AggregateError(failures, 'owned test preparation and cleanup failed')
      throw error
    }
  }
  let tx: any
  try {
    tx = f.prepare(action)
  } catch (error) {
    registration?.rollback()
    throw error
  } finally {
    f.engine.host.prepareFinalizedWorld = original
  }
  return { tx, registration, joined, draft: () => draftRef, reads: () => scopedReads }
}

test('actual World captured Universe preparation uses its fresh scope and preserves a manual capture as nonconstructor through rollback', async t => {
  const f = await pumpFixture(t),
    item = sourcePickupItems(f)[0],
    before = pickupGameProjection(f),
    references = f.references.snapshot(),
    registry = f.manager.entities,
    prepared = prepareNpcCapturedUniverseProbe(f, (draft: any) => {
      const cap = api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft)
      assert.equal(api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, cap, draft).length, 5)
    })
  try {
    assert.equal(prepared.reads(), 1)
    assert.deepEqual(
      f.classifications.at(-1),
      [],
      'manual capture is read-only: no Queue/Route/Motion finalization row or4356C0 constructor receipt exists',
    )
    let calls = 0
    assert.throws(
      () =>
        api.withAuthorityOriginalNpcRunCapturedUniverse(
          f.world,
          prepared.draft(),
          { ...prepared.joined.references },
          () => {
            calls++
          },
        ),
      /foreign|expired/,
    )
    assert.equal(calls, 0)
    prepared.tx.rollback()
    assert.throws(
      () =>
        api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, prepared.draft(), prepared.joined.references, () => {
          calls++
        }),
      /foreign|expired/,
    )
    assert.equal(calls, 0)
    assert.equal(f.manager.entities === registry, true)
    assert.deepEqual(f.references.snapshot(), references)
    assert.equal(hash(JSON.stringify(pickupGameProjection(f))), hash(JSON.stringify(before)))
  } finally {
    prepared.tx.rollback()
    prepared.registration.rollback()
  }
})

test('actual World captured Universe classifies only the genuine4356C0 request while retaining pending registration until the real discard tail', async t => {
  const f = await pumpFixture(t),
    item = sourcePickupItems(f)[0],
    before = pickupGameProjection(f),
    references = f.references.snapshot(),
    registry = f.manager.entities,
    prepared = prepareNpcCapturedUniverseProbe(f, (draft: any) => {
      assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, f.actors[1], item, draft), 1)
    })
  try {
    assert.equal(prepared.reads(), 1)
    assert.equal(
      f.classifications.at(-1).find((row: any) => row.actorId === f.actors[1].sourcePath).pickupRequestOnly,
      true,
    )
    // Inner unstarted common release cannot close the Source scope. The actual
    // Engine's reverse discard later reaches the private enlisted World guard.
    prepared.joined.participant.discard()
    let calls = 0
    api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, prepared.draft(), prepared.joined.references, () => {
      calls++
    })
    assert.equal(calls, 1)
    prepared.tx.rollback()
    assert.throws(
      () =>
        api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, prepared.draft(), prepared.joined.references, () => {
          calls++
        }),
      /foreign|expired/,
    )
    assert.equal(calls, 1)
    assert.equal(f.manager.entities === registry, true)
    assert.deepEqual(f.references.snapshot(), references)
    assert.equal(hash(JSON.stringify(pickupGameProjection(f))), hash(JSON.stringify(before)))
  } finally {
    prepared.tx.rollback()
    prepared.registration.rollback()
  }
})

test('actual World with no capture prefix neither consumes a caller universe nor opens a synthetic joined scope', async t => {
  const f = await pumpFixture(t),
    before = pickupGameProjection(f)
  let traps = 0,
    calls = 0
  const foreign = new Proxy(Object.create(null), {
    get() {
      traps++
      throw Error('unneeded Universe read')
    },
    ownKeys() {
      traps++
      throw Error('unneeded Universe enumeration')
    },
    getPrototypeOf() {
      traps++
      throw Error('unneeded Universe prototype')
    },
  })
  const tx = f.prepare((draft: any) => {
    assert.equal(
      api.withAuthorityOriginalNpcRunCaptureSuppliers(f.world, draft, (review: any) => {
        assert.equal(review, undefined)
        return 27
      }),
      27,
    )
    assert.equal(
      api.prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld(f.world, draft, foreign, foreign, foreign),
      undefined,
    )
    assert.throws(
      () =>
        api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, draft, foreign, () => {
          calls++
        }),
      /foreign|expired/,
    )
  })
  tx.rollback()
  assert.equal(traps, 0)
  assert.equal(calls, 0)
  assert.equal(hash(JSON.stringify(pickupGameProjection(f))), hash(JSON.stringify(before)))
})

test('actual preparing capture supplier scope preserves caught thrownundefined revokes the callback and releases its real prefix for retry', async t => {
  const f = await pumpFixture(t),
    item = sourcePickupItems(f)[0],
    before = pickupGameProjection(f),
    references = f.references.snapshot(),
    original = f.engine.host.prepareFinalizedWorld
  let reached = false,
    caught = false,
    raw: unknown,
    escaped: any,
    calls = 0
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const existing = original(draft),
      batch = api.readAuthorityOriginalNpcRunCaptures(f.world, draft)
    if (!batch) return existing
    try {
      api.withAuthorityOriginalNpcRunCaptureSuppliers(f.world, draft, (review: any) => {
        reached = true
        escaped = review
        assert.equal(typeof review, 'function')
        try {
          review(() => {
            throw undefined
          })
        } catch {
          /* An outer factory cannot hide the first provider failure. */
        }
      })
    } catch (error) {
      caught = true
      raw = error
      existing?.discard()
      throw error
    }
    throw Error('caught supplier failure was wrongly accepted')
  }
  const capture = (draft: any) => {
    const cap = api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft)
    api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, cap, draft)
  }
  try {
    assert.throws(() => f.prepare(capture), /undefined/)
  } finally {
    f.engine.host.prepareFinalizedWorld = original
  }
  assert.equal(reached, true)
  assert.equal(caught, true)
  assert.equal(
    raw === undefined,
    true,
    'raw defining-owner scope preserves first thrownundefined before Engine diagnostics',
  )
  assert.throws(
    () =>
      escaped(() => {
        calls++
      }),
    /supplier scope expired/,
  )
  assert.equal(calls, 0)
  assert.equal(api.readAuthorityOriginalNpcRunQueueStatus(f.owners[1].queue, f.world).pending, false)
  assert.deepEqual(f.references.snapshot(), references)
  assert.equal(hash(JSON.stringify(pickupGameProjection(f))), hash(JSON.stringify(before)))
  const prepared = prepareNpcCapturedUniverseProbe(f, capture)
  try {
    assert.equal(prepared.reads(), 1)
    prepared.tx.rollback()
  } finally {
    prepared.tx.rollback()
    prepared.registration.rollback()
  }
  assert.equal(hash(JSON.stringify(pickupGameProjection(f))), hash(JSON.stringify(before)))
})

test('actual preparing capture supplier fault identity preserves same NaN and distinct signed zero faults without losing native cleanup', async t => {
  const f = await pumpFixture(t),
    item = sourcePickupItems(f)[0],
    before = pickupGameProjection(f),
    references = f.references.snapshot(),
    original = f.engine.host.prepareFinalizedWorld,
    capture = (draft: any) => {
      const cap = api.prepareAuthorityOriginalNpcPickupTarget(f.owners[1].queue, item, draft)
      api.captureAuthorityOriginalNpcPickupRegistrationObjects(f.owners[1].queue, cap, draft)
    }
  for (const trial of [
    { supplier: NaN, body: NaN, aggregate: false },
    { supplier: -0, body: 0, aggregate: true },
  ]) {
    let caught = false,
      raw: unknown
    f.engine.host.prepareFinalizedWorld = (draft: any) => {
      const existing = original(draft),
        batch = api.readAuthorityOriginalNpcRunCaptures(f.world, draft)
      if (!batch) return existing
      try {
        api.withAuthorityOriginalNpcRunCaptureSuppliers(f.world, draft, (review: any) => {
          try {
            review(() => {
              throw trial.supplier
            })
          } catch {}
          throw trial.body
        })
      } catch (error) {
        caught = true
        raw = error
        existing?.discard()
        throw error
      }
      throw Error('native supplier fault was hidden')
    }
    try {
      assert.throws(() => f.prepare(capture))
    } finally {
      f.engine.host.prepareFinalizedWorld = original
    }
    assert.equal(caught, true)
    if (trial.aggregate) {
      assert.equal(raw instanceof AggregateError, true)
      const errors = (raw as AggregateError).errors
      assert.equal(errors.length, 2)
      assert.equal(Object.is(errors[0], trial.supplier), true)
      assert.equal(Object.is(errors[1], trial.body), true)
    } else
      assert.equal(
        Object.is(raw, trial.supplier),
        true,
        'the identical caught NaN supplier/body fault is retained once',
      )
    assert.equal(api.readAuthorityOriginalNpcRunQueueStatus(f.owners[1].queue, f.world).pending, false)
    assert.deepEqual(f.references.snapshot(), references)
    assert.equal(hash(JSON.stringify(pickupGameProjection(f))), hash(JSON.stringify(before)))
  }
})

// Genuine before->installed Reference transition, with actual Source Route Work.
// No revision token, Reference receipt, common slot or registry is fabricated.
function prepareNpcCapturedRouteProbe(
  f: any,
  action: (draft: any) => void,
  afterApply?: (draft: any, joined: any, scope: (body: () => any) => any) => void,
  journal = true,
) {
  const original = f.engine.host.prepareFinalizedWorld
  let registration: any, joined: any, draftRef: any, links: any
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const child = original(draft),
      batch = api.readAuthorityOriginalNpcRunCaptures(f.world, draft)
    assert.ok(batch)
    draftRef = draft
    registration = f.manager.prepareUnchangedEntityRegistration()
    let universe: any
    try {
      api.withAuthorityOriginalNpcRunCaptureSuppliers(f.world, draft, (review: any) => {
        universe = f.mint(registration, review)
      })
      joined = api.prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld(
        f.world,
        draft,
        registration.entityRegistry,
        universe,
        registration,
      )
      assert.ok(joined)
      assert.ok(child)
      const scope = (body: () => any) =>
        api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, draft, joined.references, body)
      if (journal)
        scope(() => {
          const token = Object.freeze({})
          f.order.begin(token, joined.references.allocations, registration.entityRegistry)
          links = f.order.prepare(token)
          for (const row of f.owners) api.bindAuthorityOriginalNpcRoutePlanningGroundRewind(row.route, draft, links)
        })
      const registered = {
          preflightApply() {
            registration.preflight()
          },
          apply() {
            registration.apply()
          },
          preflightRollback() {
            registration.preflight()
          },
          rollback() {
            registration.rollback()
          },
          publish() {
            registration.publish()
          },
          discard() {},
        },
        wrapped = {
          preflightApply() {
            scope(() => child.preflightApply())
          },
          apply() {
            scope(() => child.apply())
          },
          preflightRollback() {
            scope(() => child.preflightRollback())
          },
          rollback() {
            scope(() => child.rollback())
          },
          publish() {
            scope(() => child.publish())
          },
          discard() {
            scope(() => child.discard())
          },
        }
      const linked = links
          ? {
              preflightApply() {
                scope(() => links.preflightApply())
              },
              apply() {
                scope(() => links.apply())
              },
              preflightRollback() {
                scope(() => links.preflightRollback())
              },
              rollback() {
                scope(() => links.rollback())
              },
              publish() {
                scope(() => links.publish())
              },
              discard() {
                scope(() => links.discard())
              },
            }
          : undefined,
        observed = afterApply
          ? {
              preflightApply() {},
              apply() {
                scope(() => afterApply(draft, joined, scope))
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            }
          : undefined
      return api.prepareAuthorityWorldCommit([
        registered,
        joined.participant,
        wrapped,
        ...(linked ? [linked] : []),
        ...(observed ? [observed] : []),
      ])
    } catch (error) {
      try {
        if (joined)
          api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, draft, joined.references, () => {
            links?.discard()
            child?.discard()
          })
        else {
          universe?.dispose()
          child?.discard()
        }
      } finally {
        registration.rollback()
      }
      throw error
    }
  }
  let tx: any
  try {
    tx = f.prepare(action)
  } catch (error) {
    registration?.rollback()
    throw error
  } finally {
    f.engine.host.prepareFinalizedWorld = original
  }
  return {
    tx,
    registration,
    joined,
    links,
    draft: () => draftRef,
    scope: (body: () => any) =>
      api.withAuthorityOriginalNpcRunCapturedUniverse(f.world, draftRef, joined.references, body),
  }
}

test('actual joined Reference replacement admits its enrolled Route before token only inside the fresh same-draft scope', async t => {
  const f = await pumpFixture(t),
    actor = f.actors[1],
    row = f.owners[1],
    item = sourcePickupItems(f)[0],
    revision = f.references.allocationRevision(),
    before = observation(f),
    prepared = prepareNpcCapturedRouteProbe(f, (draft: any) => {
      row.route.selectedObjectFlags(draft)
      assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
    })
  try {
    const match = (route: any, subject: any, draft: any) =>
      api.matchesAuthorityOriginalNpcRunCapturedRouteRevision(f.world, route, subject, draft, f.references, revision)
    assert.throws(() => match(row.route, actor, prepared.draft()), /active actual joined Reference scope/)
    assert.throws(
      () => api.assertAuthoritySourceGroundPreparedRouteRead(f.order, { ...prepared.links }, f.order.queryRevision()),
      /genuine prepared Ground/,
    )
    assert.throws(
      () =>
        api.readAuthoritySourceGroundPreparedRouteRollbackRevision(f.order, prepared.links, f.order.queryRevision()),
      /actual completed undo/,
    )
    prepared.scope(() => {
      assert.equal(match(row.route, actor, prepared.draft()), true)
      assert.equal(match(f.owners[0].route, actor, prepared.draft()), false)
      assert.equal(match(row.route, f.actors[0], prepared.draft()), false)
      assert.equal(match(row.route, actor, {}), false)
    })
    for (const absent of [undefined, null])
      assert.throws(
        () =>
          prepared.scope(() =>
            api.matchesAuthorityOriginalNpcRunCapturedRouteRevision(
              f.world,
              row.route,
              actor,
              prepared.draft(),
              f.references,
              absent,
            ),
          ),
        /exact joined before-State token/,
        'an undefined or unminted token cannot attest a revision',
      )
    prepared.tx.rollback()
    assertObservation(f, before)
    assert.equal(
      match(row.route, actor, prepared.draft()),
      false,
      'the real World discard revokes its joined revision admission',
    )
  } finally {
    prepared.tx.rollback()
    prepared.registration.rollback()
  }
})

test('actual old7 cleanup Route crosses joined before and installed tokens with late full undo then honest pickup retry', async t => {
  const f = await pumpFixture(t),
    actor = f.actors[1],
    row = f.owners[1],
    item = sourcePickupItems(f)[0]
  request(f, [1])
  const before = observation(f),
    revision = f.references.allocationRevision(),
    registry = f.manager.entities,
    order = f.order.queryRevision(),
    oldCell = api.readAuthorityOriginalNpcRunGoalSlot(row.queue, f.world, null).commonCell.key
  let applied = 0
  const action = (draft: any) => {
      row.route.selectedObjectFlags(draft)
      assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
    },
    late = prepareNpcCapturedRouteProbe(f, action, (draft: any) => {
      applied++
      assert.equal(f.references.allocationRevision() === revision, false, 'public revisions remain State-specific')
      assert.equal(f.manager.entities === registry, true)
      assert.equal(f.order.queryRevision(), order + 1)
      assert.equal(
        api.matchesAuthorityOriginalNpcRunCapturedRouteRevision(
          f.world,
          row.route,
          actor,
          draft,
          f.references,
          revision,
        ),
        true,
      )
      assert.equal(api.readAuthorityOriginalNpcRunPrioritySlot(row.queue, f.world, draft, 'applied').rootGoal, 15)
      throw Error('owned joined Route late apply fault')
    })
  try {
    assert.throws(() => late.tx.commit(), /owned joined Route late apply fault/)
    assert.equal(applied, 1)
    assertAppliedResourceUndo(f, before)
    assert.equal(f.references.allocationRevision() === revision, true)
    assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(row.queue, f.world, null).commonCell.key === oldCell, true)
  } finally {
    late.tx.rollback()
    late.registration.rollback()
  }
  const afterUndoOrder = f.order.queryRevision()
  assert.equal(
    afterUndoOrder,
    order + 2,
    'genuine Ground apply and undo advance its private epoch while restoring the exact before links',
  )
  const retry = prepareNpcCapturedRouteProbe(f, action, (draft: any) => {
    applied++
    assert.equal(
      api.matchesAuthorityOriginalNpcRunCapturedRouteRevision(f.world, row.route, actor, draft, f.references, revision),
      true,
    )
  })
  commit(retry.tx)
  assert.equal(applied, 2)
  assert.equal(inspect(f, 1).frames[0].goal, 15)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.order.queryRevision(), afterUndoOrder + 1)
  assert.throws(
    () => api.readAuthoritySourceGroundPreparedRouteRollbackRevision(f.order, late.links, order),
    /actual completed undo/,
    'a later genuine journal cannot turn an old receipt into latest-epoch approval',
  )
  assert.equal(
    api.matchesAuthorityOriginalNpcRunCapturedRouteRevision(
      f.world,
      row.route,
      actor,
      retry.draft(),
      f.references,
      revision,
    ),
    false,
    'publication/discard releases the temporary transition grant',
  )
})

test('ordinary same-registry Reference replacement still invalidates an actual sealed Route read', async t => {
  const f = await pumpFixture(t),
    row = f.owners[1],
    before = observation(f),
    revision = f.references.allocationRevision(),
    original = f.engine.host.prepareFinalizedWorld
  let registration: any,
    applied = 0
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const route = row.route.prepareFinalizedWorld(draft)
    assert.ok(route)
    registration = f.manager.prepareUnchangedEntityRegistration()
    const universe = f.mint(registration),
      references = f.references.prepareUniverse(registration.entityRegistry, universe, registration),
      registered = {
        preflightApply() {
          registration.preflight()
        },
        apply() {
          registration.apply()
          applied++
        },
        preflightRollback() {
          registration.preflight()
        },
        rollback() {
          registration.rollback()
        },
        publish() {
          registration.publish()
        },
        discard() {},
      }
    return api.prepareAuthorityWorldCommit([registered, references, route])
  }
  try {
    const tx = f.prepare((draft: any) => {
      row.route.selectedObjectFlags(draft)
    })
    assert.throws(() => tx.commit(), /route registry\/reference\/linked-order prefix changed/)
    assert.equal(applied, 1)
    assertAppliedResourceUndo(f, before)
    assert.equal(f.references.allocationRevision() === revision, true)
  } finally {
    f.engine.host.prepareFinalizedWorld = original
    registration?.rollback()
  }
})

test('joined Reference transition without a genuine sealed Ground journal still rejects actual Route row reads', async t => {
  const f = await pumpFixture(t),
    row = f.owners[1],
    actor = f.actors[1],
    item = sourcePickupItems(f)[0],
    before = observation(f),
    revision = f.references.allocationRevision(),
    order = f.order.queryRevision(),
    prepared = prepareNpcCapturedRouteProbe(
      f,
      (draft: any) => {
        row.route.selectedObjectFlags(draft)
        assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
      },
      undefined,
      false,
    )
  try {
    assert.throws(() => prepared.tx.commit(), /runtime allocation table changed without a link journal/)
    assertAppliedResourceUndo(f, before)
    assert.equal(f.references.allocationRevision() === revision, true)
    assert.equal(f.order.queryRevision(), order)
  } finally {
    prepared.tx.rollback()
    prepared.registration.rollback()
  }
})

// Actual Manager+World prefix owns the native provisional Queue receipts.
// This bounded case does not fabricate a receipt or execute a birth/restore.
test('actual changed-registry native World prefix quarantines retained15 before suppliers and releases an untouched provisional target', async t => {
  const f = await pumpFixture(t),
    actor = f.actors[1],
    row = f.owners[1],
    item = sourcePickupItems(f)[0],
    join = installNpcCaptureJoin(f)
  try {
    commit(
      f.prepare((draft: any) => {
        assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
      }),
    )
  } finally {
    join.close()
  }
  const before = observation(f),
    registry = f.manager.entities,
    revision = f.references.allocationRevision(),
    image = copy(movement(f)),
    target = image.actors.find((value: any) => value.sourcePath === actor.sourcePath).run.pickupTarget,
    slot = api.readAuthorityOriginalNpcRunGoalSlot(row.queue, f.world, null).commonCell.key,
    registration = f.manager.prepareStagedEntities([]),
    shadow = Object.getOwnPropertyDescriptor(row.queue, 'reserveRegistrationPrefix')
  assert.ok(target)
  assert.equal(target.slots.length, 5)
  assert.equal(inspect(f, 1).process, null)
  assert.equal(registration.entityRegistry === registry, false, 'the genuine Manager owns the changed candidate Map')
  let prefix: any,
    escaped: any,
    called = 0,
    shadows = 0
  Object.defineProperty(row.queue, 'reserveRegistrationPrefix', {
    configurable: true,
    value() {
      shadows++
      throw Error('unreached own native prefix replacement')
    },
  })
  try {
    prefix = api.prepareAuthorityOriginalSourceRegistrationPrefix(f.world, registration, registration.entityRegistry)
    assert.equal(shadows, 0, 'World enters the captured actual Queue bootstrap')
    assert.throws(
      () => api.inspectAuthorityOriginalNpcRunQueue(row.queue),
      /registration|outstanding|transaction|reserv/,
    )
    assert.throws(() => api.reviewAuthorityOriginalNpcRunRegistrationPrefix(row.queue, {}), /foreign|expired/)
    assert.throws(
      () => api.completeAuthorityOriginalSourceRegistrationPrefix(f.world, prefix),
      /operation|completion|active|nonreentrant/,
    )
    assert.throws(
      () =>
        api.withAuthorityOriginalSourceRegistrationSuppliers(f.world, { ...prefix }, () => {
          called++
        }),
      /foreign|expired/,
    )
    api.withAuthorityOriginalSourceRegistrationSuppliers(f.world, prefix, (operation: any, review: any) => {
      escaped = review
      assert.equal(typeof review, 'function')
      api.assertAuthorityOriginalSourceRegistrationOperation(f.world, prefix, operation)
      assert.throws(
        () => api.assertAuthorityOriginalSourceRegistrationOperation(f.world, prefix, {}),
        /operation|expired/,
      )
      assert.throws(
        () => api.reserveAuthorityOriginalNpcRunRegistrationPrefix(row.queue, f.world, prefix),
        /one-use|finish actual/,
      )
      assert.throws(
        () =>
          review(() => {
            called++
            return item.item.parent
          }),
        /normal registration semantic prefix is incomplete/,
      )
      assert.equal(called, 0, 'native reservation alone never admits a semantic supplier')
      api.completeAuthorityOriginalSourceRegistrationPrefix(f.world, prefix)
      assert.equal(
        review(() => item.item.parent),
        item.item.parent,
      )
    })
    assert.throws(
      () =>
        escaped(() => {
          called++
        }),
      /operation|expired/,
    )
    assert.equal(called, 0)
  } finally {
    if (prefix) api.disposeAuthorityOriginalSourceRegistrationPrefix(f.world, prefix)
    registration.rollback()
    if (shadow) Object.defineProperty(row.queue, 'reserveRegistrationPrefix', shadow)
    else Reflect.deleteProperty(row.queue, 'reserveRegistrationPrefix')
  }
  assertObservation(f, before)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(row.queue, f.world, null).commonCell.key === slot, true)
  assert.deepEqual(
    movement(f).actors.find((value: any) => value.sourcePath === actor.sourcePath).run.pickupTarget,
    target,
    'all five saved40-byte fields and target lineage remain exact',
  )
  assert.throws(
    () =>
      api.withAuthorityOriginalSourceRegistrationSuppliers(f.world, prefix, () => {
        called++
      }),
    /foreign|expired/,
  )
  assert.equal(called, 0)
})

test('actual native World retained-target dispatch is false before pickup true after maintained15 and false after real cleanup', async t => {
  const f = await pumpFixture(t),
    actor = f.actors[1],
    row = f.owners[1],
    item = sourcePickupItems(f)[0],
    before = observation(f),
    own = Object.getOwnPropertyDescriptor(f.world, 'hasRetainedNpcPickupTarget')
  let getters = 0
  Object.defineProperty(f.world, 'hasRetainedNpcPickupTarget', {
    configurable: true,
    get() {
      getters++
      throw Error('unreached public retained query getter')
    },
  })
  try {
    assert.equal(api.hasAuthorityOriginalSourceRetainedNpcPickupTarget(f.world), false)
    assertObservation(f, before, 'native dispatch query does not change any game state')
    assert.throws(
      () => api.hasAuthorityOriginalSourceRetainedNpcPickupTarget({ ...f.world }),
      /private|brand|receiver|declared/i,
    )
    const join = installNpcCaptureJoin(f)
    try {
      commit(
        f.prepare((draft: any) => {
          assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
        }),
      )
    } finally {
      join.close()
    }
    assert.equal(inspect(f, 1).frames[0].goal, 15)
    assert.equal(inspect(f, 1).process, null)
    assert.equal(api.hasAuthorityOriginalSourceRetainedNpcPickupTarget(f.world), true)
    assert.equal(api.hasAuthorityOriginalNpcRunRetainedPickupTarget(row.queue), true)
    commit(
      f.prepare((draft: any) => {
        assert.equal(api.arbitrateAuthorityOriginalNpcAgendaPickupPriority(f.world, actor, draft), 1)
      }),
    )
    assert.equal(inspect(f, 1).active, false)
    assert.equal(api.hasAuthorityOriginalSourceRetainedNpcPickupTarget(f.world), false)
    assert.equal(api.hasAuthorityOriginalNpcRunRetainedPickupTarget(row.queue), false)
    assert.equal(getters, 0, 'captured defining-owner query never dispatches a public getter')
  } finally {
    if (own) Object.defineProperty(f.world, 'hasRetainedNpcPickupTarget', own)
    else Reflect.deleteProperty(f.world, 'hasRetainedNpcPickupTarget')
  }
})

// Native Map requests are exercised only inside the actual changed-registration
// World and Reference preparation/operation. No test mints a successful request.
function nativeMapFault(error: unknown, predicate: (value: unknown) => boolean): boolean {
  const pending: unknown[] = [error],
    seen = new Set<unknown>()
  for (let at = 0; at < pending.length && at < 128; at++) {
    const value = pending[at]
    if (seen.has(value)) continue
    seen.add(value)
    if (predicate(value)) return true
    if (!value || typeof value !== 'object') continue
    for (const key of ['cause', 'errors']) {
      const field = Object.getOwnPropertyDescriptor(value, key)
      if (!field || !Object.hasOwn(field, 'value')) continue
      if (key === 'cause') pending.push(field.value)
      else if (Array.isArray(field.value))
        for (let i = 0; i < field.value.length && i < 32; i++) {
          const cell = Object.getOwnPropertyDescriptor(field.value, String(i))
          if (cell && Object.hasOwn(cell, 'value')) pending.push(cell.value)
        }
    }
  }
  return false
}
const nativeMapRaw = (error: unknown) =>
  nativeMapFault(
    error,
    value =>
      !!value &&
      typeof value === 'object' &&
      Object.getOwnPropertyDescriptor(value, 'code')?.value === 'UNSUPPORTED_RAW_PLANNING_DATA',
  )
const nativeMapRequestFault = (error: unknown) =>
  nativeMapFault(error, value => {
    if (!value || typeof value !== 'object') return false
    const message = Object.getOwnPropertyDescriptor(value, 'message')?.value
    return typeof message === 'string' && /another frame|native Map|request|invocation/.test(message)
  })
async function nativeMapWorld(
  t: import('node:test').TestContext,
  fixedInitialStructure = false,
  referenceOptions: Pick<
    import('./fixtures/original-npc-cohort-route-world.cts').OriginalNpcCohortRouteWorldOptions,
    'referenceControlledFirst'
  > = {},
) {
  let observed: any
  const f = await pumpFixture(t, 2, {
      referenceAnnex: true,
      ...(fixedInitialStructure ? { referenceFixedInitialStructure: true } : {}),
      ...referenceOptions,
      observeReferenceScope(scope) {
        observed = scope
      },
    }),
    item = sourcePickupItems(f)[0],
    actor = f.actors[1],
    join = installNpcCaptureJoin(f)
  try {
    commit(
      f.prepare((draft: any) => {
        assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
      }),
    )
  } finally {
    join.close()
  }
  f.references.currentNativeMap()
  assert.ok(observed)
  assert.equal(observed.maps === f.maps, true)
  assert.equal(observed.mapRows.length, 2)
  const scope = observed
  observed = null
  const before = observation(f),
    registry = f.manager.entities,
    revision = f.references.allocationRevision(),
    registration = f.manager.prepareStagedEntities([]),
    candidate = registration.entityRegistry,
    prefix = api.prepareAuthorityOriginalSourceRegistrationPrefix(f.world, registration, candidate)
  let prepared: any, universe: any
  const operation = <T,>(body: (review: any) => T): T =>
    api.withAuthorityOriginalSourceRegistrationSuppliers(f.world, prefix, (_operation: any, review: any) =>
      body(review),
    )
  try {
    operation(review => {
      api.completeAuthorityOriginalSourceRegistrationPrefix(f.world, prefix)
      universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initialWorld, registration }, review)
      prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
        f.references,
        candidate,
        universe,
        registration,
        review,
      )
      api.bindAuthorityOriginalSourceRegistrationReferences(f.world, prefix, prepared)
    })
  } catch (error) {
    prepared?.discard()
    if (!prepared) universe?.dispose()
    api.disposeAuthorityOriginalSourceRegistrationPrefix(f.world, prefix)
    registration.rollback()
    throw error
  }
  const run = <T,>(body: (review: any) => T): T =>
      operation(review =>
        api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, prepared, review, () => body(review)),
      ),
    read = () =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        prepared.allocations,
        f.references,
        f.manager,
        candidate,
        actor,
        'before',
        registration,
      )
  return {
    f,
    item,
    actor,
    scope,
    prepared,
    universe,
    registration,
    prefix,
    operation,
    run,
    read,
    close() {
      prepared.discard()
      api.disposeAuthorityOriginalSourceRegistrationPrefix(f.world, prefix)
      registration.rollback()
      assertObservation(f, before)
      assert.equal(f.manager.entities === registry, true)
      assert.equal(f.references.allocationRevision() === revision, true)
    },
  }
}

test('actual native World Map request preserves normal body review and refuses wrong reviewer copied and expired requests without dispatch', async t => {
  const p = await nativeMapWorld(t),
    f = p.f
  let bodies = 0,
    escaped: any,
    request: any
  try {
    p.run(review => {
      escaped = review
      assert.equal(
        review(() => {
          bodies++
          return 17
        }),
        17,
      )
      assert.equal(p.read().actor === p.actor, true)
    })
    assert.equal(bodies, 1)
    assert.throws(
      () =>
        escaped(() => {
          bodies++
        }, {}),
      /operation|expired/,
    )
    assert.equal(bodies, 1)
    // A genuine request made under a different input reviewer grants nothing to
    // this World. It is retained only to prove its later invocation has expired.
    assert.throws(
      () =>
        p.operation(review => {
          const wrong = <T,>(body: () => T, nativeRequest?: unknown): T => {
            if (nativeRequest !== undefined) {
              request = nativeRequest
              return review(() => {
                bodies++
                return body()
              }, nativeRequest)
            }
            return review(body)
          }
          api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, p.prepared, wrong, () => p.read())
        }),
      nativeMapRequestFault,
    )
    assert.ok(request)
    assert.equal(bodies, 1, 'the actual fixed branch never invokes the supplied replacement body')
    assert.throws(
      () =>
        p.operation(review =>
          review(
            () => {
              bodies++
              return 0
            },
            { ...request },
          ),
        ),
      nativeMapRequestFault,
    )
    assert.throws(
      () =>
        p.operation(review =>
          review(() => {
            bodies++
            return 0
          }, request),
        ),
      nativeMapRequestFault,
    )
    assert.equal(bodies, 1)
    p.run(() => assert.equal(p.read().actor === p.actor, true))
  } finally {
    p.close()
  }
})

test('actual native World Map preboundary catches a first pair iterator mutation before a second genuine map row can repair it', async t => {
  const p = await nativeMapWorld(t),
    first = p.scope.mapRows[0],
    second = p.scope.mapRows[1],
    parent = p.item.item.parent,
    a = Object.getOwnPropertyDescriptor(first, Symbol.iterator),
    b = Object.getOwnPropertyDescriptor(second, Symbol.iterator)
  let mutations = 0,
    repairs = 0,
    caught: unknown
  const restore = () => {
    p.item.item.parent = parent
    if (a) Object.defineProperty(first, Symbol.iterator, a)
    else Reflect.deleteProperty(first, Symbol.iterator)
    if (b) Object.defineProperty(second, Symbol.iterator, b)
    else Reflect.deleteProperty(second, Symbol.iterator)
  }
  try {
    assert.throws(
      () =>
        p.run(() => {
          Object.defineProperty(first, Symbol.iterator, {
            configurable: true,
            value() {
              let at = 0
              return {
                next() {
                  return at < 2 ? { done: false, value: first[at++] } : { done: true, value: undefined }
                },
                return() {
                  if (!mutations) {
                    mutations++
                    p.item.item.parent = parent === null ? 'native Map pending parent' : null
                  }
                  return { done: true, value: undefined }
                },
              }
            },
          })
          Object.defineProperty(second, Symbol.iterator, {
            configurable: true,
            value() {
              let at = 0
              return {
                next() {
                  if (mutations) {
                    repairs++
                    p.item.item.parent = parent
                  }
                  return at < 2 ? { done: false, value: second[at++] } : { done: true, value: undefined }
                },
              }
            },
          })
          try {
            p.read()
            assert.fail('real first iterator mutation must refuse before another row')
          } catch (error) {
            caught = error
            assert.equal(nativeMapRaw(error), true)
          } finally {
            restore()
          }
          assert.equal(mutations, 1)
          assert.equal(repairs, 0, 'the later pair never runs after the in-callee full preboundary')
          assert.throws(
            () => p.read(),
            error => error === caught,
            'repair cannot clear a caught operation fault',
          )
        }),
      nativeMapRaw,
    )
    assert.equal(mutations, 1)
    assert.equal(repairs, 0)
    p.run(() => assert.equal(p.read().actor === p.actor, true))
  } finally {
    restore()
    p.close()
  }
})

test('actual native World Map keeps full custom DATA get closes and preserves a thrown undefined before honest retry', async t => {
  const p = await nativeMapWorld(t),
    maps = p.f.manager.prototypes,
    own = Object.getOwnPropertyDescriptor(maps, 'get'),
    parent = p.item.item.parent
  let calls = 0
  const restore = () => {
    p.item.item.parent = parent
    if (own) Object.defineProperty(maps, 'get', own)
    else Reflect.deleteProperty(maps, 'get')
  }
  try {
    assert.throws(
      () =>
        p.run(() => {
          Object.defineProperty(maps, 'get', {
            configurable: true,
            value() {
              calls++
              p.item.item.parent = parent === null ? 'custom Map pending parent' : null
              throw undefined
            },
          })
          try {
            assert.throws(
              () => p.read(),
              error => nativeMapRaw(error) && nativeMapFault(error, value => value === undefined),
            )
          } finally {
            restore()
          }
        }),
      error => nativeMapRaw(error) && nativeMapFault(error, value => value === undefined),
    )
    assert.equal(calls, 1, 'unknown DATA get keeps the real reviewed fallback')
    p.run(() => assert.equal(p.read().actor === p.actor, true))
  } finally {
    restore()
    p.close()
  }
})

const nativeMapRawDetail = (error: unknown, detail: RegExp) =>
  nativeMapFault(error, value => {
    if (!value || typeof value !== 'object') return false
    const code = Object.getOwnPropertyDescriptor(value, 'code'),
      message = Object.getOwnPropertyDescriptor(value, 'message')
    return (
      !!code &&
      Object.hasOwn(code, 'value') &&
      code.value === 'UNSUPPORTED_RAW_PLANNING_DATA' &&
      !!message &&
      Object.hasOwn(message, 'value') &&
      typeof message.value === 'string' &&
      detail.test(message.value)
    )
  })

test('actual native Map preboundary sees an unwatched type getter before native prototype lookup and later component repair', async t => {
  const p = await nativeMapWorld(t),
    f = p.f,
    actor = f.actors.find((value: any) => value !== f.player && value !== f.backendOptions.target),
    parent = p.item.item.parent,
    base = actor?.base,
    components = actor?.components,
    type = base?.type,
    typeDescriptor = base && Object.getOwnPropertyDescriptor(base, 'type'),
    everyDescriptor = components && Object.getOwnPropertyDescriptor(components, 'every'),
    nativeEvery = Array.prototype.every
  assert.ok(actor && base && components, 'actual Source actor outside the World player/target Base recipe exists')
  assert.equal(
    !typeDescriptor || typeDescriptor.configurable,
    true,
    'never weaken a fixed Source descriptor for this boundary test',
  )
  assert.equal(!everyDescriptor || everyDescriptor.configurable, true)
  let mutations = 0,
    repairs = 0,
    caught: unknown
  const read = () =>
    api.readAuthorityRuntimeReferenceCandidateSelectedMember(
      p.prepared.allocations,
      f.references,
      f.manager,
      p.registration.entityRegistry,
      actor,
      'before',
      p.registration,
    )
  const restore = () => {
    p.item.item.parent = parent
    if (typeDescriptor) Object.defineProperty(base, 'type', typeDescriptor)
    else Reflect.deleteProperty(base, 'type')
    if (everyDescriptor) Object.defineProperty(components, 'every', everyDescriptor)
    else Reflect.deleteProperty(components, 'every')
  }
  try {
    assert.throws(
      () =>
        p.run(() => {
          Object.defineProperty(base, 'type', {
            configurable: true,
            get() {
              mutations++
              p.item.item.parent = parent === null ? 'native prototype-get preboundary parent' : null
              return type
            },
          })
          Object.defineProperty(components, 'every', {
            configurable: true,
            value: function (...args: unknown[]) {
              repairs++
              p.item.item.parent = parent
              return Reflect.apply(nativeEvery, this, args)
            },
          })
          try {
            read()
            assert.fail('the actual type getter must fail at the following native Map preboundary')
          } catch (error) {
            caught = error
            assert.equal(nativeMapRawDetail(error, /parent/), true)
          } finally {
            restore()
          }
          assert.equal(mutations, 1)
          assert.equal(repairs, 0, 'later components.every cannot repair the getter observation')
          assert.throws(
            read,
            error => error === caught,
            'a caught fault is still the exact first frame fault after repair',
          )
        }),
      error => nativeMapRawDetail(error, /parent/),
    )
    assert.equal(mutations, 1)
    assert.equal(repairs, 0)
    p.run(() => assert.equal(read().actor === actor, true))
  } finally {
    restore()
    p.close()
  }
})

/** A genuine factory prefix before its first Reference receipt exists. This
 * keeps preparation tests on the real private nonce/State/epoch path. */
async function nativeMapPreparingWorld(t: import('node:test').TestContext) {
  let observed: any
  const f = await pumpFixture(t, 2, {
      referenceAnnex: true,
      observeReferenceScope(scope) {
        observed = scope
      },
    }),
    item = sourcePickupItems(f)[0],
    actor = f.actors[1],
    join = installNpcCaptureJoin(f)
  try {
    commit(
      f.prepare((draft: any) => {
        assert.equal(api.requestAuthorityOriginalNpcPickup(f.world, actor, item, draft), 1)
      }),
    )
  } finally {
    join.close()
  }
  f.references.currentNativeMap()
  assert.ok(observed)
  assert.equal(observed.mapRows.length, 2)
  const scope = observed
  observed = null
  const before = observation(f),
    beforeRegistry = f.manager.entities,
    revision = f.references.allocationRevision(),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    prefix = api.prepareAuthorityOriginalSourceRegistrationPrefix(f.world, registration, registry),
    operation = <T,>(body: (review: any) => T): T =>
      api.withAuthorityOriginalSourceRegistrationSuppliers(f.world, prefix, (_operation: any, review: any) =>
        body(review),
      )
  let universe: any,
    prepared: any,
    members: any[] = []
  operation(review => {
    api.completeAuthorityOriginalSourceRegistrationPrefix(f.world, prefix)
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initialWorld, registration }, review)
    members = api.readAuthorityReferenceUniverse(universe, f.manager, registry, review)
  })
  return {
    f,
    item,
    scope,
    registration,
    registry,
    prefix,
    members,
    operation,
    prepare(review: any) {
      prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
        f.references,
        registry,
        universe,
        registration,
        review,
      )
      api.bindAuthorityOriginalSourceRegistrationReferences(f.world, prefix, prepared)
      return prepared
    },
    close() {
      prepared?.discard()
      if (!prepared) universe?.dispose()
      api.disposeAuthorityOriginalSourceRegistrationPrefix(f.world, prefix)
      registration.rollback()
      assertObservation(f, before)
      assert.equal(f.manager.entities === beforeRegistry, true)
      assert.equal(f.references.allocationRevision() === revision, true)
    },
  }
}
function nativeMapBindingStack(): boolean {
  const stack = new Error().stack
  return typeof stack === 'string' && stack.slice(0, 8192).includes('#bindingBody')
}
async function assertNativeMapPreparingBindingFault(t: import('node:test').TestContext, combined: boolean) {
  const p = await nativeMapPreparingWorld(t),
    f = p.f,
    actor = f.player,
    part = actor.visual,
    ordinal = p.members.findIndex((member: any) => member.entity === actor),
    field = Object.getOwnPropertyDescriptor(part, '_prototype'),
    oldPrototype = Reflect.get(part, '_prototype'),
    parent = p.item.item.parent,
    first = p.scope.mapRows[0],
    second = p.scope.mapRows[1],
    a = Object.getOwnPropertyDescriptor(first, Symbol.iterator),
    b = Object.getOwnPropertyDescriptor(second, Symbol.iterator),
    nativeIterator = Array.prototype[Symbol.iterator]
  assert.ok(part && ordinal >= 0, 'actual Universe member order includes the current controlled allocation')
  assert.equal(!field || field.configurable, true, 'this negative test never weakens a fixed component alias')
  let bindingRows = 0,
    mutations = 0,
    repairs = 0,
    late = 0,
    caught: unknown
  const restorePart = () => {
    if (field) Object.defineProperty(part, '_prototype', field)
    else Reflect.deleteProperty(part, '_prototype')
    p.item.item.parent = parent
  }
  const restore = () => {
    restorePart()
    if (a) Object.defineProperty(first, Symbol.iterator, a)
    else Reflect.deleteProperty(first, Symbol.iterator)
    if (b) Object.defineProperty(second, Symbol.iterator, b)
    else Reflect.deleteProperty(second, Symbol.iterator)
  }
  const rawFault = (error: unknown) =>
    nativeMapRawDetail(error, /_prototype/) && (!combined || nativeMapRawDetail(error, /parent/))
  try {
    assert.throws(
      () =>
        p.operation(review => {
          Object.defineProperty(first, Symbol.iterator, {
            configurable: true,
            value: function () {
              const inBinding = nativeMapBindingStack(),
                current = inBinding ? bindingRows++ : -1
              if (inBinding && current === ordinal && !mutations) {
                mutations++
                Object.defineProperty(part, '_prototype', {
                  configurable: true,
                  enumerable: field?.enumerable ?? true,
                  writable: true,
                  value: oldPrototype === null ? undefined : null,
                })
                if (combined) p.item.item.parent = parent === null ? 'native preparing independent World operand' : null
              }
              return Reflect.apply(nativeIterator, this, [])
            },
          })
          Object.defineProperty(second, Symbol.iterator, {
            configurable: true,
            value: function () {
              if (mutations) {
                repairs++
                restorePart()
              }
              return Reflect.apply(nativeIterator, this, [])
            },
          })
          try {
            p.prepare(review)
            assert.fail('real preparing BindingRaw must fail before a later pair repairs')
          } catch (error) {
            caught = error
            assert.equal(rawFault(error), true)
          } finally {
            restore()
          }
          assert.equal(bindingRows, ordinal + 1, 'the mutation armed at the actor derived from actual Universe order')
          assert.equal(mutations, 1)
          assert.equal(repairs, 0)
          let latched: unknown,
            latchedSeen = false
          try {
            review(() => {
              late++
            })
          } catch (error) {
            latchedSeen = true
            latched = error
            assert.equal(
              nativeMapFault(caught, value => value === error),
              true,
              'the first World latch is an exact node of the preparation fault tree',
            )
          }
          assert.equal(latchedSeen, true, 'repair does not reactivate the failed World operation')
          assert.throws(
            () =>
              review(() => {
                late++
              }),
            error => error === latched,
            'repeated calls preserve that exact first World latch',
          )
        }),
      rawFault,
    )
    assert.equal(mutations, 1)
    assert.equal(repairs, 0)
    assert.equal(late, 0)
    p.operation(review => {
      const prepared = p.prepare(review)
      assert.ok(prepared.allocations)
    })
  } finally {
    restore()
    p.close()
  }
}
test('genuine preparing native Map prechecks catch current BindingRaw independently of unchanged World pose facts', async t => {
  await assertNativeMapPreparingBindingFault(t, false)
})
test('genuine preparing native Map prechecks retain both BindingRaw and World Raw errors before a later repair', async t => {
  await assertNativeMapPreparingBindingFault(t, true)
})

const fixedWorldRows = (rows: any[]) =>
  rows.map(value => ({
    key: value.row.key,
    actor: value.actor?.sourcePath ?? null,
    incarnation: value.row.incarnation,
    handle: { low: value.row.handle.low, high: value.row.handle.high },
  }))
test('actual structured Source World reads genuine mixed prepared rows through its unchanged reviewer and retries without physical writes', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    read = () =>
      api.readAuthorityRuntimeReferenceCandidate(
        p.prepared.allocations,
        f.references,
        f.manager,
        p.registration.entityRegistry,
      ),
    before = hash(JSON.stringify(f.references.snapshot()))
  try {
    for (const actor of [f.player, f.npc, ...f.actors]) {
      const proof = api.getFixedAllocationStructure(f.manager, actor)
      assert.ok(proof)
      assert.equal(api.isFixedAllocationStructureIdentityCallbackFree(proof, f.manager, actor), true)
    }
    assert.equal(
      api.getFixedAllocationStructure(f.manager, p.item),
      null,
      'real inventory prototype exclusion preserves a genuine mixed unstructured target',
    )
    const first = p.run(() => read()),
      second = p.run(() => read())
    assert.equal(first.filter((value: any) => value.actor).length, f.manager.entities.size)
    assert.deepEqual(fixedWorldRows(second), fixedWorldRows(first))
    assert.equal(hash(JSON.stringify(f.references.snapshot())), before)
  } finally {
    p.close()
  }
})

test('actual World supplier boundary preserves undefined plus independent physical postfault around a real fixed binding perform', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    parent = p.item.item.parent,
    read = () =>
      api.readAuthorityRuntimeReferenceCandidate(
        p.prepared.allocations,
        f.references,
        f.manager,
        p.registration.entityRegistry,
      )
  let reached = 0,
    failed = false,
    caught: unknown,
    late = 0
  try {
    try {
      p.operation(realReview => {
        // This is an explicit request-aware Ref observer inside the real World
        // supplier boundary. It does NOT replace/spoof the private World reviewer
        // identity and is not a private fixed-request postbranch fault injection.
        const observer = <T,>(body: () => T, request?: unknown): T => {
          if (!request) return realReview(body)
          const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
          return realReview(() => {
            const result = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
            if (info.kind === 'fixed-binding-run') {
              reached++
              p.item.item.parent = parent === null ? 'owned fixed observer parent' : null
              throw undefined
            }
            return result
          })
        }
        try {
          api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, p.prepared, observer, read)
        } finally {
          p.item.item.parent = parent
        }
      })
    } catch (error) {
      failed = true
      caught = error
    }
    assert.equal(failed, true)
    assert.equal(reached, 1, 'actual admitted fixed primitive completed before the observer fault')
    assert.equal(
      nativeMapFault(caught, value => value === undefined),
      true,
    )
    assert.equal(nativeMapRawDetail(caught, /parent/), true)
    p.run(() => {
      late++
      assert.equal(read().filter((value: any) => value.actor).length, f.manager.entities.size)
    })
    assert.equal(late, 1, 'a restored physical operand admits a fresh genuine World/Reference operation')
  } finally {
    p.item.item.parent = parent
    p.close()
  }
})

async function nativeInitialMemberFixture(t: import('node:test').TestContext) {
  const f = await pumpFixture(t, 2, { referenceAnnex: true, referenceFixedInitialStructure: true }),
    universe = api.captureAuthorityReferenceUniverse({ initial: f.initialWorld }),
    members = api.readAuthorityReferenceUniverse(universe, f.manager, f.manager.entities),
    member = members.find(
      (value: any) =>
        value.lineage.kind === 'initial-source' && api.getFixedAllocationStructure(f.manager, value.entity),
    )
  assert.ok(member, 'actual native Source row with a genuine fixed allocation is present')
  return {
    f,
    universe,
    member,
    query: (review: any) =>
      api.isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
        member,
        universe,
        f.manager,
        f.manager.entities,
        review,
      ),
    invoke: (review: any) =>
      api.reviewAuthorityReferenceUniverseInitialMemberNative(member, universe, f.manager, f.manager.entities, review),
    close() {
      universe.dispose()
    },
  }
}
test('native initial member operation calls the original supplied-review method and keeps real Source validation without inner callbacks', async t => {
  const p = await nativeInitialMemberFixture(t),
    f = p.f,
    registry = f.manager.entities,
    revision = f.references.allocationRevision()
  let reviews = 0
  const review = <T,>(body: () => T): T => {
    reviews++
    return body()
  }
  try {
    assert.equal(p.query(review), true)
    assert.equal(reviews, 0, 'metadata eligibility never calls the supplied review')
    p.member.assertCurrent(review)
    assert.equal(
      reviews,
      2,
      'unchanged original method independently executes its fixed and Source supplier boundaries',
    )
    p.invoke(review)
    assert.equal(
      reviews,
      2,
      'native operation retains the same review argument but only known internal validators are direct',
    )
    p.member.assertCurrent(review)
    assert.equal(reviews, 4, 'ordinary calls retain their full original path after native context clears')
    assert.equal(f.manager.entities === registry, true)
    assert.equal(f.references.allocationRevision() === revision, true)
  } finally {
    p.close()
  }
})
test('native initial member operation refuses copied foreign expired and absent-review tuples without getters before honest retry', async t => {
  const p = await nativeInitialMemberFixture(t),
    f = p.f,
    review = <T,>(body: () => T): T => body(),
    other = api.captureAuthorityReferenceUniverse({ initial: f.initialWorld })
  let traps = 0
  try {
    const copy = Object.freeze({ ...p.member }),
      proxy = new Proxy(p.member, {
        get() {
          traps++
          throw Error('unreached member Proxy')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached member descriptor')
        },
      }),
      reviewProxy = new Proxy(review, {
        apply() {
          traps++
          throw Error('unreached review Proxy')
        },
        get() {
          traps++
          throw Error('unreached review property')
        },
      })
    assert.equal(
      p.query(undefined),
      false,
      'legacy no-review mode is not covered by this supplied-review metadata role',
    )
    assert.throws(() => p.invoke(undefined), /original synchronous review/)
    assert.throws(
      () =>
        api.reviewAuthorityReferenceUniverseInitialMemberNative(
          copy,
          p.universe,
          f.manager,
          f.manager.entities,
          review,
        ),
      /provider metadata changed/,
    )
    assert.throws(
      () =>
        api.reviewAuthorityReferenceUniverseInitialMemberNative(
          proxy,
          p.universe,
          f.manager,
          f.manager.entities,
          review,
        ),
      /provider metadata changed/,
    )
    assert.throws(
      () =>
        api.reviewAuthorityReferenceUniverseInitialMemberNative(p.member, other, f.manager, f.manager.entities, review),
      /provider metadata changed/,
    )
    assert.throws(
      () =>
        api.reviewAuthorityReferenceUniverseInitialMemberNative(
          p.member,
          p.universe,
          f.manager,
          new Map(f.manager.entities),
          review,
        ),
      /provider metadata changed/,
    )
    const controlled = api
      .readAuthorityReferenceUniverse(p.universe, f.manager, f.manager.entities)
      .find((value: any) => value.lineage.kind === 'controlled')
    assert.ok(controlled)
    assert.throws(
      () =>
        api.reviewAuthorityReferenceUniverseInitialMemberNative(
          controlled,
          p.universe,
          f.manager,
          f.manager.entities,
          review,
        ),
      /provider metadata changed/,
    )
    assert.throws(() => p.invoke(reviewProxy), /original synchronous review/)
    assert.equal(traps, 0)
    p.invoke(review)
    p.member.assertCurrent(review)
    other.dispose()
    assert.throws(
      () =>
        api.reviewAuthorityReferenceUniverseInitialMemberNative(p.member, other, f.manager, f.manager.entities, review),
      /provider metadata changed/,
    )
    p.invoke(review)
  } finally {
    other.dispose()
    p.close()
  }
  assert.throws(() => p.invoke(review), /provider metadata changed/)
})
test('native initial member operation rejects fresh physical admission drift and clears its scope before original and native retries', async t => {
  const p = await nativeInitialMemberFixture(t),
    f = p.f,
    review = <T,>(body: () => T): T => body()
  let calls = 0
  try {
    assert.equal(p.query(review), true)
    const [id, saved] = Array.from(f.maps.entries()).at(-1)! as [string, unknown]
    f.maps.delete(id)
    try {
      assert.equal(p.query(review), false)
      assert.throws(() => p.invoke(review), /provider metadata changed/)
    } finally {
      f.maps.set(id, saved)
    }
    p.member.assertCurrent(review)
    p.invoke(review)
    const unknown = <T,>(_body: () => T): T => {
      calls++
      throw undefined
    }
    assert.equal(p.query(unknown), true, 'ordinary function eligibility is not callback-purity approval')
    p.invoke(unknown)
    assert.equal(calls, 0, 'the explicit fixed operation never invokes an arbitrary review body')
    p.member.assertCurrent(review)
    p.invoke(review)
    assert.equal(p.query(review), true)
  } finally {
    p.close()
  }
})

function currentBindingWorldSource(p: any) {
  const f = p.f,
    rows = f.references.snapshot().rows
  for (const row of rows)
    if (row.sourceRowKey) {
      const current = f.references.allocationRow(row.handle)
      if (current?.actor && api.getFixedAllocationStructure(f.manager, current.actor))
        return { actor: current.actor, handle: row.handle, read: () => f.references.allocationRow(row.handle) }
    }
  assert.fail('the actual loaded Source fixture must have a fixed selected Source actor')
}
test('actual World current Source binding reads preserve complete mixed registration and unchanged authoritative state', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    source = currentBindingWorldSource(p),
    before = hash(JSON.stringify(f.references.snapshot()))
  try {
    const first = p.run(() => source.read()),
      retry = p.run(() => source.read())
    assert.equal(first.actor === source.actor, true)
    assert.equal(retry.actor === source.actor, true)
    assert.equal(
      api.isFixedAllocationStructureIdentityCallbackFree(
        api.getFixedAllocationStructure(f.manager, source.actor),
        f.manager,
        source.actor,
      ),
      true,
    )
    assert.equal(
      p.run(() => f.references.allocationFor(f.player)).actor === f.player,
      true,
      'controlled non-Source member keeps the original path',
    )
    assert.equal(api.getFixedAllocationStructure(f.manager, p.item), null)
    assert.equal(
      p.run(() => f.references.allocationFor(p.item)).actor === p.item,
      true,
      'excluded Item remains a genuine unstructured row',
    )
    assert.equal(hash(JSON.stringify(f.references.snapshot())), before)
  } finally {
    p.close()
  }
})

test('actual World observer boundary preserves undefined and independent physical postfault around a current binding perform', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    source = currentBindingWorldSource(p),
    parent = p.item.item.parent
  let reached = 0,
    failed = false,
    caught: unknown
  try {
    try {
      p.operation(realReview => {
        // This explicit request-aware observer calls the ordinary real World
        // supplier boundary. It neither spoofs the genuine World review identity
        // nor injects a fault into the callback-free private performer body.
        const observer = <T,>(body: () => T, request?: unknown): T => {
          if (!request) return realReview(body)
          const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
          if (info.kind === 'fixed-current-allocation') return realReview(body)
          return realReview(() => {
            const actual = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
            if (info.kind === 'fixed-current-binding') {
              reached++
              p.item.item.parent = parent === null ? 'owned current binding observer parent' : null
              throw undefined
            }
            return actual
          })
        }
        try {
          api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, p.prepared, observer, source.read)
        } finally {
          p.item.item.parent = parent
        }
      })
    } catch (error) {
      failed = true
      caught = error
    }
    assert.equal(failed, true)
    assert.equal(reached, 1)
    assert.equal(
      nativeMapFault(caught, value => value === undefined),
      true,
    )
    assert.equal(nativeMapRawDetail(caught, /parent/), true)
    p.run(() =>
      assert.equal(
        source.read().actor === source.actor,
        true,
        'fresh genuine World and Reference scopes recover after restoration',
      ),
    )
  } finally {
    p.item.item.parent = parent
    p.close()
  }
})

const nativeUniverseRows = (rows: any[]) =>
  rows.map(value => ({
    key: value.key,
    path: value.entity.sourcePath,
    active: value.active,
    lineage: { ...value.lineage },
  }))
async function nativeUniverseReadFixture(t: import('node:test').TestContext) {
  const p = await nativeInitialMemberFixture(t),
    f = p.f,
    ordinary = (review: any) => api.readAuthorityReferenceUniverse(p.universe, f.manager, f.manager.entities, review),
    native = (review: any) =>
      api.readAuthorityReferenceUniverseNative(p.universe, f.manager, f.manager.entities, review)
  const descriptor = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'get')!,
    weakGet = WeakMap.prototype.get
  let binding: any
  try {
    Object.defineProperty(WeakMap.prototype, 'get', {
      ...descriptor,
      value: function (this: unknown, key: unknown) {
        const value = Reflect.apply(weakGet, this, [key])
        if (key === p.universe) binding = value
        return value
      },
    })
    ordinary(<T,>(body: () => T): T => body())
  } finally {
    Object.defineProperty(WeakMap.prototype, 'get', descriptor)
  }
  assert.ok(binding, 'the unchanged original reader exposed only its actual private lookup receiver')
  const rows = Array.from(binding.rows.values()) as any[],
    row = rows.find(value => !value.allocation.structure) ?? rows.at(-1)
  assert.ok(row)
  return { ...p, ordinary, native, binding, outputRow: row, outputRef: row.allocation.entity }
}
test('named native Universe read preserves actual full rows and returned original member callbacks with partial fixed Source review reduction', async t => {
  const p = await nativeUniverseReadFixture(t),
    f = p.f,
    registry = f.manager.entities,
    revision = f.references.allocationRevision()
  let oldCalls = 0,
    newCalls = 0
  const oldReview = <T,>(body: () => T): T => {
      oldCalls++
      return body()
    },
    newReview = <T,>(body: () => T): T => {
      newCalls++
      return body()
    }
  try {
    assert.equal(
      api.isAuthorityReferenceUniverseNativeReadMetadataCurrent(p.universe, f.manager, registry, newReview),
      true,
    )
    const original = p.ordinary(oldReview),
      native = p.native(newReview)
    assert.deepEqual(nativeUniverseRows(native), nativeUniverseRows(original))
    assert.equal(native.length, f.manager.entities.size)
    assert.ok(newCalls < oldCalls, 'only genuine initial fixed Source rows remove their two known wrapper callbacks')
    const selected = native.find(
      (value: any) =>
        value.lineage.kind === 'initial-source' && api.getFixedAllocationStructure(f.manager, value.entity),
    )
    assert.ok(selected)
    const before = newCalls
    selected.assertCurrent(newReview)
    assert.equal(
      newCalls,
      before + 2,
      'returned member is the unchanged original cap/key method with full ordinary reviews',
    )
    const beforeSecond = newCalls
    assert.deepEqual(nativeUniverseRows(p.native(newReview)), nativeUniverseRows(original))
    assert.equal(newCalls - beforeSecond, before)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(f.references.allocationRevision() === revision, true)
    const copiedRegistry = new Map(registry)
    let ordinaryFault: any, nativeFault: any
    try {
      api.readAuthorityReferenceUniverse(p.universe, f.manager, copiedRegistry, newReview)
    } catch (error) {
      ordinaryFault = error
    }
    try {
      api.readAuthorityReferenceUniverseNative(p.universe, f.manager, copiedRegistry, newReview)
    } catch (error) {
      nativeFault = error
    }
    assert.ok(ordinaryFault && nativeFault)
    assert.equal(
      nativeFault instanceof AggregateError,
      false,
      'an immutable wrong tuple preserves the original leaf fault before any native context/tail',
    )
    assert.equal(nativeFault.message, ordinaryFault.message)
    assert.equal(nativeFault.code, ordinaryFault.code)
  } finally {
    p.close()
  }
})
test('named native Universe read retains unknown iterator freeze and output-deref callbacks and exact fallback tail ordering', async t => {
  const p = await nativeUniverseReadFixture(t),
    f = p.f,
    rows = p.binding.rows,
    iterator = Object.getOwnPropertyDescriptor(rows, Symbol.iterator),
    nativeIterator = Map.prototype[Symbol.iterator],
    freeze = Object.getOwnPropertyDescriptor(Object, 'freeze')!,
    nativeFreeze = freeze.value,
    reference = p.outputRef,
    deref = Object.getOwnPropertyDescriptor(reference, 'deref'),
    nativeDeref = WeakRef.prototype.deref
  let iteratorCalls = 0,
    freezeCalls = 0,
    reviewCalls = 0,
    outputCalls = 0,
    seen = false,
    tailCalls = 0,
    firstComplete = false
  const review = <T,>(body: () => T): T => {
      reviewCalls++
      if (seen) tailCalls++
      return body()
    },
    restoreOutput = () => {
      if (deref) Object.defineProperty(reference, 'deref', deref)
      else Reflect.deleteProperty(reference, 'deref')
    }
  try {
    Object.defineProperty(rows, Symbol.iterator, {
      configurable: true,
      value: function (this: unknown) {
        iteratorCalls++
        return Reflect.apply(nativeIterator, this, [])
      },
    })
    Object.defineProperty(Object, 'freeze', {
      ...freeze,
      value: function (this: unknown, value: unknown) {
        freezeCalls++
        return Reflect.apply(nativeFreeze, this, [value])
      },
    })
    const original = nativeUniverseRows(p.ordinary(review)),
      counts = { iterator: iteratorCalls, freeze: freezeCalls, review: reviewCalls }
    iteratorCalls = 0
    freezeCalls = 0
    reviewCalls = 0
    assert.equal(
      api.isAuthorityReferenceUniverseNativeReadMetadataCurrent(p.universe, f.manager, f.manager.entities, review),
      false,
    )
    assert.deepEqual(nativeUniverseRows(p.native(review)), original)
    assert.equal(iteratorCalls, counts.iterator)
    assert.equal(freezeCalls, counts.freeze)
    assert.equal(reviewCalls, counts.review, 'unproved loop plumbing retains exact original semantic callbacks')
    firstComplete = true
  } finally {
    if (iterator) Object.defineProperty(rows, Symbol.iterator, iterator)
    else Reflect.deleteProperty(rows, Symbol.iterator)
    Object.defineProperty(Object, 'freeze', freeze)
    if (!firstComplete) p.close()
  }
  try {
    Object.defineProperty(reference, 'deref', {
      configurable: true,
      value: function (this: unknown) {
        outputCalls++
        seen = true
        return Reflect.apply(nativeDeref, this, [])
      },
    })
    seen = false
    tailCalls = 0
    const original = nativeUniverseRows(p.ordinary(review)),
      expectedTail = tailCalls
    assert.equal(outputCalls, 1)
    seen = false
    tailCalls = 0
    outputCalls = 0
    assert.deepEqual(nativeUniverseRows(p.native(review)), original)
    assert.equal(outputCalls, 1, 'the actual original output WeakRef method still executes exactly once')
    assert.equal(
      tailCalls,
      expectedTail,
      'after unproved output dispatch the rest of this read keeps exact old callback order/count',
    )
  } finally {
    restoreOutput()
    p.close()
  }
})
test('named native Universe read preserves actual unknown output thrown undefined and clears both contexts before fresh original and native retries', async t => {
  const p = await nativeUniverseReadFixture(t),
    f = p.f,
    reference = p.outputRef,
    deref = Object.getOwnPropertyDescriptor(reference, 'deref'),
    review = <T,>(body: () => T): T => body()
  let calls = 0,
    failed = false,
    caught: unknown
  try {
    try {
      Object.defineProperty(reference, 'deref', {
        configurable: true,
        value() {
          calls++
          throw undefined
        },
      })
      try {
        p.native(review)
      } catch (error) {
        failed = true
        caught = error
      }
    } finally {
      if (deref) Object.defineProperty(reference, 'deref', deref)
      else Reflect.deleteProperty(reference, 'deref')
    }
    assert.equal(failed, true)
    assert.equal(
      caught,
      undefined,
      'a thrown undefined from the genuine original output dispatch is not a successful return',
    )
    assert.equal(calls, 1)
    assert.equal(
      api.isAuthorityReferenceUniverseNativeReadMetadataCurrent(p.universe, f.manager, f.manager.entities, review),
      true,
    )
    const original = p.ordinary(review)
    assert.deepEqual(nativeUniverseRows(p.native(review)), nativeUniverseRows(original))
    p.invoke(review)
    p.member.assertCurrent(review)
  } finally {
    p.close()
  }
})

// Stack observations are bounded TEST-only labels, never authority or a getter
// into the native context. The actual known row callback occurs before reviewMember.
function initialDataBoundary(): boolean {
  const stack = new Error().stack
  return (
    typeof stack === 'string' &&
    stack.length < 32768 &&
    stack.includes('readAuthorityReferenceUniverse') &&
    !stack.includes('reviewMember') &&
    !stack.includes('reviewAllocationWithSuppliers') &&
    !stack.includes('classify')
  )
}
const initialDataMessage = (error: unknown, message: RegExp) =>
  nativeMapFault(
    error,
    value =>
      !!value &&
      typeof value === 'object' &&
      typeof Object.getOwnPropertyDescriptor(value, 'message')?.value === 'string' &&
      message.test(Object.getOwnPropertyDescriptor(value, 'message')!.value),
  )
function initialDataBinding(universe: any, manager: any, registry: any) {
  const descriptor = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'get')!,
    get = descriptor.value
  let binding: any
  try {
    Object.defineProperty(WeakMap.prototype, 'get', {
      ...descriptor,
      value: function (this: unknown, key: unknown) {
        const value = Reflect.apply(get, this, [key])
        if (key === universe) binding = value
        return value
      },
    })
    api.readAuthorityReferenceUniverse(universe, manager, registry, (body: () => unknown) => body())
  } finally {
    Object.defineProperty(WeakMap.prototype, 'get', descriptor)
  }
  assert.ok(binding, 'only the genuine original reader observes its private lookup receiver')
  return binding
}
function initialDataMembers(universe: any, manager: any, registry: any) {
  const rows = api.readAuthorityReferenceUniverse(universe, manager, registry, (body: () => unknown) =>
      body(),
    ) as any[],
    mutable = rows.filter(
      member => member.lineage.kind === 'initial-source' && !api.getFixedAllocationStructure(manager, member.entity),
    )
  assert.ok(mutable.length > 0, 'fixture contains genuine excluded initial Source allocations')
  return { rows, mutable }
}
function initialDataCache(token: any) {
  const selector = typeof token === 'string' ? token : token.componentName || token.name,
    descriptor = Object.getOwnPropertyDescriptor(Map.prototype, 'get')!,
    get = descriptor.value
  let cache: any
  assert.equal(typeof selector, 'string')
  try {
    Object.defineProperty(Map.prototype, 'get', {
      ...descriptor,
      value: function (this: unknown, key: unknown) {
        if (key === selector) cache = this
        return Reflect.apply(get, this, [key])
      },
    })
    api.Entity.componentToName(token)
  } finally {
    Object.defineProperty(Map.prototype, 'get', descriptor)
  }
  assert.ok(cache instanceof Map, 'the original component method exposes only its actual private cache receiver')
  return { cache, selector }
}
function initialDataRestore(object: any, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(object, key, descriptor)
  else Reflect.deleteProperty(object, key)
}
function initialDataWorldRead(
  p: any,
  observe?: (body: () => unknown, boundary: boolean) => unknown,
  enter?: (boundary: boolean) => void,
) {
  return p.run(() => {
    const review = (body: () => unknown): unknown => {
      const boundary = initialDataBoundary()
      enter?.(boundary)
      return api.reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier(p.f.references, p.prepared, () =>
        observe ? observe(body, boundary) : body(),
      )
    }
    return api.readAuthorityReferenceUniverseNative(p.universe, p.f.manager, p.registration.entityRegistry, review)
  }) as any[]
}

test('initial DATA Source reads use one void row boundary retain original members and allow mutable values without identity protection', async t => {
  const p = await nativeUniverseReadFixture(t),
    f = p.f,
    { rows, mutable } = initialDataMembers(p.universe, f.manager, f.manager.entities),
    selected = mutable[0],
    actor = selected.entity,
    registry = f.manager.entities,
    revision = f.references.allocationRevision(),
    location = actor.base.location.x,
    parent = actor.item.parent,
    invisible = actor.base.flags.has('Invisible'),
    changedParent = f.actors.find((value: any) => value.sourcePath !== parent).sourcePath
  let ordinaryCalls = 0,
    nativeCalls = 0,
    dataRows = 0,
    voidRows = 0
  const ordinary = (body: () => unknown) => {
      ordinaryCalls++
      return body()
    },
    native = (body: () => unknown) => {
      nativeCalls++
      const boundary = initialDataBoundary(),
        value = body()
      if (boundary) {
        dataRows++
        assert.equal(value, undefined, 'private allocation/lineage rows never escape through the reviewer')
        voidRows++
        return { allocation: 'untrusted observer substitute', lineage: { kind: 'controlled' } }
      }
      return value
    }
  try {
    const before = p.ordinary(ordinary),
      actual = p.native(native)
    assert.deepEqual(nativeUniverseRows(actual), nativeUniverseRows(before))
    assert.equal(dataRows, mutable.length)
    assert.equal(voidRows, dataRows)
    assert.ok(nativeCalls < ordinaryCalls)
    assert.equal(Object.isFrozen(actual), true)
    for (const member of actual) assert.equal(Object.isFrozen(member), true)
    const member = actual.find((value: any) => value.entity === actor)
    assert.ok(member)
    assert.equal(
      api.isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
        member,
        p.universe,
        f.manager,
        registry,
        native,
      ),
      false,
      'the public fixed role is not broadened by DATA eligibility',
    )
    assert.throws(
      () => api.reviewAuthorityReferenceUniverseInitialMemberNative(member, p.universe, f.manager, registry, native),
      /provider metadata changed/,
    )
    const beforeOriginal = nativeCalls
    member.assertCurrent(native)
    assert.equal(
      nativeCalls - beforeOriginal,
      actor.components.length + 2,
      'returned cap/key method keeps every ordinary name lease and Source review',
    )
    // Reversible native value-domain probes, not an inventory transfer witness.
    actor.base.location.x = location + 1
    actor.base.flags.add('Invisible')
    actor.item.parent = changedParent
    assert.deepEqual(nativeUniverseRows(p.native(native)), nativeUniverseRows(p.ordinary(ordinary)))
    assert.equal(actor.base.location.x, location + 1)
    assert.equal(actor.base.flags.has('Invisible'), true)
    assert.equal(actor.item.parent, changedParent)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(f.references.allocationRevision() === revision, true)
    assert.equal(api.getFixedAllocationStructure(f.manager, actor), null)
    assert.equal(rows.length, registry.size)
  } finally {
    actor.base.location.x = location
    actor.item.parent = parent
    if (!invisible) actor.base.flags.remove('Invisible')
    p.close()
  }
})

test('initial DATA Source reads retain exact whole fallback cold naming custom cache and fake lease refusals without getter dispatch', async t => {
  const p = await nativeUniverseReadFixture(t),
    f = p.f,
    { rows, mutable } = initialDataMembers(p.universe, f.manager, f.manager.entities),
    member = mutable[0],
    actor = member.entity,
    row = Array.from(p.binding.rows.values()).find((value: any) => value.allocation.entity.deref() === actor) as any,
    allocation = row.allocation,
    lease = allocation.lease
  const prior = new Set<string>()
  for (const value of rows) {
    if (value.entity === actor) break
    for (const token of value.entity.components)
      prior.add(typeof token === 'string' ? token : token.componentName || token.name)
  }
  const token = actor.components.find(
    (value: any) => !prior.has(typeof value === 'string' ? value : value.componentName || value.name),
  )
  assert.ok(token, 'first mutable Source row has a real naming selector not consumed earlier')
  const { cache, selector } = initialDataCache(token),
    cacheGet = Object.getOwnPropertyDescriptor(cache, 'get'),
    get = Map.prototype.get,
    iterate = Object.getOwnPropertyDescriptor(p.binding.rows, Symbol.iterator),
    nativeIterator = Map.prototype[Symbol.iterator],
    sourcePath = Object.getOwnPropertyDescriptor(actor, 'sourcePath')!
  let oldCalls = 0,
    fullCalls = 0,
    dataRows = 0,
    customCalls = 0,
    fakeCalls = 0,
    getters = 0
  const old = (body: () => unknown) => {
      oldCalls++
      return body()
    },
    review = (body: () => unknown) => {
      fullCalls++
      if (initialDataBoundary()) dataRows++
      return body()
    }
  try {
    const expected = nativeUniverseRows(p.ordinary(old))
    assert.equal(sourcePath.configurable, true, 'never weaken a locked Source descriptor')
    Object.defineProperty(p.binding.rows, Symbol.iterator, {
      configurable: true,
      value: function (this: unknown) {
        return Reflect.apply(nativeIterator, this, [])
      },
    })
    assert.deepEqual(nativeUniverseRows(p.native(review)), expected)
    assert.equal(fullCalls, oldCalls, 'unproved iteration retains the exact complete generic provider count')
    assert.equal(dataRows, 0)
    initialDataRestore(p.binding.rows, Symbol.iterator, iterate)
    const saved = Reflect.apply(get, cache, [selector])
    assert.equal(typeof saved, 'string')
    Map.prototype.delete.call(cache, selector)
    dataRows = 0
    assert.deepEqual(nativeUniverseRows(p.native(review)), expected)
    assert.equal(dataRows, mutable.length - 1, 'cold selector stays on its original naming path')
    dataRows = 0
    assert.deepEqual(nativeUniverseRows(p.native(review)), expected)
    assert.equal(dataRows, mutable.length, 'the ordinary cold call, not the query, warms the next fresh read')
    Object.defineProperty(cache, 'get', {
      configurable: true,
      value: function (this: unknown, key: unknown) {
        customCalls++
        return Reflect.apply(get, this, [key])
      },
    })
    customCalls = 0
    const ordinary = nativeUniverseRows(p.ordinary(old)),
      ordinaryCustom = customCalls
    customCalls = 0
    dataRows = 0
    assert.deepEqual(nativeUniverseRows(p.native(review)), ordinary)
    assert.equal(customCalls, ordinaryCustom, 'unknown DATA cache get retains the original calls')
    assert.equal(dataRows, 0)
    initialDataRestore(cache, 'get', cacheGet)
    allocation.lease = Object.freeze({
      isCurrent() {
        fakeCalls++
        return false
      },
    })
    assert.throws(
      () => p.native(review),
      error => initialDataMessage(error, /allocation lease expired/),
    )
    assert.equal(fakeCalls, 1, 'unminted lease is not admitted as callback-free and its old refusal executes')
    allocation.lease = lease
    Object.defineProperty(actor, 'sourcePath', {
      configurable: true,
      get() {
        getters++
        return sourcePath.value
      },
    })
    assert.throws(() => p.native(review), nativeMapRaw)
    assert.throws(() => p.ordinary(old), nativeMapRaw)
    assert.equal(getters, 0)
    Object.defineProperty(actor, 'sourcePath', sourcePath)
    assert.deepEqual(nativeUniverseRows(p.native(review)), expected)
    member.assertCurrent(review)
  } finally {
    allocation.lease = lease
    initialDataRestore(actor, 'sourcePath', sourcePath)
    initialDataRestore(cache, 'get', cacheGet)
    initialDataRestore(p.binding.rows, Symbol.iterator, iterate)
    p.close()
  }
})

test('actual World initial DATA row preboundary catches a prior late lineage mutation before the observer can repair it', async t => {
  const p = await nativeMapWorld(t, true, { referenceControlledFirst: true }),
    f = p.f,
    binding = initialDataBinding(p.universe, f.manager, p.registration.entityRegistry),
    controlled = Array.from(binding.rows.values()).find((row: any) => row.lineage.kind === 'controlled') as any,
    lineage = controlled.lineage,
    descriptor = Object.getOwnPropertyDescriptor(Object.prototype, 'sourceRowKey'),
    parent = p.item.item.parent
  const ordered = Array.from(binding.rows.values()) as any[],
    firstData = ordered.findIndex(
      row =>
        row.lineage.kind === 'initial-source' &&
        !api.getFixedAllocationStructure(f.manager, row.allocation.entity.deref()),
    )
  assert.equal(ordered[0] === controlled, true, 'the same modern PC is genuinely allocated before Source entities')
  assert.ok(firstData > 0, 'a genuine mutable Source row follows the controlled lineage')
  let reads = 0,
    last = 0,
    armed = false,
    mutations = 0,
    repairs = 0,
    attempts = 0,
    bodies = 0
  assert.equal(descriptor === undefined || descriptor.configurable, true)
  try {
    Object.defineProperty(Object.prototype, 'sourceRowKey', {
      configurable: true,
      get: function (this: unknown) {
        if (this === lineage) {
          reads++
          if (armed && reads === last) {
            mutations++
            p.item.item.parent = parent === null ? 'late lineage pending parent' : null
          }
        }
        return undefined
      },
    })
    initialDataWorldRead(p)
    last = reads
    assert.ok(last > 0, 'the actual controlled lineage absent-field reads are calibrated through the same driver')
    reads = 0
    armed = true
    assert.throws(
      () =>
        initialDataWorldRead(
          p,
          (body, boundary) => {
            if (boundary && mutations > 0) {
              const value = body()
              bodies++
              if (mutations) {
                repairs++
                p.item.item.parent = parent
              }
              return value
            }
            return body()
          },
          boundary => {
            if (boundary && mutations > 0) attempts++
          },
        ),
      error => nativeMapRawDetail(error, /parent/),
    )
    assert.equal(mutations, 1)
    assert.equal(attempts, 1, 'the actual new row review was requested after the prior late getter')
    assert.equal(bodies, 0, 'the genuine World precheck refuses before the observer body runs')
    assert.equal(repairs, 0)
  } finally {
    p.item.item.parent = parent
    initialDataRestore(Object.prototype, 'sourceRowKey', descriptor)
  }
  try {
    const rows = initialDataWorldRead(p)
    assert.equal(rows.length, p.registration.entityRegistry.size)
  } finally {
    p.close()
  }
})

test('actual World initial DATA read re-admits after its observer before invoking any changed naming provider', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    { mutable } = initialDataMembers(p.universe, f.manager, p.registration.entityRegistry),
    actor = mutable[0].entity,
    { cache } = initialDataCache(actor.components[0]),
    own = Object.getOwnPropertyDescriptor(cache, 'get'),
    get = Map.prototype.get
  let reached = 0,
    calls = 0
  try {
    assert.throws(
      () =>
        initialDataWorldRead(p, (body, boundary) => {
          if (boundary && !reached) {
            reached++
            Object.defineProperty(cache, 'get', {
              configurable: true,
              value: function (this: unknown, key: unknown) {
                calls++
                return Reflect.apply(get, this, [key])
              },
            })
          }
          return body()
        }),
      error => initialDataMessage(error, /native initial-data row metadata changed before invocation/),
    )
    assert.equal(reached, 1)
    assert.equal(calls, 0, 'fresh admission refuses the changed DATA provider before native context installation')
  } finally {
    initialDataRestore(cache, 'get', own)
  }
  try {
    assert.equal(initialDataWorldRead(p).length, p.registration.entityRegistry.size)
  } finally {
    p.close()
  }
})

test('actual World initial DATA read clears context before undefined and physical postfault then preserves ordinary member retries', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    parent = p.item.item.parent
  let reached = 0,
    failed = false,
    caught: unknown,
    escaped: any
  try {
    try {
      initialDataWorldRead(p, (body, boundary) => {
        const value = body()
        if (boundary && !reached) {
          reached++
          assert.equal(value, undefined)
          p.item.item.parent = parent === null ? 'after data row observer parent' : null
          throw undefined
        }
        return value
      })
    } catch (error) {
      failed = true
      caught = error
    } finally {
      p.item.item.parent = parent
    }
    assert.equal(failed, true)
    assert.equal(reached, 1)
    assert.equal(
      nativeMapFault(caught, value => value === undefined),
      true,
    )
    assert.equal(nativeMapRawDetail(caught, /parent/), true)
    const rows = initialDataWorldRead(p),
      member = rows.find(
        (value: any) =>
          value.lineage.kind === 'initial-source' && !api.getFixedAllocationStructure(f.manager, value.entity),
      )
    assert.ok(member)
    p.run(() => {
      let reviews = 0
      const review = (body: () => unknown) => {
        reviews++
        return api.reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier(f.references, p.prepared, body)
      }
      escaped = review
      member.assertCurrent(review)
      assert.equal(
        reviews,
        member.entity.components.length + 2,
        'ordinary member has no inherited native context after the fault',
      )
    })
    assert.throws(
      () => member.assertCurrent(escaped),
      error => initialDataMessage(error, /registration supplier has no active actual Reference operation/),
    )
    assert.equal(initialDataWorldRead(p).length, p.registration.entityRegistry.size)
  } finally {
    p.item.item.parent = parent
    p.close()
  }
})

test('actual World whole current Source lookup preserves prepared state and independent undefined physical postfault cleanup', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    source = currentBindingWorldSource(p),
    parent = p.item.item.parent,
    before = hash(JSON.stringify(f.references.snapshot()))
  let reached = 0,
    failed = false,
    caught: unknown
  try {
    const first = p.run(() => source.read()),
      second = p.run(() => source.read())
    assert.equal(first.actor === source.actor, true)
    assert.equal(second === first, true, 'fresh genuine World reads retain checked immutable projection')
    try {
      p.operation(realReview => {
        // Explicit Root performer inside the ordinary authentic World boundary;
        // this does not spoof the real World request reviewer identity.
        const observer = <T,>(body: () => T, request?: unknown): T => {
          if (!request) return realReview(body)
          const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
          return realReview(() => {
            const returned = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
            if (info.kind === 'fixed-current-allocation') {
              assert.equal(returned === undefined, true, 'whole performer result is void')
              reached++
              p.item.item.parent = parent === null ? 'owned whole allocation observer parent' : null
              throw undefined
            }
            return returned
          })
        }
        try {
          api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, p.prepared, observer, source.read)
        } finally {
          p.item.item.parent = parent
        }
      })
    } catch (error) {
      failed = true
      caught = error
    }
    assert.equal(failed, true)
    assert.equal(reached, 1)
    assert.equal(
      nativeMapFault(caught, value => value === undefined),
      true,
    )
    assert.equal(nativeMapRawDetail(caught, /parent/), true)
    assert.equal(p.run(() => source.read()).actor === source.actor, true)
    assert.equal(hash(JSON.stringify(f.references.snapshot())), before)
  } finally {
    p.item.item.parent = parent
    p.close()
  }
})

test('actual World fixed selected Source allocation keeps candidate membership private and preserves physical postfault retry', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    source = currentBindingWorldSource(p),
    registry = p.registration.entityRegistry,
    parent = p.item.item.parent,
    before = hash(JSON.stringify(f.references.snapshot())),
    read = () =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        p.prepared.allocations,
        f.references,
        f.manager,
        registry,
        source.actor,
        'before',
        p.registration,
      )
  let reached = 0,
    failed = false,
    caught: unknown
  try {
    assert.equal(f.manager.entities !== registry, true, 'actual before Map remains separate from candidate membership')
    const first = p.run(read),
      second = p.run(read)
    assert.equal(first.actor === source.actor, true)
    assert.equal(second.actor === source.actor, true)
    assert.equal(first !== second && first.row !== second.row, true)
    assert.equal(Object.isFrozen(first.row), true)
    try {
      p.operation(realReview => {
        // A request-aware observer around the ordinary authentic World supplier
        // boundary; this is not a forged World native-review identity.
        const observer = <T,>(body: () => T, request?: unknown): T => {
          if (!request) return realReview(body)
          const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
          return realReview(() => {
            const result = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
            if (info.kind === 'fixed-selected-allocation') {
              assert.equal(result === undefined, true, 'selected performer result is private')
              reached++
              p.item.item.parent = parent === null ? 'owned selected observer parent' : null
              throw undefined
            }
            return result
          })
        }
        try {
          api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, p.prepared, observer, read)
        } finally {
          p.item.item.parent = parent
        }
      })
    } catch (error) {
      failed = true
      caught = error
    }
    assert.equal(failed, true)
    assert.equal(reached, 1)
    assert.equal(
      nativeMapFault(caught, value => value === undefined),
      true,
    )
    assert.equal(nativeMapRawDetail(caught, /parent/), true)
    assert.equal(p.run(read).actor === source.actor, true)
    assert.equal(hash(JSON.stringify(f.references.snapshot())), before)
  } finally {
    p.item.item.parent = parent
    p.close()
  }
})

test('actual World current revision preserves Source token identity and independent undefined physical postfault cleanup', async t => {
  const p = await nativeMapWorld(t, true),
    f = p.f,
    parent = p.item.item.parent,
    revision = f.references.allocationRevision(),
    before = hash(JSON.stringify(f.references.snapshot()))
  let reached = 0,
    failed = false,
    caught: unknown
  try {
    assert.equal(p.run(() => f.references.allocationRevision()) === revision, true)
    assert.equal(p.run(() => f.references.allocationRevision()) === revision, true)
    try {
      p.operation(realReview => {
        // The ordinary authentic World boundary surrounds the explicit genuine
        // request performer. This observer does not impersonate its review owner.
        const observer = <T,>(body: () => T, request?: unknown): T => {
          if (!request) return realReview(body)
          const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
          return realReview(() => {
            const returned = api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
            if (info.kind === 'fixed-current-revision') {
              assert.equal(returned === undefined, true, 'private token is never returned to observer')
              reached++
              p.item.item.parent = parent === null ? 'owned current revision observer parent' : null
              throw undefined
            }
            return returned
          })
        }
        try {
          api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, p.prepared, observer, () =>
            f.references.allocationRevision(),
          )
        } finally {
          p.item.item.parent = parent
        }
      })
    } catch (error) {
      failed = true
      caught = error
    }
    assert.equal(failed, true)
    assert.equal(reached, 1)
    assert.equal(
      nativeMapFault(caught, value => value === undefined),
      true,
    )
    assert.equal(nativeMapRawDetail(caught, /parent/), true, 'independent World postcheck survives thrown undefined')
    assert.equal(p.run(() => f.references.allocationRevision()) === revision, true)
    assert.equal(hash(JSON.stringify(f.references.snapshot())), before)
  } finally {
    p.item.item.parent = parent
    p.close()
  }
})
