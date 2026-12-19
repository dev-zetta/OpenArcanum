// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine loaded GameMap/Sector + native-byte Source bindings; World constructs its actual Queue.
// Actual restore through World-created Source generations, real Resource/Reference candidates and the shared Core; no SDK grant.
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
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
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
async function fixture(
  t: import('node:test').TestContext,
  badPalette = false,
  planner = false,
  standing = false,
  scene = false,
) {
  const cleanup: (() => unknown)[] = [],
    publicationEpoch = { value: 1 },
    box: any = {},
    f = await createOriginalNpcRouteWorld(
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
        epoch: () => publicationEpoch.value,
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
  return { ...f, publicationEpoch, loader, capture, reader, document, files, options, load, bind, box }
}

function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

const native = (x: number, y: number) => ({ low: y, high: x })

async function pumpFixture(t: import('node:test').TestContext) {
  const f = await fixture(t, false, true, true),
    bound = await f.bind(),
    services = bound.services
  const planner = (f.box.planner = new api.PlannerInputs({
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
        throw Error('unreached Portal Use in clock fixture')
      },
    }),
    routeOptions = {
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
    route = (f.box.route = new api.RouteWorld(routeOptions)),
    queueOptions = { ...routeOptions, route },
    queue = bound.world.bindNpcRunQueue(queueOptions),
    pump = new api.AnimationPump({ world: bound.world, queue, queueOptions }),
    calendarBytes = Buffer.from('{4}{1885} {5}{15}'),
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
  t.after(() => {
    pump.dispose()
    calendar.dispose()
  })
  let late = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const bundle = bound.world.prepareNpcQueuedFinalizedWorld(draft),
      parts: any[] = bundle ? [bundle.queue, bundle.route, bundle.motion].filter(Boolean) : []
    // Exact Server NPC frame order: actual Queue/Route/Motion, semantic Ground
    // moves, then same-reference SourceFrame light. No allocation re-generation.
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
        throw Error('owned native frame cannot provide a non-motion light operation')
      })
      parts.push(
        f.lights.prepareSourceFrame({ references: f.references, registry: f.manager.entities, draft, operations }),
      )
    }
    const core = api.prepareAuthorityOriginalAnimationFinalizedWorld(bound.world, draft)
    if (core) parts.unshift(core)
    if (late)
      parts.push({
        preflightApply() {},
        apply() {
          throw Error('late actual animation clock common failure')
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
        api.stageAuthorityOriginalAnimationClock(bound.world, elapsed, false, draft)
      },
    )
  return {
    ...f,
    ...bound,
    services,
    planner,
    portals,
    route,
    queueOptions,
    queue,
    pump,
    calendar,
    spatial,
    prepareClock,
    drain: () => api.drainAuthorityOriginalAnimationScheduler(bound.world),
    step: (draft: any) => api.stepAuthorityOriginalAnimationEvent(bound.world, draft),
    common: () => api.readAuthorityOriginalAnimationView(bound.world),
    late(value = true) {
      late = value
    },
  }
}

const copy = (x: any) => JSON.parse(JSON.stringify(x))
const inspect = (f: any) => api.inspectAuthorityOriginalNpcRunQueue(f.queue).state
const counts = (f: any) => api.readAuthorityOriginalNpcRunPumpCell(f.queue)
const common = (f: any) => f.world.animationSchedulerSnapshot()
const run = (f: any) => f.world.npcRunCheckpointSnapshot()
const currentKey = (f: any) => api.readAuthorityOriginalNpcRunGoalSlot(f.queue, f.world, null).commonCell?.key ?? null
function failureDetail(error: unknown, depth = 0): string {
  const message = error instanceof Error ? error.message.slice(0, 1024) : String(error).slice(0, 1024)
  return depth < 3 && error instanceof AggregateError
    ? message +
        ' [' +
        error.errors
          .slice(0, 8)
          .map(value => failureDetail(value, depth + 1))
          .join('; ') +
        ']'
    : message
}
function stableRun(value: any) {
  const result = copy(value)
  delete result.budget.ageMs
  return result
}
function semantic(f: any) {
  return {
    queue: stableRun(run(f)),
    motion: f.world.npcMotionCheckpointSnapshot(),
    core: common(f),
    resources: f.resources.snapshot(),
    scripts: f.scripts.snapshot(),
    references: f.references.snapshot(),
    ground: f.order.snapshot(),
    lights: f.lights.snapshot(),
    words: f.world.snapshot(),
    location: [f.lukan.base.location.x, f.lukan.base.location.y],
    epoch: f.publicationEpoch.value,
  }
}
function requestCurrent(f: any) {
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.pump.request(native(f.lukan.base.location.x, f.lukan.base.location.y), 3, draft), true)
    }),
  )
}
function selectedBoundary(f: any) {
  let selected: any
  commit(
    f.engine.prepareDraft((draft: any) => {
      selected = f.step(draft)
    }),
  )
  assert.equal(selected?.lane, 'run')
  return selected
}
function externalBoundary(f: any) {
  let selected: any
  commit(
    f.engine.prepareDraft((draft: any) => {
      selected = api.stepAuthorityOriginalNpcRunSharedExternal(f.queue, draft)
    }),
  )
  return selected
}
function saved(f: any) {
  return copy({
    run: run(f),
    motion: f.world.npcMotionCheckpointSnapshot(),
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
  assert.throws(() => run(f), /restor|checkpoint|quiescent|outstanding|reserv/)
  assert.throws(() => f.queue.dispose(), /restore|finish Queue|checkpoint/)
  assert.throws(() => f.route.dispose(), /finish route reads|restore|reservation/)
}
/** Actual World creates its own SourceRestoreGeneration from the NEW genuine
 * Resource/Reference/registry candidates. No generation or Core key is supplied
 * by the test. Source tail release remains after every outer physical undo. */
function restore(f: any, image: any, late = false) {
  const oldEpoch = f.publicationEpoch.value,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    placement = api.preparePartyPlacement(
      [{ entity: f.lukan, destination: f.map, position: [...image.motion.location], sourceOffset: [0, 0] }],
      'validated-overlap',
      undefined,
      'restore',
    ),
    resources = f.resources.prepareRestore(image.resources, image.resources.clockMs),
    scripts = f.scripts.prepareRestore(image.scripts),
    references = f.references.prepareRestore(image.references, registry, f.mint(registration), registration),
    runs = f.services.runs.prepareRestore(image.runs, { references, registry, resources }),
    calendar = f.calendar.prepareRestore(image.calendar, scripts.transaction.candidate.clockMs)
  let source: any, ground: any, light: any, group: any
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
      npcMotionSnapshot: image.motion,
      npcLocation: [...image.motion.location],
      npcRunSnapshot: image.run,
      actorAnimationSnapshot: null,
      animationSnapshot: image.core,
    })
    ground = f.order.prepareRestore(image.ground, { allocations: references.allocations, registry })
    const rows = api.readAuthorityRuntimeReferenceCandidate(references.allocations, f.references, f.manager, registry),
      bindings = rows
        .filter((row: any) => row.row.active && row.actor)
        .map((row: any) => ({
          actor: row.actor,
          seed: f.seeds.capture(row.actor, { allocations: references.allocations, registry, registration }),
          initialRenderWord: f.lights.renderState.read(row.actor),
          mapId: row.actor.map.id,
          location:
            row.actor === f.lukan ? [...image.motion.location] : [row.actor.base.location.x, row.actor.base.location.y],
          offset:
            row.actor === f.lukan
              ? [...image.motion.locomotion.screenOffset]
              : [row.actor.base.offset.x, row.actor.base.offset.y],
        })),
      fault = {
        preflightApply() {},
        apply() {
          throw Error('owned late retained Run Source restore fault')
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
  let physicalApplied = false
  return {
    source,
    registry,
    resources,
    placement,
    group,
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
      physicalApplied = true
      group.apply()
    },
    publish() {
      resources.publish()
      scripts.transaction.flushEffects()
      assert.deepEqual(scripts.transaction.publicationErrors, [])
      calendar.publish()
      try {
        group.publish()
      } catch (error) {
        throw new Error(failureDetail(error), { cause: error })
      }
      registration.publish()
      group.discard()
      source.discard()
      resources.discard()
      calendar.discard()
    },
    undo() {
      assert.equal(physicalApplied, true)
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
    cancel() {
      group.discard()
      source.discard()
      calendar.discard()
      resources.discard()
      scripts.transaction.rollback()
      registration.rollback()
      placement.rollback()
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
  return p
}
function assertRestored(f: any, image: any) {
  assert.deepEqual(stableRun(run(f)), stableRun(image.run))
  assert.deepEqual(f.world.npcMotionCheckpointSnapshot(), image.motion)
  assert.deepEqual(common(f), image.core)
  assert.deepEqual(f.resources.snapshot(), image.resources)
  assert.deepEqual(f.scripts.snapshot(), image.scripts)
  assert.deepEqual(f.calendar.snapshot(), image.calendar)
  const age = run(f).budget.ageMs
  assert.equal(age === null, image.run.budget.ageMs === null)
  if (age !== null)
    assert.equal(
      age >= image.run.budget.ageMs,
      true,
      'real monotonic observation can advance the restored relative search window',
    )
}

test('actual World restores an in-flight Run control boundary on retained and fresh Source owners without replaying its callback', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.prepareClock(5))
  const first = selectedBoundary(f),
    image = saved(f),
    old = currentKey(f)
  assert.equal(first.continuation, false)
  assert.equal(image.core.phase, 'pumping')
  assert.equal(image.run.state.process.phase, 'control')
  assert.equal(image.run.state.process.callbacks, 1)
  assert.equal(image.core.inFlight.eventId, first.eventId)
  assert.deepEqual([image.run.pump.consumed, image.core.consumed], [1, 0])
  const next = selectedBoundary(f),
    expected = semantic(f)
  assert.equal(next.continuation, true)
  assert.equal(next.eventId, first.eventId)
  assert.equal(inspect(f).process.callbacks, 1)
  load(f, image)
  assertRestored(f, image)
  assert.equal(currentKey(f) !== old, true, 'actual Core restore mints another private membership key')
  const resumed = selectedBoundary(f)
  assert.deepEqual([resumed.eventId, resumed.continuation, resumed.result], [next.eventId, true, next.result])
  // Reference/Resource epochs and publication epochs legitimately advance on a
  // real restore. Compare only the actual Kernel/Core continuation result here.
  assert.deepEqual(stableRun(run(f)), expected.queue)
  assert.deepEqual(common(f), expected.core)
  assert.equal(inspect(f).process.callbacks, 1, 'the already-completed native callback is not executed twice')
  const fresh = await pumpFixture(t),
    coldKey = currentKey(fresh)
  assert.equal(coldKey, null)
  load(fresh, image)
  assertRestored(fresh, image)
  assert.equal(currentKey(fresh) !== old, true)
  const freshNext = selectedBoundary(fresh)
  assert.deepEqual([freshNext.eventId, freshNext.continuation, freshNext.result], [next.eventId, true, next.result])
  assert.deepEqual(stableRun(run(fresh)), expected.queue)
  assert.deepEqual(common(fresh), expected.core)
  f.drain()
  fresh.drain()
  assert.deepEqual([counts(f).consumed, counts(fresh).consumed, counts(f).freed, counts(fresh).freed], [1, 1, 1, 1])
})

test('actual World restores external future-event cleanup before and after cancellation without turning it into a consumed event', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.engine.prepareDraft((draft: any) => api.interruptAuthorityOriginalNpcRunQueue(f.queue, 0, draft)))
  const waiting = saved(f),
    old = currentKey(f)
  assert.equal(waiting.run.state.process.origin, 'external')
  assert.equal(waiting.run.state.process.eventMs > waiting.run.state.process.animationMs, true)
  assert.deepEqual(
    [waiting.core.phase, waiting.core.inFlight, waiting.core.main.length, waiting.run.pump.queuedType2],
    ['idle', null, 1, 1],
  )
  load(f, waiting)
  assertRestored(f, waiting)
  assert.equal(currentKey(f) !== old, true)
  commit(f.prepareClock(1))
  assert.equal(externalBoundary(f).operation, 'cancel-animation-events')
  const cancelled = saved(f)
  assert.equal(cancelled.run.state.process.phase, 'reverse-cleanup')
  assert.deepEqual(
    [
      cancelled.core.inFlight,
      cancelled.core.main.length,
      cancelled.run.pump.consumed,
      cancelled.run.pump.cancelled,
      cancelled.run.pump.queuedType2,
    ],
    [null, 0, 0, 1, 0],
  )
  externalBoundary(f)
  load(f, cancelled)
  assertRestored(f, cancelled)
  const result = f.drain()
  assert.equal(result.events, 0)
  assert.equal(result.operations > 0, true)
  assert.deepEqual([counts(f).consumed, counts(f).cancelled, counts(f).cancelCalls, counts(f).freed], [0, 1, 1, 1])
  assert.deepEqual(
    [common(f).phase, common(f).cells.length, common(f).main.length, common(f).pending.length, common(f).inFlight],
    ['idle', 0, 0, 0, null],
  )
})

test('actual World restores the inactive post-free event tail with its cell and finishes it exactly once', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.prepareClock(5))
  let found = false
  for (let n = 0; n < 32; n++) {
    selectedBoundary(f)
    if (inspect(f).process?.phase === 'post-interrupt') {
      found = true
      break
    }
  }
  assert.equal(found, true, 'real native cleanup reaches the retained post-free event boundary')
  const image = saved(f),
    old = currentKey(f)
  assert.deepEqual(
    [image.run.state.active, image.run.state.flags, image.run.state.frames.length, image.run.state.process.origin],
    [false, 0, 0, 'event'],
  )
  assert.equal(image.run.cell !== null, true)
  assert.equal(image.core.inFlight !== null, true)
  assert.deepEqual([image.run.pump.freed, image.run.pump.consumed, image.core.consumed], [1, 1, 0])
  selectedBoundary(f)
  f.drain()
  assert.equal(currentKey(f), null)
  load(f, image)
  assertRestored(f, image)
  assert.equal(currentKey(f) !== old, true)
  const tail = selectedBoundary(f)
  assert.equal(tail.continuation, true)
  assert.equal(inspect(f).process, null)
  assert.equal(currentKey(f), null)
  f.drain()
  assert.deepEqual([counts(f).consumed, counts(f).freed, common(f).consumed], [1, 1, 1])
  const ended = semantic(f)
  commit(f.prepareClock(1))
  f.drain()
  assert.deepEqual(stableRun(run(f)), ended.queue)
  assert.equal(common(f).scheduled, common(f).consumed + common(f).cancelled)
})

test('late actual Source restore failure holds Queue and Route until outer undo then retries the retained in-flight image', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.prepareClock(5))
  selectedBoundary(f)
  const image = saved(f)
  selectedBoundary(f)
  const before = semantic(f),
    old = currentKey(f),
    registry = f.manager.entities,
    p = restore(f, image, true)
  p.preflight()
  assert.throws(() => p.apply(), /owned late retained Run Source restore fault/)
  assert.equal(f.manager.entities === p.registry, true)
  blocked(f)
  p.undo()
  assert.equal(f.manager.entities === registry, true)
  assert.equal(currentKey(f) === old, true, 'failed restore restores the captured genuine old Core key')
  assert.deepEqual(semantic(f), before, 'logical/Core and every real physical prefix rewind after the outer-tail proof')
  load(f, image)
  assertRestored(f, image)
  assert.equal(currentKey(f) !== old, true)
  const next = selectedBoundary(f)
  assert.equal(next.continuation, true)
  assert.equal(inspect(f).process.callbacks, 1)
  f.drain()
  assert.deepEqual([counts(f).consumed, counts(f).freed], [1, 1])
})

test('a valid owned numeric allocation history restores local Run lifetime2 on physical cell1 generation1 through genuine Source composition', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.prepareClock(5))
  f.drain()
  const first = saved(f)
  assert.deepEqual([first.run.localGeneration, first.run.pump.freed, first.core.cells.length], [1, 1, 0])
  requestCurrent(f)
  commit(f.prepareClock(5))
  selectedBoundary(f)
  const actual = saved(f),
    image = copy(actual)
  assert.deepEqual([actual.run.localGeneration, actual.run.cell.slot, actual.run.cell.generation], [2, 0, 2])
  // Data-only valid ledger history, not a live cross-lane arbitration witness:
  // first Run used/free'd slot0; another inert allocation used slot0/gen2;
  // this Run then acquired slot1/gen1 before that other allocation released.
  // No copied key/provider/Source generation is created. Actual Core restore
  // parses this image and mints its fresh private keys through World.
  const priorCell = image.core.cells[0],
    moved = { slot: 1, generation: 1, allocationSerial: 2 }
  image.core.cells[0] = { ...priorCell, ...moved }
  image.core.slotGenerations[0] = 2
  image.core.slotGenerations[1] = 1
  image.core.nextAllocationSerial = 3
  image.core.physicalScratch[1] = copy(actual.core.physicalScratch[0])
  image.core.physicalScratch[0] = copy(first.core.physicalScratch[0])
  image.core.inFlight = { ...image.core.inFlight, ...moved }
  image.run.cell = moved
  assert.deepEqual([image.core.main.length, image.core.pending.length, image.core.cells.length], [0, 0, 1])
  load(f, image)
  assertRestored(f, image)
  assert.deepEqual(
    [run(f).localGeneration, run(f).cell.slot, run(f).cell.generation, run(f).cell.allocationSerial],
    [2, 1, 1, 2],
  )
  const next = selectedBoundary(f)
  assert.equal(next.continuation, true)
  assert.equal(inspect(f).process.callbacks, 1)
  f.drain()
  assert.deepEqual([counts(f).generation, counts(f).freed, counts(f).consumed, common(f).cells.length], [2, 2, 2, 0])
  assert.deepEqual(
    [common(f).slotGenerations[0], common(f).slotGenerations[1], common(f).nextAllocationSerial],
    [2, 1, 3],
  )
})

export type {}

test('genuine Source generation restores goal7 in-flight control on retained and fresh owners without callback replay', async t => {
  const f = await pumpFixture(t)
  commit(
    f.prepare((draft: any) => {
      assert.equal(
        api.requestAuthorityOriginalNpcAgendaMove(
          f.world,
          f.lukan,
          native(f.lukan.base.location.x, f.lukan.base.location.y),
          1,
          draft,
        ),
        true,
      )
    }),
  )
  assert.equal(inspect(f).frames[0].goal, 7)
  assert.equal(inspect(f).flags, 1)
  commit(f.prepareClock(5))
  const first = selectedBoundary(f),
    image = saved(f),
    old = currentKey(f)
  assert.equal(first.continuation, false)
  assert.equal(image.core.phase, 'pumping')
  assert.equal(image.run.state.process.phase, 'control')
  assert.equal(image.run.state.frames[0].goal, 7)
  assert.equal(image.run.state.frames[0].opaque7, 1)
  assert.equal(image.run.state.process.callbacks, 1)
  // Exact numeric decoder boundary only: the modified DATA is never adopted
  // as live Source state or used to supply a generation/Core key.
  const lastRow = copy(image.run)
  lastRow.state.currentState = 6
  assert.equal(api.readOriginalNpcRunSharedSnapshot(lastRow).state.currentState, 6, 'goal7 has seven native rows0..6')
  const outside = copy(lastRow)
  outside.state.currentState = 7
  assert.throws(() => api.readOriginalNpcRunSharedSnapshot(outside), /state index outside actual current goal table/)
  assert.equal(
    run(f).state.currentState,
    image.run.state.currentState,
    'malformed DATA does not change the actual retained Queue',
  )
  assert.equal(image.core.inFlight.eventId, first.eventId)
  assert.deepEqual([image.run.pump.consumed, image.core.consumed], [1, 0])
  const next = selectedBoundary(f),
    expected = semantic(f)
  load(f, image)
  assertRestored(f, image)
  assert.equal(currentKey(f) !== old, true, 'Source restore mints a fresh private common key')
  const resumed = selectedBoundary(f)
  assert.deepEqual([resumed.eventId, resumed.continuation, resumed.result], [next.eventId, true, next.result])
  assert.deepEqual(stableRun(run(f)), expected.queue)
  assert.deepEqual(common(f), expected.core)
  assert.equal(inspect(f).process.callbacks, 1)
  const fresh = await pumpFixture(t)
  assert.equal(currentKey(fresh), null)
  load(fresh, image)
  assertRestored(fresh, image)
  assert.equal(currentKey(fresh) !== old, true)
  const freshNext = selectedBoundary(fresh)
  assert.deepEqual([freshNext.eventId, freshNext.continuation, freshNext.result], [next.eventId, true, next.result])
  assert.deepEqual(stableRun(run(fresh)), expected.queue)
  assert.deepEqual(common(fresh), expected.core)
  f.drain()
  fresh.drain()
  assert.deepEqual([counts(f).consumed, counts(fresh).consumed, counts(f).freed, counts(fresh).freed], [1, 1, 1, 1])
})
