// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine loaded GameMap/Sector + native-byte Source bindings; World constructs its actual Queue.
// Genuine same-epoch registry replacement over the actual World-owned Queue and common scheduler; no SDK grant.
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
        "export {readOwnedRegistryGenerationMetadata} from './shared/entity/OwnedRegistryGeneration'",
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
        "export {default as RunQueue,inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunQueueStatus,captureAuthorityOriginalNpcRunMotionCapsule,assertAuthorityOriginalNpcRunMotionCapsule,readAuthorityOriginalNpcRunMotionIntrinsics,requestAuthorityOriginalNpcRunQueue,stepAuthorityOriginalNpcRunQueue,interruptAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {reserveAuthorityOriginalNpcRunRegistration} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {prepareAuthorityOriginalSourceRegistration,readAuthorityOriginalSourceRestore} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {assertAuthorityOriginalNpcRunQueueWorld,readAuthorityOriginalNpcRunCasting} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {stageAuthorityOriginalAnimationClock,drainAuthorityOriginalAnimationScheduler,prepareAuthorityOriginalAnimationFinalizedWorld,stepAuthorityOriginalAnimationEvent,readAuthorityOriginalAnimationView,snapshotAuthorityOriginalAnimationScheduler} from './server/authority/AuthorityOriginalSpellWorld'",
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
  ownedRegistry = false,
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
        routeDryTerrain: true,
        ...(ownedRegistry ? { ownedRegistry: true } : {}),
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

async function pumpFixture(t: import('node:test').TestContext, ownedRegistry = false) {
  const f = await fixture(t, false, true, true, false, ownedRegistry),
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

const inspect = (f: any) => api.inspectAuthorityOriginalNpcRunQueue(f.queue)
const pumpCell = (f: any) => api.readAuthorityOriginalNpcRunPumpCell(f.queue)
const message = (part: string) => (error: unknown) => error instanceof Error && error.message.includes(part)
function commonPrefix(f: any) {
  const { physicalScratch, ...view } = f.common()
  return { ...view, physicalScratchSha256: hash(JSON.stringify(physicalScratch)) }
}
function prefix(f: any) {
  return {
    queue: inspect(f),
    cell: pumpCell(f),
    clock: f.pump.readClock(),
    common: commonPrefix(f),
    scripts: f.engine.snapshot(),
    resources: f.resources.snapshot(),
    motion: f.motion.sourcePose(),
    offset: [...api.NpcMotion.prototype.sourceOffset.call(f.motion, f.lukan)],
    word: api.readAuthorityOriginalCurrentAid(f.aid, f.lukan),
    resourceRevision: api.readAuthorityResourceRevision(f.resources),
  }
}
function blocked(f: any) {
  assert.throws(() => inspect(f), /transaction is outstanding/)
  assert.throws(() => pumpCell(f), /transaction is outstanding/)
  assert.throws(() => f.queue.dispose(), /registration|finish Queue/)
  assert.throws(() => f.route.dispose(), /finish route reads/)
}
/** Actual empty Manager registration still installs a NEW Map. Source/Light
 * candidates use that exact Map, never a copied registry or supplied provider. */
function registration(f: any, options: { fault?: 'before-queue' | 'late'; draft?: any } = {}) {
  const oldRegistry = f.manager.entities,
    oldIds = [...oldRegistry.keys()],
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry
  let reference: any,
    links: any,
    light: any,
    source: any,
    common: any,
    undone = false
  try {
    reference = f.references.prepareUniverse(registry, f.mint(registration), registration)
    // An empty semantic plan still binds the genuine NEW Reference universe.
    // Ground adopts that exact allocation revision through its real journal.
    links = f.spatial.prepare([], { allocations: reference.allocations, registry })
    const rows = api.readAuthorityRuntimeReferenceCandidate(reference.allocations, f.references, f.manager, registry),
      bindings = rows
        .filter((row: any) => row.row.active && row.actor)
        .map((row: any) => ({
          actor: row.actor,
          seed: f.seeds.capture(row.actor, { allocations: reference.allocations, registry, registration }),
          initialRenderWord: 0,
          mapId: row.actor.map.id,
          location: [row.actor.base.location.x, row.actor.base.location.y],
          offset: api.NpcMotion.prototype.sourceOffset.call(f.motion, row.actor) ?? [
            row.actor.base.offset.x,
            row.actor.base.offset.y,
          ],
        }))
    light = f.lights.preparePopulation({
      references: f.references,
      allocations: reference.allocations,
      registry,
      registration,
      bindings,
      operations: [],
    })
    source = f.world.prepareRegistration({
      references: reference,
      registry,
      registration,
      ...(options.draft ? { draft: options.draft } : {}),
    })
    const early = [...(source.beforeDerived ?? [])],
      fault = {
        preflightApply() {},
        apply() {
          throw Error('owned registration ' + options.fault + ' fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      }
    if (options.fault === 'before-queue') early.splice(early.length - 1, 0, fault)
    const parts = [
      reference,
      ...early,
      links,
      light,
      ...source.participants,
      ...(options.fault === 'late' ? [fault] : []),
    ]
    common = api.prepareAuthorityWorldCommit(parts)
  } catch (error) {
    source?.discard()
    light?.discard()
    links?.discard()
    reference?.discard()
    registration.rollback()
    throw error
  }
  // Registration is an outer physical participant. The common derived barrier
  // undoes first; its Source tail releases only in discard AFTER all outer undo.
  const outer = {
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
  }
  const derived = {
    rollbackBarrier: true,
    preflightApply() {
      common.preflightApply()
    },
    apply() {
      common.apply()
    },
    preflightRollback() {
      common.preflightRollback()
    },
    rollback() {
      common.rollback()
      undone = true
    },
    publish() {
      common.publish()
      source.discard()
    },
    discard() {
      common.discard()
      if (undone) {
        source.rollbackComplete()
        undone = false
      }
      source.discard()
    },
  }
  return {
    oldRegistry,
    oldIds,
    registry,
    registration,
    reference,
    source,
    common,
    outer,
    derived,
    publish() {
      outer.preflightApply()
      derived.preflightApply()
      outer.apply()
      derived.apply()
      derived.publish()
      outer.publish()
    },
    cancel() {
      derived.discard()
      registration.rollback()
    },
    undo() {
      derived.preflightRollback()
      derived.rollback()
      outer.preflightRollback()
      outer.rollback()
      derived.discard()
    },
  }
}
/** One actual common-selected Run boundary. The World owns the queue head and
 * retains its in-flight event through each native physical/control boundary. */
function oneBoundary(f: any) {
  const state = inspect(f).state,
    clock = f.pump.readClock()
  if (f.common().phase === 'idle') {
    const elapsed =
      !state.process && state.active
        ? Math.max(1, Math.ceil(Math.max(0, state.dueAnimationMs - clock.clockNative) / 40) * 5 - clock.pumpRemainder)
        : 1
    commit(f.prepareClock(elapsed))
  }
  let selected: any
  commit(
    f.engine.prepareDraft((draft: any) => {
      selected = f.step(draft)
    }),
  )
  assert.equal(selected?.lane, 'run', 'the actual common head must select this retained Run')
  if (inspect(f).state.process === null) f.drain()
  return selected.result
}

function request(f: any, target = native(f.lukan.base.location.x, f.lukan.base.location.y)) {
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.pump.request(target, 3, draft), true)
    }),
  )
}

test('actual empty Manager registration preserves cold Queue and accepted clock through final reverse publication', async t => {
  const f = await pumpFixture(t),
    before = prefix(f),
    handle = f.references.handleFor(f.lukan),
    lease = f.manager.captureEntityAllocation(f.lukan),
    r = registration(f)
  assert.equal(f.map instanceof api.GameMap, true)
  assert.equal(f.map.getSector(1315, 1409) instanceof api.Sector, true)
  assert.equal(f.editor.profile, 'authority-editor-acquired-spatial-order-v1')
  assert.equal(r.registry !== r.oldRegistry, true)
  blocked(f)
  r.outer.preflightApply()
  r.derived.preflightApply()
  r.outer.apply()
  r.derived.apply()
  assert.equal(f.manager.entities === r.registry, true)
  blocked(f)
  // Common reverse publication releases genuine NPC Input/Motion before its
  // final generation discard performs the genuine common-registration tail proof.
  r.derived.publish()
  r.outer.publish()
  r.derived.discard()
  r.derived.discard()
  assert.deepEqual([...f.manager.entities.keys()], r.oldIds)
  assert.equal(f.manager.entities === r.oldRegistry, false)
  assert.deepEqual(prefix(f), before)
  assert.deepEqual(f.references.handleFor(f.lukan), handle)
  assert.equal(lease.isCurrent(), true)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.terrainBlocked(native(84163, 90219), 0, draft), 0)
    }),
  )
  // The genuine host finalizer can join a clock-only common Work and this
  // physical registry replacement using the SAME actual draft and generation.
  const oldFinalizer = f.engine.host.prepareFinalizedWorld,
    priorRegistry = f.manager.entities,
    priorQueue = inspect(f),
    priorCell = pumpCell(f)
  let joinedRegistration: any
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const actual = registration(f, { draft })
    joinedRegistration = actual
    let published = false
    try {
      const core = api.prepareAuthorityOriginalAnimationFinalizedWorld(f.world, draft)
      assert.ok(core, 'actual accepted clock must prepare the genuine common receipt')
      // As in Server.finish, hold the Source tail until the returned HOST
      // discard, after every earlier Engine physical participant has rewound.
      const derived = {
          ...actual.derived,
          publish() {
            try {
              actual.derived.publish()
            } finally {
              published = true
            }
          },
          discard() {
            if (published) actual.derived.discard()
          },
        },
        joined = api.prepareAuthorityWorldCommit([actual.outer, core, derived])
      return {
        ...joined,
        discard() {
          try {
            joined.discard()
          } finally {
            actual.derived.discard()
          }
        },
      }
    } catch (error) {
      actual.cancel()
      throw error
    }
  }
  try {
    commit(f.prepareClock(1))
  } finally {
    f.engine.host.prepareFinalizedWorld = oldFinalizer
  }
  assert.equal(f.manager.entities === joinedRegistration.registry, true)
  assert.equal(f.manager.entities === priorRegistry, false)
  assert.deepEqual(inspect(f), priorQueue)
  assert.deepEqual(pumpCell(f), priorCell)
  assert.deepEqual(f.pump.readClock(), { clockNative: 0, pumpRemainder: 1 })
  assert.equal(f.engine.clockMs, 8)
  assert.equal(f.calendar.snapshot().clockGameMs, 8)
  assert.deepEqual(f.drain(), { operations: 0, events: 0 })
  assert.equal(f.common().phase, 'idle')
})

test('a genuine acquired future event retains generation, due date and counters then consumes after registry publication', async t => {
  const f = await pumpFixture(t)
  request(f)
  const before = prefix(f)
  assert.equal(before.queue.state.active, true)
  assert.equal(before.queue.state.process, null)
  assert.equal(before.queue.state.dueAnimationMs > before.clock.clockNative, true)
  assert.deepEqual([before.cell.generation, before.cell.queuedType2], [1, 1])
  registration(f).publish()
  assert.deepEqual(prefix(f), before)
  commit(f.prepareClock(5))
  const drained = f.drain()
  assert.equal(drained.events, 1)
  assert.equal(drained.operations > 0, true)
  const after = pumpCell(f)
  assert.deepEqual(
    [after.generation, after.activeCount, after.queuedType2, after.consumed, after.freed],
    [1, 0, 0, 1, 1],
  )
  assert.equal(after.scheduled, after.consumed + after.cancelled + after.queuedType2)
})

test('an actual native begin and first frame retain private AID, offset and next callback across same-epoch registration', async t => {
  const f = await pumpFixture(t)
  request(f, native(84163, 90216))
  // Stop at the first real scheduled native gait boundary. This reaches actual
  // Queue-minted Motion Work, while remaining before frame3 sound/center hooks.
  let found = false
  for (let attempt = 0; attempt < 100; attempt++) {
    const state = inspect(f).state,
      pose = f.motion.sourcePose()
    if (state.active && state.process === null && pose.animation !== null) {
      found = true
      break
    }
    oneBoundary(f)
  }
  assert.equal(found, true, 'real Queue must schedule an ordinary native gait before the bound')
  const before = prefix(f),
    animation = (before.word >>> 6) & 31
  assert.equal(animation === 1 || animation === 6, true)
  assert.equal(before.queue.state.process, null)
  registration(f).publish()
  assert.deepEqual(prefix(f), before)
  let advanced = false
  for (let attempt = 0; attempt < 100; attempt++) {
    oneBoundary(f)
    const word = api.readAuthorityOriginalCurrentAid(f.aid, f.lukan)
    if (word !== before.word) {
      assert.equal((word >>> 14) & 31, 1, 'one real next frame preserves native frame progression')
      advanced = true
      break
    }
  }
  assert.equal(advanced, true)
  assert.equal(f.lukan.visual.classes.current.rawId, 0x28103010, 'loader Visual remains source data')
  assert.deepEqual([f.lukan.base.offset.x, f.lukan.base.offset.y], [0, 0])
  assert.equal(f.motion.sourcePose().animation !== null, true)
})

test('late derived failure keeps Queue and Route quarantined until real Registry and Resource outer undo', async t => {
  const f = await pumpFixture(t),
    before = prefix(f),
    hp = api.readAuthorityResourceActor(f.resources, f.npc)
  assert.equal(hp.maxHitPoints - hp.hitPoints, 3)
  const oldFinalizer = f.engine.host.prepareFinalizedWorld
  f.engine.host.prepareFinalizedWorld = () => undefined
  let observed = false,
    r: any
  try {
    const tx = f.prepare((draft: any) => {
      f.resources.healHp(f.npc.sourcePath, 3, draft)
      r = registration(f, { fault: 'late' })
      draft.enlist(r.outer)
      draft.enlist({
        apply() {},
        preflightRollback() {},
        rollback() {
          assert.equal(f.manager.entities === r.registry, true)
          assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).hitPoints, hp.maxHitPoints)
          blocked(f)
          assert.throws(() => f.world.dispose(), /finish actual Source\/common movement transactions before disposal/)
          observed = true
        },
        publish() {},
        discard() {},
      })
      draft.enlist(r.derived)
    })
    assert.throws(
      () => tx.commit(),
      (error: any) =>
        error instanceof Error &&
        error.message.includes('owned registration late fault') &&
        Reflect.get(error, 'code') !== 'ROLLBACK_FAILED',
    )
  } finally {
    f.engine.host.prepareFinalizedWorld = oldFinalizer
  }
  assert.equal(observed, true)
  assert.equal(f.manager.entities === r.oldRegistry, true)
  const after = prefix(f),
    { resourceRevision: beforeRevision, ...beforeSemantic } = before,
    { resourceRevision: afterRevision, ...afterSemantic } = after,
    beforeParts = beforeRevision.split('/'),
    afterParts = afterRevision.split('/')
  assert.deepEqual(
    afterSemantic,
    beforeSemantic,
    'all semantic resources, physical/Queue state, clocks and RNG rewind exactly',
  )
  assert.deepEqual(
    [afterParts[0], ...afterParts.slice(2)],
    [beforeParts[0], ...beforeParts.slice(2)],
    'Resource epoch/clock/sequence stay unchanged',
  )
  assert.equal(
    Number(afterParts[1]),
    Number(beforeParts[1]) + 2,
    'genuine Resource apply then undo each advance its monotonic mutation counter',
  )
  registration(f).publish()
  assert.deepEqual(prefix(f), after, 'registry-only publication never adds another Resource mutation')
})

test('generation preparation and started-before-Queue apply faults release only their genuine reservations and retry', async t => {
  const f = await pumpFixture(t),
    before = prefix(f)
  // Queue+Route reserve first; bad context then fails before any generation.
  assert.throws(() => f.world.prepareRegistration({}), /genuine prepared registry context/)
  assert.deepEqual(prefix(f), before)
  const r = registration(f, { fault: 'before-queue' })
  r.outer.preflightApply()
  r.derived.preflightApply()
  r.outer.apply()
  assert.throws(() => r.derived.apply(), /owned registration before-queue fault/)
  blocked(f)
  r.derived.preflightRollback()
  r.derived.rollback()
  blocked(f)
  r.outer.preflightRollback()
  r.outer.rollback()
  r.derived.discard()
  assert.equal(f.manager.entities === r.oldRegistry, true)
  assert.deepEqual(prefix(f), before)
  registration(f).publish()
  request(f)
  commit(f.prepareClock(5))
  assert.equal(f.drain().events, 1)
})

test('real pending common clock, own Queue Work, retained process and Route readset refuse unjoined registration without losing state', async t => {
  const f = await pumpFixture(t),
    before = prefix(f)
  const clock = f.prepareClock(5)
  assert.throws(() => f.world.prepareRegistration({}), /registration must name its actual animation draft/)
  clock.rollback()
  assert.deepEqual(prefix(f), before)
  const work = f.prepare((draft: any) => {
    assert.equal(f.pump.request(native(f.lukan.base.location.x, f.lukan.base.location.y), 3, draft), true)
  })
  assert.throws(() => f.world.prepareRegistration({}), /finish actual native process and Work/)
  work.rollback()
  assert.deepEqual(prefix(f), before)
  const query = f.prepare((draft: any) => {
    f.route.terrainBlocked(native(84163, 90219), 0, draft)
  })
  assert.throws(() => f.world.prepareRegistration({}), /route|Route|read|query|quiescent/)
  query.rollback()
  assert.deepEqual(prefix(f), before)
  request(f)
  oneBoundary(f)
  const processing = prefix(f)
  assert.equal(processing.queue.state.process !== null, true)
  assert.throws(() => f.world.prepareRegistration({}), /finish actual native process and Work/)
  assert.deepEqual(prefix(f), processing)
  // Full queued checkpoints now preserve this genuine unfinished native
  // process. They do not permit an ordinary registry rebase of that process.
  const motionImage = f.world.npcMotionCheckpointSnapshot(),
    runImage = f.world.npcRunCheckpointSnapshot(),
    common = api.snapshotAuthorityOriginalAnimationScheduler(f.world),
    json = JSON.parse(JSON.stringify(runImage))
  assert.equal(motionImage.profile, 'selected-source-npc17106-queued-motion-checkpoint-v1')
  assert.equal(runImage.profile, 'source-npc-run-shared-checkpoint-v1')
  assert.equal(runImage.actorId, f.lukan.sourcePath)
  assert.deepEqual(
    json.state.process,
    processing.queue.state.process,
    'actual JSON retains every unfinished native process field',
  )
  assert.equal(common.phase, 'pumping')
  assert.equal(common.inFlight.slot, runImage.cell.slot)
  assert.equal(common.inFlight.generation, runImage.cell.generation)
  assert.equal(common.inFlight.allocationSerial, runImage.cell.allocationSerial)
  const cell = common.cells.find((row: any) => row.slot === runImage.cell.slot)
  assert.equal(cell.lane, 'run')
  assert.equal(cell.subject, f.lukan.sourcePath)
  assert.equal(cell.generation, runImage.cell.generation)
  assert.equal(cell.allocationSerial, runImage.cell.allocationSerial)
  assert.equal(
    Array.isArray(f.world.snapshot().continuations),
    true,
    'the real current-word image is readable without consuming the native process',
  )
  assert.throws(() => f.world.prepareRestore(null, {}), /plain queued motion checkpoint DATA required/)
  assert.deepEqual(
    prefix(f),
    processing,
    'malformed restore releases the genuine Route reservation and preserves every committed process/clock/word field',
  )
})

test('captured genuine Casting clock and Source generation reject copied, foreign and wrong owner witnesses', async t => {
  const f = await pumpFixture(t),
    other = await pumpFixture(t),
    before = prefix(f),
    token = api.captureAuthorityOriginalEmptyRegistrationClock(f.services.casting),
    outer = f.manager.prepareStagedEntities([]),
    registry = outer.entityRegistry,
    reference = f.references.prepareUniverse(registry, f.mint(outer), outer),
    generation = api.prepareAuthorityOriginalSourceRegistration({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      references: f.references,
      allocations: reference.allocations,
      registry,
      registration: outer,
      scripts: f.scripts,
    }),
    expected = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      scripts: f.scripts,
    }
  try {
    assert.equal(api.readAuthorityOriginalSourceRestore(generation, expected, 'before').mode, 'registration')
    assert.throws(
      () => api.readAuthorityOriginalSourceRestore({ ...generation }, expected, 'before'),
      /genuine source restore/,
    )
    assert.throws(
      () => api.readAuthorityOriginalSourceRestore(generation, { ...expected, target: f.lukan }, 'before'),
      /another source composition/,
    )
    // A genuine Source generation alone cannot mint the World's private common
    // registration mapping. Positive binding is exercised through registration(f).
    assert.throws(
      () =>
        api.assertAuthorityOriginalEmptyRegistrationClock(f.services.casting, token, generation, expected, 'before'),
      /foreign or stale private animation registration proof/,
    )
    assert.throws(
      () =>
        api.assertAuthorityOriginalEmptyRegistrationClock(
          f.services.casting,
          { ...token },
          generation,
          expected,
          'before',
        ),
      { code: 'UNSUPPORTED_ORIGINAL_SPELL_CASTING' },
    )
    assert.throws(
      () =>
        api.assertAuthorityOriginalEmptyRegistrationClock(
          other.services.casting,
          token,
          generation,
          expected,
          'before',
        ),
      { code: 'UNSUPPORTED_ORIGINAL_SPELL_CASTING' },
    )
    const receipt = api.reserveAuthorityOriginalNpcRunRegistration(f.queue, f.world)
    try {
      assert.throws(() => receipt.bindGeneration({ ...generation }, f.npc), /genuine source restore/)
      assert.throws(() => receipt.bindGeneration(generation, f.npc), /foreign Run animation registration proof/)
    } finally {
      receipt.discard()
      receipt.discard()
    }
  } finally {
    generation.discard()
    reference.discard()
    outer.rollback()
  }
  assert.deepEqual(prefix(f), before)
})

async function retainedRegistration() {
  const closes: (() => unknown)[] = [],
    owned = {
      after(close: () => unknown) {
        closes.push(close)
      },
    } as import('node:test').TestContext,
    f = await pumpFixture(owned),
    token = api.captureAuthorityOriginalEmptyRegistrationClock(f.services.casting),
    receipt = api.reserveAuthorityOriginalNpcRunRegistration(f.queue, f.world),
    weak = [f.world, f.queue, f.route, f.services.casting, f.manager, f.map].map((value: any) => new WeakRef(value))
  receipt.discard()
  receipt.discard()
  for (const close of closes.reverse()) await close()
  closes.length = 0
  return { token, receipt, weak }
}
test('retained disposed registration receipt and branded empty clock token do not retain the genuine Source world', async t => {
  const gc = (globalThis as unknown as { gc?: () => void }).gc
  if (typeof gc !== 'function') {
    t.skip('bounded lifetime witness requires --expose-gc')
    return
  }
  const escaped = await retainedRegistration()
  for (let attempt = 0; attempt < 40; attempt++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    gc!()
    await new Promise<void>(resolve => setImmediate(resolve))
    if (escaped.weak.every((row: WeakRef<object>) => row.deref() === undefined)) break
  }
  assert.equal(
    escaped.weak.every((row: WeakRef<object>) => row.deref() === undefined),
    true,
    'only weak owners may escape completed registration',
  )
  escaped.receipt.discard()
  escaped.receipt.discard()
  assert.throws(() => escaped.receipt.preflightApply(), /terminal/)
  assert.equal(Object.isFrozen(escaped.token), true)
})
test('genuine bound Queue retains active Motion checkpoint offsets, native word and deadline without minting a restore grant', async t => {
  const f = await pumpFixture(t)
  request(f, native(84163, 90216))
  let image: any
  for (let n = 0; n < 100; n++) {
    oneBoundary(f)
    const candidate = api.snapshotAuthorityOriginalNpcQueuedMotion(f.motion)
    if (candidate.locomotion.mode !== null && candidate.locomotion.screenOffset.some((v: number) => v !== 0)) {
      image = candidate
      break
    }
  }
  assert.ok(image, 'actual native begin/update must expose a nonzero accepted offset')
  assert.equal(image.currentAid, api.readAuthorityOriginalCurrentAid(f.aid, f.lukan))
  assert.equal(image.native, true)
  assert.equal(image.segmentCompleted, false)
  assert.deepEqual(image.location, [f.lukan.base.location.x, f.lukan.base.location.y])
  assert.deepEqual(image.locomotion.screenOffset, api.NpcMotion.prototype.sourceOffset.call(f.motion, f.lukan))
  assert.deepEqual(
    [f.lukan.base.offset.x, f.lukan.base.offset.y],
    [0, 0],
    'supplier offset remains immutable source evidence',
  )
  assert.equal(Number.isSafeInteger(image.locomotion.dueGameMs) && image.locomotion.dueGameMs >= 0, true)
  assert.equal((image.currentAid >>> 14) & 31, image.locomotion.frame)
  const parsed = api.readOriginalNpcMotionQueuedCheckpoint(JSON.parse(JSON.stringify(image)))
  assert.deepEqual(parsed, image)
  assert.equal(Object.isFrozen(parsed.locomotion.screenOffset), true)
  assert.equal(Object.isFrozen(parsed.locomotion), true)
  for (const malformed of [
    { ...image, capability: {} },
    { ...image, currentAid: (image.currentAid ^ 0x800) >>> 0 },
    { ...image, locomotion: { ...image.locomotion, dueGameMs: -1 } },
    { ...image, locomotion: { ...image.locomotion, frame: 32 } },
    { ...image, locomotion: { ...image.locomotion, screenOffset: [-0x80000001, 0] } },
    { ...image, locomotion: { ...image.locomotion, segmentTarget: null, awaitingCenter: true } },
    { ...image, native: true, segmentCompleted: true },
    { ...image, location: [1, , 2] },
    new Proxy(image, {}),
  ])
    assert.throws(() => api.readOriginalNpcMotionQueuedCheckpoint(malformed), /queued motion checkpoint/)
  let getters = 0
  const accessor = { ...image }
  Object.defineProperty(accessor, 'currentAid', {
    enumerable: true,
    get() {
      getters++
      return image.currentAid
    },
  })
  assert.throws(() => api.readOriginalNpcMotionQueuedCheckpoint(accessor), /own DATA/)
  assert.equal(getters, 0)
  // Native inactive physical phases can retain a valid Walk/Run word after a
  // failed begin/discarded cleanup. DTO decoding must not replace it by Stand.
  const inactive = {
    ...image,
    runRequested: false,
    locomotion: {
      ...image.locomotion,
      mode: null,
      frame: 0,
      dueGameMs: null,
      awaitingCenter: false,
      segmentTarget: null,
    },
  }
  assert.equal(api.readOriginalNpcMotionQueuedCheckpoint(inactive).currentAid, image.currentAid)
  assert.deepEqual(
    api.readOriginalNpcMotionQueuedCheckpoint(inactive).locomotion.screenOffset,
    image.locomotion.screenOffset,
  )
  const outer = f.manager.prepareStagedEntities([]),
    registry = outer.entityRegistry,
    reference = f.references.prepareUniverse(registry, f.mint(outer), outer),
    generation = api.prepareAuthorityOriginalSourceRegistration({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      references: f.references,
      allocations: reference.allocations,
      registry,
      registration: outer,
      scripts: f.scripts,
    })
  try {
    assert.throws(
      () => api.prepareAuthorityOriginalNpcQueuedMotionRestore(f.motion, generation, f.npc, image, image.location),
      /genuine NEW Resource epoch/,
    )
  } finally {
    generation.discard()
    reference.discard()
    outer.rollback()
  }
  assert.deepEqual(
    api.snapshotAuthorityOriginalNpcQueuedMotion(f.motion),
    image,
    'wrong genuine registration mode releases its reservation without changing Motion',
  )
})
export type {}

test('genuine owned registry Queue registration preserves before installed undo and published native event roles', async t => {
  const f = await pumpFixture(t, true),
    beforeRegistry = f.manager.entities,
    before = prefix(f),
    ids = [...beforeRegistry.keys()],
    handle = f.references.handleFor(f.lukan),
    lease = f.manager.captureEntityAllocation(f.lukan),
    metadata = api.readOwnedRegistryGenerationMetadata(beforeRegistry)
  assert.ok(metadata, 'actual Manager must expose its defining-owner registry generation')
  assert.equal(beforeRegistry instanceof Map, false)
  assert.equal(Object.isFrozen(beforeRegistry), true)
  assert.equal(metadata.size, ids.length)
  const descriptor = Object.getOwnPropertyDescriptor(f.manager, 'entities')!
  assert.equal(typeof descriptor.get, 'function')
  assert.equal(descriptor.configurable, false)
  assert.equal(Object.hasOwn(descriptor, 'value'), false)
  const undone = registration(f)
  assert.equal(!!api.readOwnedRegistryGenerationMetadata(undone.registry), true)
  assert.equal(undone.registry === beforeRegistry, false)
  blocked(f)
  undone.outer.preflightApply()
  undone.derived.preflightApply()
  undone.outer.apply()
  undone.derived.apply()
  assert.equal(f.manager.entities === undone.registry, true)
  blocked(f)
  undone.undo()
  assert.equal(f.manager.entities === beforeRegistry, true)
  assert.deepEqual(prefix(f), before)
  assert.deepEqual(f.references.handleFor(f.lukan), handle)
  assert.equal(lease.isCurrent(), true)
  request(f)
  const scheduled = prefix(f),
    published = registration(f)
  assert.equal(scheduled.queue.state.active, true)
  assert.equal(scheduled.queue.state.process, null)
  assert.equal(scheduled.cell.queuedType2, 1)
  published.publish()
  published.derived.discard()
  assert.equal(f.manager.entities === published.registry, true)
  assert.equal(f.manager.entities === beforeRegistry, false)
  assert.deepEqual([...f.manager.entities.keys()], ids)
  assert.deepEqual(prefix(f), scheduled)
  assert.deepEqual(f.references.handleFor(f.lukan), handle)
  assert.equal(lease.isCurrent(), true)
  commit(f.prepareClock(5))
  assert.equal(f.drain().events, 1)
  const cell = pumpCell(f)
  assert.deepEqual([cell.generation, cell.activeCount, cell.queuedType2, cell.consumed, cell.freed], [1, 0, 0, 1, 1])
  assert.equal(cell.scheduled, cell.consumed + cell.cancelled + cell.queuedType2)
})
