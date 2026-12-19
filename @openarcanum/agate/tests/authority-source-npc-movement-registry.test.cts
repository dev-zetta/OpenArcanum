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
        "export {requestAuthorityOriginalNpcRunShared} from './server/authority/AuthorityOriginalNpcRunQueue'",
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
        "export {default as InventorySpeed} from './server/authority/AuthorityOriginalInventorySpeed'",
        "export {stageAuthorityOriginalInventorySpeedChanged as stageInventorySpeed} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {notifyAuthorityOriginalNpcRunInventoryChanged as notifyRunInventory,readAuthorityOriginalNpcRunPrioritySlot} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded,testOnlyNpcBindingGroup} from './server/authority/AuthorityOriginalSpellWorld'",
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
    plugins: [
      {
        name: 'actual-internal-group-test-export',
        setup(builder) {
          builder.onLoad({ filter: /AuthorityOriginalSpellWorld\.ts$/ }, async args => {
            assert.equal(
              args.path,
              path.join(root, '@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld.ts'),
            )
            const source = await fs.readFile(args.path, 'utf8')
            return { contents: source + '\nexport {npcBindingGroup as testOnlyNpcBindingGroup}\n', loader: 'ts' }
          })
        },
      },
    ],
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
async function pumpFixture(t: import('node:test').TestContext) {
  const cleanup: (() => unknown)[] = [],
    box: any = { motions: new Map(), routes: [], planners: [], contents: [], readers: [] },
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
  for (const actor of actors) {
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
    owners.push({ actor, motion, planner, route, queue, queueOptions })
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
  const preparedPaths: string[][] = []
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const bundle = world.prepareNpcMovementFinalizedWorld(draft),
      parts: any[] = [],
      moves: any[] = [],
      lightOps: any[] = [],
      paths: string[] = []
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

test('genuine two-owner World keeps first-touch Queue order, one common pool and atomic late-fault undo', async t => {
  const f = await pumpFixture(t),
    owners = f.world.npcMovementRows(),
    before = saved(f)
  assert.equal(owners.length, 2)
  assert.equal(owners[0].actor === f.actors[0] && owners[1].actor === f.actors[1], true)
  assert.equal(owners[0].inputs === owners[1].inputs, true)
  assert.equal(f.world.npcMotionFor(f.actors[0]) === f.owners[0].motion, true)
  assert.equal(f.world.npcMotionFor(f.actors[1]) === f.owners[1].motion, true)
  assert.equal(f.world.npcMotionFor(f.npc), null)
  assert.throws(() => f.world.npcMotion, /cohort API/)
  assert.throws(() => f.world.npcRunCheckpointSnapshot(), /cohort API/)
  f.late()
  assert.throws(() => request(f, [1, 0]), /owned late cohort common failure|commit/)
  f.late(false)
  assert.deepEqual(f.preparedPaths.at(-1), [f.actors[1].sourcePath, f.actors[0].sourcePath])
  assert.deepEqual(stable(movement(f)), stable(before.movement))
  assert.deepEqual(common(f), before.core)
  assert.deepEqual(f.scripts.snapshot(), before.scripts)
  request(f, [1, 0])
  const core = common(f),
    first = core.cells.find((row: any) => row.subject === f.actors[1].sourcePath),
    second = core.cells.find((row: any) => row.subject === f.actors[0].sourcePath)
  assert.deepEqual([first.slot, second.slot, core.scheduled, core.cells.length], [0, 1, 2, 2])
  const key0 = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[0].queue, f.world, null).commonCell.key,
    key1 = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell.key
  assert.equal(key0 !== key1, true)
  assert.throws(
    () => f.world.bindNpcMotion(f.owners[0].motion, f.inputs, f.actors[0], { profile: 'source-critter-motion-v1' }),
    /startup|duplicate/,
  )
  commit(f.prepareClock(5))
  const selected = boundary(f)
  assert.equal(selected.subject, f.actors[0].sourcePath, 'equal MAIN ties retain actual newest-first insertion')
  assert.equal(api.inspectAuthorityOriginalNpcRunQueue(f.owners[0].queue).state.process.callbacks, 1)
  assert.equal(api.inspectAuthorityOriginalNpcRunQueue(f.owners[1].queue).state.process, null)
  f.drain()
  assert.deepEqual([common(f).cells.length, common(f).scheduled, common(f).consumed], [0, 2, 2])
})

test('genuine aggregate Source restore retains the selected process, remints keys, quarantines late failure and restores fresh owners', async t => {
  const f = await pumpFixture(t)
  request(f)
  commit(f.prepareClock(5))
  boundary(f)
  const image = saved(f),
    old = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell.key
  assert.equal(image.core.inFlight !== null, true)
  const next = boundary(f),
    expected = copy({ movement: stable(movement(f)), core: common(f) }),
    prior = saved(f),
    failed = restore(f, image, true)
  failed.preflight()
  assert.throws(() => failed.apply(), /restore fault|commit/)
  assert.equal(failed.faulted(), true)
  blocked(f)
  failed.undo()
  assertRestored(f, prior)
  load(f, image)
  assertRestored(f, image)
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.owners[1].queue, f.world, null).commonCell.key !== old, true)
  const resumed = boundary(f)
  assert.deepEqual([resumed.eventId, resumed.continuation, resumed.result], [next.eventId, true, next.result])
  assert.deepEqual(stable(movement(f)), expected.movement)
  assert.deepEqual(common(f), expected.core)
  const fresh = await pumpFixture(t)
  load(fresh, image)
  assertRestored(fresh, image)
  const again = boundary(fresh)
  assert.deepEqual([again.eventId, again.continuation, again.result], [next.eventId, true, next.result])
  assert.deepEqual(stable(movement(fresh)), expected.movement)
  f.drain()
  fresh.drain()
  assert.deepEqual(
    [common(f).cells.length, common(fresh).cells.length, common(f).consumed, common(fresh).consumed],
    [0, 0, 2, 2],
  )
})

test('two actual external Run cleanups retain call order through cancellation and Source restore without consumed events', async t => {
  const f = await pumpFixture(t)
  request(f)
  commit(
    f.prepare((draft: any) => {
      api.interruptAuthorityOriginalNpcRunQueue(f.owners[1].queue, 0, draft)
      api.interruptAuthorityOriginalNpcRunQueue(f.owners[0].queue, 0, draft)
    }),
  )
  assert.deepEqual(movement(f).externalOrder, [f.actors[1].sourcePath, f.actors[0].sourcePath])
  commit(f.prepareClock(1))
  let first: any
  commit(
    f.prepare((draft: any) => {
      first = api.stepAuthorityOriginalNpcRunSharedExternal(f.owners[1].queue, draft)
    }),
  )
  assert.equal(first.operation, 'cancel-animation-events')
  const image = saved(f)
  assert.equal(image.core.main.length, 1)
  assert.equal(
    image.movement.actors.find((row: any) => row.sourcePath === f.actors[1].sourcePath).run.state.process.phase,
    'reverse-cleanup',
  )
  load(f, image)
  assertRestored(f, image)
  f.preparedPaths.length = 0
  const result = f.drain()
  assert.equal(result.events, 0)
  assert.deepEqual(movement(f).externalOrder, [])
  assert.deepEqual([common(f).consumed, common(f).cancelled, common(f).cells.length], [0, 2, 0])
  const paths = f.preparedPaths.flat(),
    at = paths.indexOf(f.actors[0].sourcePath)
  assert.equal(at > 0, true)
  assert.equal(
    paths.slice(0, at).every((id: string) => id === f.actors[1].sourcePath),
    true,
  )
  assert.equal(
    paths.slice(at).every((id: string) => id === f.actors[0].sourcePath),
    true,
  )
  const fresh = await pumpFixture(t)
  load(fresh, image)
  assertRestored(fresh, image)
  fresh.drain()
  assert.deepEqual([common(fresh).consumed, common(fresh).cancelled, common(fresh).cells.length], [0, 2, 0])
  assert.deepEqual(movement(fresh).externalOrder, [])
})

test('actual internal Source group resumes only unfinished rewind, publication and outer-release children after owned faults', () => {
  // Test-only bundle export references the SAME internal function used by World;
  // these pure phase sentinels mint no Source generation, provider or key.
  const make = (fault: 'undo' | 'publish' | 'tail') => {
    const calls: string[] = [],
      phase = ['prepared', 'prepared']
    let once = true
    const children = [0, 1].map(index => ({
        preflightApply() {
          assert.equal(phase[index], 'prepared')
        },
        apply() {
          assert.equal(phase[index], 'prepared')
          phase[index] = 'applied'
        },
        preflightRollback() {
          assert.equal(phase[index], 'applied')
        },
        rollback() {
          if (fault === 'undo' && index === 0 && once) {
            once = false
            throw Error('owned undo fault')
          }
          assert.equal(phase[index], 'applied')
          phase[index] = 'undone'
          calls.push('undo' + index)
        },
        rollbackComplete() {
          if (fault === 'tail' && index === 1 && once) {
            once = false
            throw Error('owned tail fault')
          }
          assert.equal(phase[index], 'undone')
          phase[index] = 'complete'
          calls.push('tail' + index)
        },
        publish() {
          if (fault === 'publish' && index === 0 && once) {
            once = false
            throw Error('owned publish fault')
          }
          assert.equal(phase[index], 'applied')
          phase[index] = 'published'
          calls.push('publish' + index)
        },
        finishPublication() {
          assert.equal(phase[index], 'published')
          phase[index] = 'complete'
          calls.push('finish' + index)
        },
        discard() {},
      })),
      group = api.testOnlyNpcBindingGroup(children)
    group.preflightApply()
    group.apply()
    return { group, calls }
  }
  const undo = make('undo')
  undo.group.preflightRollback()
  assert.throws(() => undo.group.rollback(), /owned undo fault/)
  undo.group.preflightRollback()
  undo.group.rollback()
  undo.group.rollbackComplete()
  assert.deepEqual(undo.calls, ['undo1', 'undo0', 'tail0', 'tail1'])
  const tail = make('tail')
  tail.group.preflightRollback()
  tail.group.rollback()
  assert.throws(() => tail.group.rollbackComplete(), /owned tail fault/)
  tail.group.rollbackComplete()
  assert.deepEqual(tail.calls, ['undo1', 'undo0', 'tail0', 'tail1'])
  const publication = make('publish')
  assert.throws(() => publication.group.publish(), /owned publish fault/)
  publication.group.publish()
  publication.group.finishPublication()
  assert.deepEqual(publication.calls, ['publish1', 'publish0', 'finish0', 'finish1'])
})

test('another actor external cleanup survives a selected Run through same and fresh aggregate restore', async t => {
  const f = await pumpFixture(t)
  request(f)
  commit(f.prepareClock(5))
  const selected = boundary(f),
    selectedIndex = 1,
    externalIndex = 0,
    selectedId = f.actors[selectedIndex].sourcePath,
    externalId = f.actors[externalIndex].sourcePath
  assert.equal(selected.subject, selectedId)
  const before = common(f),
    oldKeys = f.owners.map(
      (row: any) => api.readAuthorityOriginalNpcRunGoalSlot(row.queue, f.world, null).commonCell.key,
    )
  assert.equal(before.inFlight.eventId, selected.eventId)
  assert.equal(before.cells.length, 2)
  commit(
    f.prepare((draft: any) => {
      api.interruptAuthorityOriginalNpcRunQueue(f.owners[externalIndex].queue, before.clockNative, draft)
    }),
  )
  const image = saved(f),
    chosen = image.movement.actors.find((row: any) => row.sourcePath === selectedId),
    other = image.movement.actors.find((row: any) => row.sourcePath === externalId)
  assert.deepEqual(image.movement.externalOrder, [externalId])
  assert.equal(image.core.inFlight.eventId, selected.eventId)
  assert.equal(image.core.main.length, 1)
  assert.deepEqual(
    [
      chosen.run.state.process.origin,
      chosen.run.pump.queuedType2,
      other.run.state.process.origin,
      other.run.pump.queuedType2,
    ],
    ['event', 0, 'external', 1],
  )
  assert.equal(
    image.core.cells.every((cell: any) => cell.lane === 'run'),
    true,
  )
  // Snapshot must join each Queue to its own subject while retaining both cells:
  // another owner's selected event does not turn this external cleanup into a selected one.
  load(f, image)
  assertRestored(f, image)
  const fresh = await pumpFixture(t)
  load(fresh, image)
  assertRestored(fresh, image)
  for (const current of [f, fresh]) {
    const keys = current.owners.map(
      (row: any) => api.readAuthorityOriginalNpcRunGoalSlot(row.queue, current.world, null).commonCell.key,
    )
    assert.equal(
      keys[0] !== keys[1] && keys[0] !== oldKeys[0] && keys[1] !== oldKeys[1],
      true,
      'both restored allocations use fresh distinct actual keys',
    )
    current.preparedPaths.length = 0
    const next = boundary(current)
    assert.equal(next.subject, selectedId)
    assert.equal(next.eventId, selected.eventId)
    assert.equal(next.continuation, true)
    assert.deepEqual(movement(current).externalOrder, [externalId])
    const result = current.drain()
    assert.equal(result.events, 0)
    const paths = current.preparedPaths.flat(),
      firstExternal = paths.indexOf(externalId)
    assert.equal(firstExternal > 0, true)
    assert.equal(
      paths.slice(0, firstExternal).every((id: string) => id === selectedId),
      true,
      'selected event completes before external cleanup',
    )
    assert.equal(
      paths.slice(firstExternal).every((id: string) => id === externalId),
      true,
      'retained external head completes without interleaving',
    )
    const done = common(current)
    assert.deepEqual([done.cells.length, done.scheduled, done.consumed, done.cancelled], [0, 2, 1, 1])
    assert.deepEqual(movement(current).externalOrder, [])
  }
})

function inventorySpeedOwner(f: any): any {
  const owner = new api.InventorySpeed({
    manager: f.manager,
    ownership: f.ownership,
    references: f.references,
    engine: f.engine,
    world: f.world,
  })
  return owner
}
function inventoryRunImage(f: any): any {
  return copy({
    movement: stable(movement(f)),
    core: common(f),
    queues: f.owners.map((row: any) => api.inspectAuthorityOriginalNpcRunQueue(row.queue).state),
    pumps: f.owners.map((row: any) => api.readAuthorityOriginalNpcRunPumpCell(row.queue)),
    resources: f.resources.snapshot(),
    references: f.references.snapshot(),
    scripts: f.scripts.snapshot(),
    calendar: f.calendar.snapshot(),
  })
}
function assertInventoryFlagOnly(before: any, after: any, id: string, index: number): void {
  const expected = copy(before),
    row = expected.movement.actors.find((value: any) => value.sourcePath === id)
  assert.ok(row)
  assert.equal(before.queues[index].flags & 0x80, 0, 'genuine fresh Run starts with bit80 clear')
  row.run.state.flags = (row.run.state.flags | 0x80) >>> 0
  expected.queues[index].flags = (expected.queues[index].flags | 0x80) >>> 0
  assert.deepEqual(
    after,
    expected,
    'only the selected Run flag may change; the deadline, interval, path, process, pumps, common slots and other owner remain exact',
  )
}

test('genuine inventory speed sets only matching generic Run bit80 and preserves duplicate notifications without rescheduling', async t => {
  const f = await pumpFixture(t),
    speed = inventorySpeedOwner(f)
  try {
    request(f, [0])
    const actor = f.actors[0],
      before = inventoryRunImage(f),
      key = api.readAuthorityOriginalNpcRunGoalSlot(f.owners[0].queue, f.world, null).commonCell.key
    let first: any, second: any
    const physical = copy(
        f.actors.map((value: any) => ({
          id: value.sourcePath,
          location: [value.base.location.x, value.base.location.y],
          offset: [value.base.offset.x, value.base.offset.y],
          flags: [...value.base.flags],
        })),
      ),
      scripts = f.engine.snapshot()
    const tx = f.engine.prepareDraft((draft: any) => {
      first = speed.notify(actor, draft)
      second = speed.notify(actor, draft)
    })
    assert.deepEqual(first, { nativeReturn: 1, capacity: 216, allocated: 1 })
    assert.deepEqual(second, first)
    assert.throws(
      () => movement(f),
      /checkpoint|outstanding|pending|reserved|transaction|quiescent/i,
      'ordinary snapshots must not bypass a genuine pending Queue receipt',
    )
    assert.deepEqual(
      copy(
        f.actors.map((value: any) => ({
          id: value.sourcePath,
          location: [value.base.location.x, value.base.location.y],
          offset: [value.base.offset.x, value.base.offset.y],
          flags: [...value.base.flags],
        })),
      ),
      physical,
    )
    assert.deepEqual(f.engine.snapshot(), scripts)
    assert.throws(
      () => speed.dispose(),
      /pending|finish|work|held|receipt/i,
      'the real speed owner must remain live while its flags receipt is held',
    )
    commit(tx)
    assertInventoryFlagOnly(before, inventoryRunImage(f), actor.sourcePath, 0)
    assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(f.owners[0].queue, f.world, null).commonCell.key === key, true)
  } finally {
    speed.dispose()
  }
})

test('genuine inventory bit80 apply is visible before a late common fault and fully rewinds before retry', async t => {
  const f = await pumpFixture(t),
    speed = inventorySpeedOwner(f)
  try {
    request(f, [0])
    const actor = f.actors[0],
      queue = f.owners[0].queue,
      before = inventoryRunImage(f),
      host = f.engine.host,
      original = host.prepareFinalizedWorld,
      descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
      fault = new Error('owned late inventory-speed common failure')
    let reached = 0,
      observed = false
    Object.defineProperty(host, 'prepareFinalizedWorld', {
      configurable: true,
      writable: true,
      value: function (draft: any, ...rest: any[]) {
        const actual = Reflect.apply(original, this, [draft, ...rest]) as any
        assert.ok(actual)
        return {
          rollbackBarrier: true,
          preflightApply() {
            actual.preflightApply()
          },
          apply() {
            actual.apply()
            reached++
            const slot = api.readAuthorityOriginalNpcRunPrioritySlot(queue, f.world, draft, 'applied')
            assert.equal(slot.actor === actor, true)
            assert.equal(slot.active, true)
            assert.equal(slot.flags, (before.queues[0].flags | 0x80) >>> 0)
            observed = true
            throw fault
          },
          preflightRollback() {
            actual.preflightRollback()
          },
          rollback() {
            actual.rollback()
          },
          publish() {
            actual.publish()
          },
          discard() {
            actual.discard()
          },
        }
      },
    })
    try {
      const tx = f.engine.prepareDraft((draft: any) => {
        draft.random(0, 32767)
        assert.equal(speed.notify(actor, draft).nativeReturn, 1)
      })
      assert.throws(() => speed.dispose(), /pending|finish|work|held|receipt/i)
      assert.throws(() => tx.commit(), /owned late inventory-speed common failure|commit/)
      assert.equal(reached, 1)
      assert.equal(observed, true, 'the real applied Run slot assertions must succeed before the injected marker')
    } finally {
      if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
      else delete host.prepareFinalizedWorld
    }
    assert.deepEqual(
      inventoryRunImage(f),
      before,
      'actual flags, common allocation, Script RNG, reference and physical state must rewind together',
    )
    const retry = f.engine.prepareDraft((draft: any) => assert.equal(speed.notify(actor, draft).nativeReturn, 1))
    commit(retry)
    assertInventoryFlagOnly(before, inventoryRunImage(f), actor.sourcePath, 0)
  } finally {
    speed.dispose()
  }
})

test('genuine inventory speed no-goal queries preserve a different common Run and controlled PC state', async t => {
  const f = await pumpFixture(t),
    speed = inventorySpeedOwner(f)
  try {
    request(f, [1])
    const before = inventoryRunImage(f),
      results: any[] = []
    const tx = f.engine.prepareDraft((draft: any) => {
      results.push(speed.notify(f.actors[0], draft))
      results.push(speed.notify(f.player, draft))
      results.push(speed.notify(f.player, draft))
    })
    assert.deepEqual(results, [
      { nativeReturn: 0, capacity: 216, allocated: 1 },
      { nativeReturn: 0, capacity: 216, allocated: 1 },
      { nativeReturn: 0, capacity: 216, allocated: 1 },
    ])
    assert.deepEqual(inventoryRunImage(f), before)
    commit(tx)
    assert.deepEqual(inventoryRunImage(f), before)
    assert.equal(api.inspectAuthorityOriginalNpcRunQueue(f.owners[1].queue).state.flags & 0x80, 0)
  } finally {
    speed.dispose()
  }
})

test('inventory speed rejects forged grants and receivers and genuine foreign actors without minting Source or changing either World', async t => {
  const f = await pumpFixture(t),
    other = await pumpFixture(t),
    speed = inventorySpeedOwner(f)
  try {
    request(f, [0])
    const before = inventoryRunImage(f),
      otherBefore = inventoryRunImage(other)
    let traps = 0
    const trap = () => {
        traps++
        throw Error('forged inventory speed Proxy must not dispatch')
      },
      fake = Object.freeze({}),
      proxy = new Proxy(fake, { get: trap, getPrototypeOf: trap, ownKeys: trap, getOwnPropertyDescriptor: trap }),
      clone = Object.create(api.InventorySpeed.prototype)
    for (const grant of [fake, Object.create(null), proxy]) {
      assert.throws(
        () => f.engine.prepareDraft((draft: any) => api.stageInventorySpeed(f.world, grant, f.actors[0], draft)),
        /inventory speed grant/,
      )
      assert.throws(
        () => f.engine.prepareDraft((draft: any) => api.notifyRunInventory(f.owners[0].queue, grant, draft)),
        /inventory speed grant/,
      )
    }
    for (const owner of [
      clone,
      new Proxy(speed, { get: trap, getPrototypeOf: trap, ownKeys: trap, getOwnPropertyDescriptor: trap }),
    ])
      assert.throws(
        () =>
          f.engine.prepareDraft((draft: any) =>
            Reflect.apply(api.InventorySpeed.prototype.notify, owner, [f.actors[0], draft]),
          ),
        /private|brand|receiver/i,
      )
    assert.equal(traps, 0)
    assert.throws(
      () =>
        new api.InventorySpeed({
          manager: f.manager,
          ownership: f.ownership,
          references: other.references,
          engine: f.engine,
          world: f.world,
        }),
      /another|world|binding|tuple/i,
    )
    assert.throws(
      () => f.engine.prepareDraft((draft: any) => speed.notify(other.actors[0], draft)),
      /current actor|foreign|another|manager/i,
    )
    let old: any
    const empty = f.engine.prepareDraft((draft: any) => {
      old = draft
    })
    empty.rollback()
    assert.throws(() => speed.notify(f.actors[0], old), /active draft|draft/i)
    assert.deepEqual(inventoryRunImage(f), before)
    assert.deepEqual(inventoryRunImage(other), otherBefore)
    commit(f.engine.prepareDraft((draft: any) => assert.equal(speed.notify(f.actors[0], draft).nativeReturn, 1)))
    assertInventoryFlagOnly(before, inventoryRunImage(f), f.actors[0].sourcePath, 0)
    assert.deepEqual(inventoryRunImage(other), otherBefore)
  } finally {
    speed.dispose()
  }
})

/** Accept only genuine elapsed time and the actual global MAIN/inFlight head.
 * No caller-selected Queue step, saved row, path or animation word is installed. */
function inventoryConsumerPrepareBoundary(f: any): void {
  for (let part = 0; part < 4; part++) {
    let view = common(f)
    if (view.phase === 'pumping') {
      if (view.inFlight || (view.main[0] && view.main[0].dueNative <= view.clockNative)) return
      assert.deepEqual(
        f.drain(),
        { operations: 0, events: 0 },
        'only a genuinely event-empty pump may close before more time',
      )
      view = common(f)
    }
    assert.equal(view.phase, 'idle')
    const head = view.main[0]
    assert.ok(head, 'the real active route must retain a MAIN event')
    const elapsed = Math.min(250, Math.max(5, Math.ceil((head.dueNative - view.clockNative) / 8)))
    commit(f.prepareClock(elapsed))
    view = common(f)
    if (view.inFlight || (view.main[0] && view.main[0].dueNative <= view.clockNative)) return
  }
  assert.fail('bounded genuine clock chunks did not make the actual MAIN head due')
}
function inventoryConsumerRow(f: any, index: number): any {
  return movement(f).actors.find((row: any) => row.sourcePath === f.actors[index].sourcePath)
}

test('actual inventory notification is consumed by genuine4305D0 with source cadence and deferred deadline plus full undo and retry', async t => {
  const f = await pumpFixture(t),
    speed = inventorySpeedOwner(f),
    actor = f.actors[0],
    queue = f.owners[0].queue
  try {
    // The byte-backed cohort has Lukan at84163,90219, the other NPC at84165,
    // and a real loaded dry sector beginning84160. The genuine native adjacent
    // planner must admit this west command; no route or Source verdict is injected.
    assert.deepEqual([actor.base.location.x, actor.base.location.y], [84163, 90219])
    request(f, [1])
    commit(
      f.prepare((draft: any) =>
        assert.equal(
          api.requestAuthorityOriginalNpcRunShared(
            queue,
            { low: actor.base.location.y, high: actor.base.location.x - 1 },
            3,
            draft,
          ),
          true,
        ),
      ),
    )
    let ready = false,
      setupBoundaries = 0
    for (; setupBoundaries < 128; setupBoundaries++) {
      const state = api.inspectAuthorityOriginalNpcRunQueue(queue).state,
        motion = inventoryConsumerRow(f, 0).motion,
        animation = (motion.currentAid >>> 6) & 31
      if (
        state.process?.origin === 'event' &&
        state.process.phase === 'callback' &&
        state.currentState === 2 &&
        (state.frames.at(-1)?.goal === 5 || state.frames.at(-1)?.goal === 61) &&
        (animation === 1 || animation === 6)
      ) {
        ready = true
        break
      }
      assert.equal(state.active, true, 'the actual route must reach MoveUpdate before ending')
      inventoryConsumerPrepareBoundary(f)
      boundary(f)
    }
    assert.equal(ready, true, 'bounded actual global callbacks must reach the first ordinary4305D0 continuation')
    const input = api.readAuthorityOriginalNpcMotionInputs(f.inputs, actor)
    assert.deepEqual(
      [input.bodyType, input.dexterity, input.speed],
      [0, 10, 10],
      'genuine immutable Source row determines this finite timing witness',
    )
    const beforeNotify = inventoryRunImage(f),
      beforeState = beforeNotify.queues[0],
      motionBefore = inventoryConsumerRow(f, 0).motion,
      animation = (motionBefore.currentAid >>> 6) & 31,
      expectedInterval = animation === 1 ? 47 : 43,
      slot = api.readAuthorityOriginalNpcRunGoalSlot(queue, f.world, null),
      key = slot.commonCell.key
    const motionOwner = f.owners[0].motion,
      sourceOffset = api.NpcMotion.prototype.sourceOffset,
      peekCurrentAid = api.NpcMotion.prototype.peekCurrentAid,
      oldFrame = (motionBefore.currentAid >>> 14) & 31,
      nextFrame = (oldFrame + 1) % 3,
      rotation = (motionBefore.currentAid >>> 11) & 7,
      frameDelta = (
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
      )[rotation]!,
      expectedWord = ((motionBefore.currentAid & ~(31 << 14)) | (nextFrame << 14)) >>> 0,
      expectedOffset = [
        motionBefore.locomotion.screenOffset[0] + frameDelta[0],
        motionBefore.locomotion.screenOffset[1] + frameDelta[1],
      ]
    assert.ok(oldFrame < 3)
    assert.deepEqual(
      motionBefore.locomotion.screenOffset,
      [0, 0],
      'this is the first centered ordinary frame of the three-frame byte-backed clip',
    )
    assert.equal(Reflect.apply(peekCurrentAid, motionOwner, [actor]), motionBefore.currentAid)
    const originalOffset = Reflect.apply(sourceOffset, motionOwner, [actor])
    assert.deepEqual([originalOffset[0], originalOffset[1]], motionBefore.locomotion.screenOffset)
    assert.deepEqual(
      [actor.base.offset.x, actor.base.offset.y],
      [0, 0],
      'imported Base offset remains immutable Source evidence',
    )
    assert.equal(
      beforeState.frameIntervalMs,
      expectedInterval,
      'actual42E9B0/42EE90 begin already used Human speed10: Walk47ms or Run43ms',
    )
    assert.equal(beforeState.flags & 0x80, 0)
    assert.ok(beforeNotify.core.inFlight)
    assert.equal(beforeNotify.core.inFlight.slot, slot.commonCell.slot)
    commit(f.prepare((draft: any) => assert.equal(speed.notify(actor, draft).nativeReturn, 1)))
    const notified = inventoryRunImage(f)
    assertInventoryFlagOnly(beforeNotify, notified, actor.sourcePath, 0)
    const paused = notified.queues[0].process,
      deadline = notified.queues[0].dueAnimationMs,
      acceptedBase = paused.scheduleBase === 'current' ? paused.animationMs : paused.eventMs,
      expectedNextDue = acceptedBase + expectedInterval * 8,
      host = f.engine.host,
      original = host.prepareFinalizedWorld,
      descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
      marker = new Error('owned late actual inventory timing consumer fault')
    let applied = false,
      failedEvent: any,
      failedDraw: number | undefined
    Object.defineProperty(host, 'prepareFinalizedWorld', {
      configurable: true,
      writable: true,
      value: function (draft: any, ...rest: any[]) {
        const actual = Reflect.apply(original, this, [draft, ...rest]) as any
        assert.ok(actual)
        return {
          rollbackBarrier: true,
          preflightApply() {
            actual.preflightApply()
          },
          apply() {
            actual.apply()
            const current = api.readAuthorityOriginalNpcRunPrioritySlot(queue, f.world, draft, 'applied')
            assert.equal(current.actor === actor, true)
            assert.equal(current.cell.key === key, true)
            assert.equal(current.flags & 0x80, 0)
            assert.equal(
              Reflect.apply(peekCurrentAid, motionOwner, [actor]),
              expectedWord,
              'the actual byte-backed next frame applied before the fault',
            )
            const offset = Reflect.apply(sourceOffset, motionOwner, [actor])
            assert.deepEqual(
              [offset[0], offset[1]],
              expectedOffset,
              'the defining Motion owner applied the exact ART frame delta',
            )
            assert.deepEqual(
              [actor.base.offset.x, actor.base.offset.y],
              [0, 0],
              'Motion preserves the imported Base offset',
            )
            applied = true
            throw marker
          },
          preflightRollback() {
            actual.preflightRollback()
          },
          rollback() {
            actual.rollback()
          },
          publish() {
            actual.publish()
          },
          discard() {
            actual.discard()
          },
        }
      },
    })
    let failed: any
    try {
      failed = f.prepare((draft: any) => {
        failedDraw = draft.random(0, 32767)
        failedEvent = f.step(draft)
      })
      assert.equal(failedEvent?.subject, actor.sourcePath)
      assert.equal(failedEvent?.result?.operation, '004305D0')
      assert.throws(() => failed.commit(), /owned late actual inventory timing consumer fault|commit/)
    } finally {
      if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
      else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
    }
    assert.equal(applied, true, 'real applied slot and physical frame checks must pass before the injected marker')
    assert.deepEqual(
      inventoryRunImage(f),
      notified,
      'actual frame, bit80, paused deadline, common event, other actor, budgets and RNG rewind together',
    )
    assert.throws(
      () => failed.commit(),
      /stale|current|transaction/i,
      'failed actual consumer transaction cannot replay',
    )
    let event: any, retryDraw: number | undefined
    const retry = f.prepare((draft: any) => {
        retryDraw = draft.random(0, 32767)
        event = f.step(draft)
      }),
      candidate = copy(retry.candidate)
    assert.equal(retryDraw, failedDraw, 'rewound actual RNG produces the same honest retry draw')
    assert.equal(event?.subject, actor.sourcePath)
    assert.equal(event?.result?.operation, '004305D0')
    commit(retry)
    const after = inventoryRunImage(f),
      state = after.queues[0],
      motion = inventoryConsumerRow(f, 0).motion
    assert.equal(motion.currentAid, expectedWord)
    assert.deepEqual(
      motion.locomotion.screenOffset,
      expectedOffset,
      'honest retry installs the same exact frame and private offset',
    )
    assert.deepEqual([actor.base.offset.x, actor.base.offset.y], [0, 0])
    assert.equal(state.flags & 0x80, 0, 'actual4305D0 consumes the Speed-produced notification')
    assert.equal(
      state.frameIntervalMs,
      expectedInterval,
      'genuine admitted Source profile supplies the recalculated interval',
    )
    assert.equal(
      state.dueAnimationMs,
      deadline,
      'the paused queue deadline remains unchanged at the actual callback boundary',
    )
    assert.equal(state.process.phase, 'control')
    assert.equal(state.process.eventMs, paused.eventMs)
    assert.equal(state.process.animationMs, paused.animationMs)
    assert.equal(state.process.scheduleBase, paused.scheduleBase)
    assert.equal(state.process.callbacks, paused.callbacks + 1)
    assert.equal(state.process.delay, 0xfffffffe)
    assert.equal(
      motion.locomotion.dueGameMs,
      expectedNextDue,
      'native motion uses the accepted process base, not notification time',
    )
    assert.equal(state.flags, ((notified.queues[0].flags | 0x100000 | 0x10) & ~0x80) >>> 0)
    assert.deepEqual(after.core.inFlight, notified.core.inFlight)
    assert.deepEqual(after.core.main, notified.core.main)
    assert.deepEqual(after.core.pending, notified.core.pending)
    assert.equal(after.core.clockNative, notified.core.clockNative)
    assert.equal(after.core.scheduled, notified.core.scheduled)
    assert.equal(after.core.consumed, notified.core.consumed)
    assert.deepEqual(after.queues[1], notified.queues[1])
    assert.deepEqual(after.pumps[1], notified.pumps[1])
    assert.deepEqual(
      after.movement.actors.find((row: any) => row.sourcePath === f.actors[1].sourcePath),
      notified.movement.actors.find((row: any) => row.sourcePath === f.actors[1].sourcePath),
    )
    assert.deepEqual(after.movement.budget, notified.movement.budget)
    assert.deepEqual(after.resources, notified.resources)
    assert.deepEqual(f.engine.snapshot(), candidate)
    assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(queue, f.world, null).commonCell.key === key, true)
    // Original4305D0's true control delays by the actual refreshed interval.
    // No additional real time is accepted between callback, control and schedule.
    const control = boundary(f)
    assert.equal(control.subject, actor.sourcePath)
    const controlled = api.inspectAuthorityOriginalNpcRunQueue(queue).state
    assert.equal(controlled.process.phase, 'schedule')
    assert.equal(controlled.dueAnimationMs, deadline)
    const scheduled = boundary(f)
    assert.equal(scheduled.subject, actor.sourcePath)
    assert.equal(scheduled.result.status, 'scheduled')
    const complete = api.inspectAuthorityOriginalNpcRunQueue(queue).state
    assert.equal(complete.process, null)
    assert.equal(complete.dueAnimationMs, expectedNextDue)
    assert.equal(complete.frameIntervalMs, expectedInterval)
    assert.equal(common(f).clockNative, notified.core.clockNative)
    assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(queue, f.world, null).commonCell.key === key, true)
    t.diagnostic(
      'known Source speed10 consumer only; no dynamic NPC stat change or literal unmodeled cf8 DWORD is claimed; setup boundaries ' +
        setupBoundaries,
    )
  } finally {
    speed.dispose()
  }
})
