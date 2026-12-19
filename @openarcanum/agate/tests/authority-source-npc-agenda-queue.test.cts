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
        "export {requestAuthorityOriginalNpcRunShared,isAuthorityOriginalNpcRunControlRequest,stepAuthorityOriginalNpcRunSharedEvent} from './server/authority/AuthorityOriginalNpcRunQueue'",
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
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded,readAuthorityOriginalNpcActorPriority,readAuthorityOriginalNpcPickupCounter,readAuthorityOriginalPickupCounter,retireAuthorityOriginalPickupCounter} from './server/authority/AuthorityOriginalSpellWorld'",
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
        "export {default as RunQueue,inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunQueueStatus,captureAuthorityOriginalNpcRunMotionCapsule,assertAuthorityOriginalNpcRunMotionCapsule,readAuthorityOriginalNpcRunMotionIntrinsics,requestAuthorityOriginalNpcRunQueue,stepAuthorityOriginalNpcRunQueue,interruptAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell,readAuthorityOriginalNpcRunGoalSlot,stepAuthorityOriginalNpcRunSharedExternal,readOriginalNpcRunSharedSnapshot} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {reserveAuthorityOriginalNpcRunRegistration} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {prepareAuthorityOriginalSourceRegistration,readAuthorityOriginalSourceRestore} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {assertAuthorityOriginalNpcRunQueueWorld,readAuthorityOriginalNpcRunCasting} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {stageAuthorityOriginalAnimationClock,drainAuthorityOriginalAnimationScheduler,prepareAuthorityOriginalAnimationFinalizedWorld,stepAuthorityOriginalAnimationEvent,readAuthorityOriginalAnimationView,snapshotAuthorityOriginalAnimationScheduler,requestAuthorityOriginalNpcAgendaMove} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {assertAuthorityOriginalNpcMotionRunQueueBindings} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as RouteWorld} from './server/authority/AuthorityOriginalNpcRouteWorld'",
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
async function pumpFixture(t: import('node:test').TestContext, queueCount = 2) {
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
  const controls: any[] = []
  let late = false
  const preparedPaths: string[][] = [],
    finalizations: { rows: string[]; motionRows: string[]; core: boolean }[] = []
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const bundle = world.prepareNpcMovementFinalizedWorld(draft),
      parts: any[] = [],
      moves: any[] = [],
      lightOps: any[] = [],
      paths: string[] = []
    for (const row of bundle?.rows ?? []) {
      controls.push({
        row,
        draft,
        control: !!row.queue && api.isAuthorityOriginalNpcRunControlRequest(row.queueOwner, row.queue, draft),
      })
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
    preparedPaths,
    finalizations,
    controls,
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
function restore(f: any, image: any, late = false) {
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
      f.scripts.rollbackRestore(scripts)
      calendar.rollback()
      resources.rollback()
      registration.rollback()
      placement.rollback()
      f.publicationEpoch.value = oldEpoch
      blocked(f)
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

test('genuine sealed request receipt alone identifies request-only common work without granting copied receipts', async t => {
  const f = await pumpFixture(t),
    before = observation(f)
  let actualDraft: any
  const tx = f.prepare((draft: any) => {
    actualDraft = draft
    assert.equal(
      api.requestAuthorityOriginalNpcAgendaMove(
        f.world,
        f.actors[0],
        native(f.actors[0].base.location.x + 2, f.actors[0].base.location.y),
        1,
        draft,
      ),
      true,
    )
  })
  const proof = f.controls.at(-1)
  assert.equal(proof.control, true)
  assert.equal(proof.row.motion, undefined)
  assert.equal(!!proof.row.route, true, 'genuine readonly Route guard remains in the common receipt')
  assert.equal(api.isAuthorityOriginalNpcRunControlRequest(f.owners[0].queue, proof.row.queue, actualDraft), true)
  assert.equal(
    api.isAuthorityOriginalNpcRunControlRequest(f.owners[0].queue, Object.freeze({ ...proof.row.queue }), actualDraft),
    false,
  )
  assert.equal(api.isAuthorityOriginalNpcRunControlRequest(f.owners[1].queue, proof.row.queue, actualDraft), false)
  assert.equal(api.isAuthorityOriginalNpcRunControlRequest(f.owners[0].queue, proof.row.queue, {}), false)
  tx.rollback()
  assertObservation(f, before)
  assert.equal(api.isAuthorityOriginalNpcRunControlRequest(f.owners[0].queue, proof.row.queue, actualDraft), false)
})
test('request-only classification preserves the genuine one-boundary rule and readonly priority promotion', async t => {
  const f = await pumpFixture(t),
    before = observation(f)
  for (const second of ['step', 'interrupt']) {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          assert.equal(priority(f, 0, draft), 0)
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
          if (second === 'step') api.stepAuthorityOriginalNpcRunSharedEvent(f.owners[0].queue, draft)
          else api.interruptAuthorityOriginalNpcRunQueue(f.owners[0].queue, 0, draft)
        }),
      /one native boundary/,
    )
    assertObservation(f, before)
  }
  commit(
    f.prepare((draft: any) => {
      assert.equal(priority(f, 0, draft), 0)
      assert.equal(
        api.requestAuthorityOriginalNpcAgendaMove(
          f.world,
          f.actors[0],
          native(f.actors[0].base.location.x + 1, f.actors[0].base.location.y),
          1,
          draft,
        ),
        true,
      )
    }),
  )
  assert.equal(f.controls.at(-1).control, true)
  assert.equal(inspect(f, 0).frames[0].goal, 7)
  assert.deepEqual([common(f).scheduled, common(f).consumed, common(f).cancelled], [1, 0, 0])
})
test('genuine request-only late common failure rewinds the actual allocation and permits one clean retry', async t => {
  const f = await pumpFixture(t),
    before = observation(f),
    action = (draft: any) => {
      assert.equal(
        api.requestAuthorityOriginalNpcAgendaMove(
          f.world,
          f.actors[0],
          native(f.actors[0].base.location.x + 2, f.actors[0].base.location.y + 1),
          1,
          draft,
        ),
        true,
      )
    }
  f.late()
  assert.throws(() => {
    const tx = f.prepare(action)
    tx.commit()
  }, /owned late cohort common failure|commit/)
  f.late(false)
  assertAppliedResourceUndo(f, before)
  assert.equal(f.controls.at(-1).control, true)
  commit(f.prepare(action))
  assert.equal(f.controls.at(-1).control, true)
  assert.equal(inspect(f, 0).frames[0].goal, 7)
  assert.equal(inspect(f, 0).frames[0].opaque7, 1)
  assert.deepEqual([common(f).scheduled, common(f).consumed, common(f).cancelled], [1, 0, 0])
})

test('pickup counter operand uses the genuine Source Queue and active Engine draft and closes Stop reentry', async t => {
  const f = await pumpFixture(t),
    owner = f.owners[0],
    other = f.owners[1]
  let oldDraft: any
  commit(
    f.prepare((draft: any) => {
      oldDraft = draft
      assert.equal(
        api.readAuthorityOriginalNpcPickupCounter(f.world, owner.queue, owner.queueOptions, draft),
        1,
        'constructor operand',
      )
      assert.equal(
        api.readAuthorityOriginalNpcPickupCounter(f.world, owner.queue, owner.queueOptions, draft),
        1,
        'effect reads again; no stored constructor approval',
      )
      assert.throws(
        () => api.readAuthorityOriginalNpcPickupCounter(f.world, other.queue, owner.queueOptions, draft),
        /foreign NPC run supplier/,
      )
      assert.throws(
        () => api.readAuthorityOriginalNpcPickupCounter(f.world, {}, owner.queueOptions, draft),
        /not owned/,
      )
      assert.throws(
        () => api.readAuthorityOriginalNpcPickupCounter(f.world, owner.queue, owner.queueOptions, {}),
        /draft/i,
      )
    }),
  )
  assert.throws(
    () => api.readAuthorityOriginalNpcPickupCounter(f.world, owner.queue, owner.queueOptions, oldDraft),
    /draft/i,
  )
  const baseline = observation(f),
    pending = f.prepare((draft: any) => {
      assert.equal(
        api.requestAuthorityOriginalNpcAgendaMove(
          f.world,
          owner.actor,
          native(owner.actor.base.location.x + 1, owner.actor.base.location.y),
          1,
          draft,
        ),
        true,
      )
    })
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) =>
          api.readAuthorityOriginalNpcPickupCounter(f.world, owner.queue, owner.queueOptions, draft),
        ),
      /slot identity belongs to another pending draft/,
    )
  } finally {
    pending.rollback()
  }
  assertObservation(
    f,
    baseline,
    'rejecting the other active Engine draft preserves genuine pending Work and its rollback',
  )

  Object.defineProperty(f.world, 'readNpcPickupCounter', {
    configurable: true,
    value() {
      return 999
    },
  })
  commit(
    f.prepare((draft: any) =>
      assert.equal(
        api.readAuthorityOriginalNpcPickupCounter(f.world, owner.queue, owner.queueOptions, draft),
        1,
        'captured defining method ignores public shadow',
      ),
    ),
  )
  // The genuine World Queue review reaches its actual admission prototype
  // supplier. A delegating hook can synchronously stop the counter there;
  // the final read must refuse rather than expose the earlier live1.
  const original = Object.getPrototypeOf,
    admission = f.backendOptions.admission
  let calls = 0
  Object.getPrototypeOf = function (value: any) {
    if (value === admission) {
      calls++
      api.retireAuthorityOriginalPickupCounter(f.world)
    }
    return original(value)
  }
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) =>
          api.readAuthorityOriginalNpcPickupCounter(f.world, owner.queue, owner.queueOptions, draft),
        ),
      (error: any) =>
        error?.name === 'ScriptError' &&
        error.code === 'SCRIPT_FAILED' &&
        error.source?.scriptId === 'engine:draft' &&
        error.source.line === 0 &&
        error.message === 'Original pickup counter: foreign or disposed counter (engine:draft:0)',
    )
  } finally {
    Object.getPrototypeOf = original
  }
  assert.equal(calls > 0, true, 'actual Queue review reached its admission supplier')
  assert.throws(() => api.readAuthorityOriginalPickupCounter(f.world), { code: 'INVALID_ORIGINAL_PICKUP_COUNTER' })
})
