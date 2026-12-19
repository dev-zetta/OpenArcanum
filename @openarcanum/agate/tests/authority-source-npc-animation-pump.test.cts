// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine loaded GameMap/Sector + native-byte Source bindings; World constructs its actual Queue.
// Genuine shared World clock/Core + World-owned Queue lifecycle; no live Server RunTo activation.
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
        "export {default as AnimationPump,selectOriginalNpcAnimationDispatch,assertAuthorityOriginalNpcAnimationPumpCanDispose} from './server/authority/AuthorityOriginalNpcAnimationPump'",
        "export {readAuthorityOriginalSpellCastingEmptyClock} from './server/authority/AuthorityOriginalSpellCasting'",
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
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {stageAuthorityOriginalAnimationClock,drainAuthorityOriginalAnimationScheduler,prepareAuthorityOriginalAnimationFinalizedWorld,stepAuthorityOriginalAnimationEvent,readAuthorityOriginalAnimationView,snapshotAuthorityOriginalAnimationScheduler} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {assertAuthorityOriginalInventoryNoAnimationGoal as assertInventoryNoGoal} from './server/authority/AuthorityOriginalSpellWorld'",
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
        "export {default as RunQueue,inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunQueueStatus,captureAuthorityOriginalNpcRunMotionCapsule,assertAuthorityOriginalNpcRunMotionCapsule,readAuthorityOriginalNpcRunMotionIntrinsics,requestAuthorityOriginalNpcRunQueue,stepAuthorityOriginalNpcRunQueue,interruptAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell,stepAuthorityOriginalNpcRunSharedExternal} from './server/authority/AuthorityOriginalNpcRunQueue'",
        "export {assertAuthorityOriginalNpcRunQueueWorld,readAuthorityOriginalNpcRunCasting} from './server/authority/AuthorityOriginalSpellWorld'",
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
    calendar = new api.Calendar(calendarContent)
  t.after(() => {
    pump.dispose()
    calendar.dispose()
  })
  let late = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const bundle = bound.world.prepareNpcQueuedFinalizedWorld(draft),
      physical: any[] = bundle ? [bundle.queue, bundle.route, bundle.motion].filter(Boolean) : [],
      core = api.prepareAuthorityOriginalAnimationFinalizedWorld(bound.world, draft),
      parts: any[] = [...(core ? [core] : []), ...physical]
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
    prepareClock,
    drain: () => api.drainAuthorityOriginalAnimationScheduler(bound.world),
    step: (draft: any) => api.stepAuthorityOriginalAnimationEvent(bound.world, draft),
    common: () => api.readAuthorityOriginalAnimationView(bound.world),
    late(value = true) {
      late = value
    },
  }
}

test('actual Source World and retained Casting supply one accepted clock independent of Script and Calendar units', async t => {
  const f = await pumpFixture(t),
    resources = f.resources.snapshot(),
    rng = f.engine.snapshot().rng
  assert.equal(api.readAuthorityOriginalNpcRunCasting(f.world, f.queue, f.queueOptions) === f.services.casting, true)
  assert.equal(f.pump.policyIdentity.includes('source-shared-animation-v1:world-core-clock2'), true)
  assert.deepEqual(f.pump.readClock(), { clockNative: 0, pumpRemainder: 0 })
  commit(f.prepareClock(1))
  assert.deepEqual(f.pump.readClock(), { clockNative: 0, pumpRemainder: 1 })
  assert.equal(f.engine.clockMs, 8)
  assert.equal(f.calendar.snapshot().clockGameMs, 8)
  assert.deepEqual(f.drain(), { operations: 0, events: 0 })
  commit(f.prepareClock(3))
  assert.deepEqual(f.pump.readClock(), { clockNative: 0, pumpRemainder: 4 })
  assert.equal(f.engine.clockMs, 32)
  assert.deepEqual(f.drain(), { operations: 0, events: 0 })
  commit(f.prepareClock(1))
  assert.deepEqual(f.pump.readClock(), { clockNative: 40, pumpRemainder: 0 })
  assert.equal(f.engine.clockMs, 40)
  assert.equal(f.calendar.snapshot().clockGameMs, 40)
  assert.deepEqual(f.drain(), { operations: 0, events: 0 })
  assert.equal(f.engine.snapshot().rng, rng)
  assert.deepEqual(f.resources.snapshot(), resources)
})
test('actual common late failure rewinds Casting, Script and Calendar before a genuine clock retry', async t => {
  const f = await pumpFixture(t),
    clock = f.pump.readClock(),
    common = f.common(),
    scripts = f.engine.snapshot(),
    calendar = f.calendar.snapshot(),
    resources = f.resources.snapshot()
  f.late()
  const tx = f.prepareClock(5)
  assert.throws(
    () => tx.commit(),
    (error: unknown) => error instanceof Error && error.message.includes('late actual animation clock common failure'),
  )
  assert.deepEqual(f.common(), common)
  assert.deepEqual(f.pump.readClock(), clock)
  assert.deepEqual(f.common(), common)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.calendar.snapshot(), calendar)
  assert.deepEqual(f.resources.snapshot(), resources)
  f.late(false)
  commit(f.prepareClock(5))
  assert.equal(f.pump.readClock().clockNative, 40)
  assert.equal(f.engine.clockMs, 40)
  assert.equal(f.calendar.snapshot().clockGameMs, 40)
  assert.deepEqual(f.drain(), { operations: 0, events: 0 })
})
test('prepared and applied clock acceptance stays reserved until actual discard or publication', async t => {
  const f = await pumpFixture(t),
    before = f.pump.readClock(),
    prepared = f.prepareClock(5)
  assert.throws(() => f.pump.readClock(), /quiescent|outstanding/)
  assert.throws(() => f.pump.stageClock(1, false, {}), /common World/)
  assert.throws(() => f.pump.drainCurrent(), /common World/)
  prepared.rollback()
  assert.deepEqual(f.pump.readClock(), before)
  const applied = f.prepareClock(5)
  applied.commit()
  assert.throws(() => f.pump.readClock(), /quiescent|outstanding/)
  applied.flushEffects()
  assert.equal(applied.publicationErrors.length, 0)
  assert.equal(f.pump.readClock().clockNative, 40)
  assert.deepEqual(f.drain(), { operations: 0, events: 0 })
})
test('genuine World tuple and captured Casting intrinsics reject substitute owners and ignore own method shadows', async t => {
  const f = await pumpFixture(t)
  let calls = 0
  assert.throws(
    () =>
      new api.AnimationPump({
        world: f.world,
        queue: Object.create(api.RunQueue.prototype),
        queueOptions: f.queueOptions,
      }),
  )
  assert.throws(
    () => new api.AnimationPump({ world: f.world, queue: f.queue, queueOptions: { ...f.queueOptions, motion: {} } }),
    /foreign|another|bound|supplier/,
  )
  Object.defineProperty(f.services.casting, 'readEmptyAnimationClock', {
    configurable: true,
    value() {
      calls++
      throw Error('own clock method must not be invoked')
    },
  })
  Object.defineProperty(f.services.casting, 'advance', {
    configurable: true,
    value() {
      calls++
      throw Error('own advance method must not be invoked')
    },
  })
  try {
    commit(f.prepareClock(5))
    assert.equal(f.pump.readClock().clockNative, 40)
    assert.deepEqual(f.drain(), { operations: 0, events: 0 })
    assert.equal(calls, 0)
  } finally {
    Reflect.deleteProperty(f.services.casting, 'readEmptyAnimationClock')
    Reflect.deleteProperty(f.services.casting, 'advance')
  }
})
test('owned numeric dispatch preserves a retained event clock, prior-event base and callback budget', async t => {
  const f = await pumpFixture(t),
    state = structuredClone(api.inspectAuthorityOriginalNpcRunQueue(f.queue).state)
  assert.equal(api.selectOriginalNpcAnimationDispatch(100, false, state), null)
  // Detached numeric selection confers no Source Work/token authority.
  state.active = true
  state.dueAnimationMs = 10
  assert.equal(api.selectOriginalNpcAnimationDispatch(9, false, state), null)
  assert.deepEqual(api.selectOriginalNpcAnimationDispatch(100, false, state), {
    animationMs: 100,
    scheduleBase: 'current',
  })
  state.process = {
    origin: 'event',
    phase: 'control',
    callbacks: 99,
    animationMs: 5,
    eventMs: 3,
    scheduleBase: 'previous-event',
    control: 0,
    delay: 0,
    yielding: false,
    cleanupIndex: 0,
    reverseChecked: false,
  }
  assert.deepEqual(api.selectOriginalNpcAnimationDispatch(100, false, state), {
    animationMs: 5,
    scheduleBase: 'previous-event',
  })
  assert.equal(state.process.callbacks, 99)
  assert.equal(state.process.eventMs, 3)
  assert.equal(api.selectOriginalNpcAnimationDispatch(100, true, state), null)
  assert.throws(() => api.selectOriginalNpcAnimationDispatch(4, false, state), /retained native process clock/)
})

function requestCurrent(f: any): void {
  const at = { low: f.lukan.base.location.y, high: f.lukan.base.location.x }
  commit(
    f.engine.prepareDraft((draft: any) => {
      assert.equal(f.pump.request(at, 3, draft), true)
    }),
  )
}
function cell(f: any): any {
  return api.readAuthorityOriginalNpcRunPumpCell(f.queue)
}

test('real same-location Queue event consumes its due cell and acknowledges cancellation before actual free', async t => {
  const f = await pumpFixture(t),
    initial = [f.lukan.base.location.x, f.lukan.base.location.y],
    resources = f.resources.snapshot(),
    rng = f.engine.snapshot().rng
  assert.deepEqual(cell(f), {
    generation: 0,
    activeCount: 0,
    queuedType2: 0,
    scheduled: 0,
    consumed: 0,
    cancelled: 0,
    cancelCalls: 0,
    freed: 0,
    budgetInterrupts: 0,
    cancellationGeneration: null,
  })
  requestCurrent(f)
  assert.deepEqual(cell(f), {
    generation: 1,
    activeCount: 1,
    queuedType2: 1,
    scheduled: 1,
    consumed: 0,
    cancelled: 0,
    cancelCalls: 0,
    freed: 0,
    budgetInterrupts: 0,
    cancellationGeneration: null,
  })
  assert.throws(() => f.drain(), /accept common animation clock/)
  commit(f.prepareClock(5))
  const beforeClock = f.engine.clockMs,
    drained = f.drain()
  assert.equal(drained.events, 1)
  assert.equal(drained.operations > 0 && drained.operations < 100, true)
  assert.deepEqual(cell(f), {
    generation: 1,
    activeCount: 0,
    queuedType2: 0,
    scheduled: 1,
    consumed: 1,
    cancelled: 0,
    cancelCalls: 1,
    freed: 1,
    budgetInterrupts: 0,
    cancellationGeneration: 1,
  })
  const state = api.inspectAuthorityOriginalNpcRunQueue(f.queue).state
  assert.equal(state.active, false)
  assert.equal(state.process, null)
  assert.equal(state.frames.length, 0)
  assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], initial)
  assert.equal(f.engine.clockMs, beforeClock)
  assert.equal(f.calendar.snapshot().clockGameMs, beforeClock)
  assert.deepEqual(f.resources.snapshot(), resources)
  assert.equal(f.engine.snapshot().rng, rng)
  // A real reused generation gets a fresh event and fresh cancellation acknowledgement.
  requestCurrent(f)
  assert.equal(cell(f).generation, 2)
  assert.equal(cell(f).queuedType2, 1)
  assert.equal(cell(f).cancellationGeneration, null)
  commit(f.prepareClock(5))
  f.drain()
  assert.equal(cell(f).freed, 2)
  assert.equal(cell(f).consumed, 2)
  assert.equal(cell(f).scheduled, 2)
})
test('actual external Queue interruption cancels the still-retained event without pretending it was consumed', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.engine.prepareDraft((draft: any) => api.interruptAuthorityOriginalNpcRunQueue(f.queue, 0, draft)))
  assert.equal(cell(f).queuedType2, 1)
  assert.equal(api.inspectAuthorityOriginalNpcRunQueue(f.queue).state.process.origin, 'external')
  commit(f.prepareClock(1))
  const scriptClock = f.engine.clockMs,
    calendarClock = f.calendar.snapshot().clockGameMs
  const drained = f.drain()
  assert.equal(drained.events, 0)
  assert.equal(drained.operations > 0, true)
  assert.deepEqual(cell(f), {
    generation: 1,
    activeCount: 0,
    queuedType2: 0,
    scheduled: 1,
    consumed: 0,
    cancelled: 1,
    cancelCalls: 1,
    freed: 1,
    budgetInterrupts: 0,
    cancellationGeneration: 1,
  })
  assert.equal(f.engine.clockMs, scriptClock)
  assert.equal(f.calendar.snapshot().clockGameMs, calendarClock)
  assert.equal(f.pump.readClock().clockNative, 0)
  const done = f.common()
  assert.deepEqual(
    [
      done.cells.length,
      done.main.length,
      done.pending.length,
      done.inFlight,
      done.scheduled,
      done.consumed,
      done.cancelled,
    ],
    [0, 0, 0, null, 1, 0, 1],
  )
})
test('real cancellation cell mutation rewinds on a late common fault before retry and ordered free', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.engine.prepareDraft((draft: any) => api.interruptAuthorityOriginalNpcRunQueue(f.queue, 0, draft)))
  commit(f.prepareClock(1))
  const before = cell(f),
    state = api.inspectAuthorityOriginalNpcRunQueue(f.queue).state,
    common = f.common(),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot()
  f.late()
  const tx = f.engine.prepareDraft((draft: any) => {
    const result = api.stepAuthorityOriginalNpcRunSharedExternal(f.queue, draft)
    assert.equal(result.operation, 'cancel-animation-events')
  })
  assert.throws(
    () => tx.commit(),
    (error: unknown) => error instanceof Error && error.message.includes('late actual animation clock common failure'),
  )
  assert.deepEqual(cell(f), before)
  assert.deepEqual(api.inspectAuthorityOriginalNpcRunQueue(f.queue).state, state)
  assert.deepEqual(f.common(), common)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.resources.snapshot(), resources)
  f.late(false)
  commit(
    f.engine.prepareDraft((draft: any) => {
      assert.equal(api.stepAuthorityOriginalNpcRunSharedExternal(f.queue, draft).operation, 'cancel-animation-events')
    }),
  )
  assert.equal(cell(f).cancelled, 1)
  assert.equal(cell(f).cancelCalls, 1)
  assert.equal(cell(f).activeCount, 1)
  assert.equal(cell(f).queuedType2, 0)
  f.drain()
  assert.equal(cell(f).freed, 1)
  assert.equal(cell(f).cancelCalls, 1)
  assert.equal(cell(f).activeCount, 0)
})

test('a real due-step staged Off refusal restores the dequeued candidate before outer discard and allows retry', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.prepareClock(5))
  const id = 'owned:npc-pump-due-off',
    source = f.engine.resolver.resolve.bind(f.engine.resolver),
    definition = api.defineScript({
      id,
      name: 'Owned actual due Queue Off refusal',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.toggleOff(ctx.attachee, true)
          return api.flow.runDefault()
        },
      },
    })
  f.engine.resolver.resolve = (key: string, ...args: any[]) => (key === id ? definition : source(key, ...args))
  f.engine.registerAttachment(id, { scriptId: id })
  const invocation = {
      attachmentId: id,
      scriptId: id,
      entryLine: 0,
      attacheeId: f.lukan.sourcePath,
      triggererId: '0',
      playerId: '0',
    },
    before = cell(f),
    state = api.inspectAuthorityOriginalNpcRunQueue(f.queue).state,
    common = f.common(),
    clock = f.pump.readClock(),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot()
  let entered = false
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        draft.invoke(invocation)
        assert.equal(draft.objectIsOff(f.lukan.sourcePath), true)
        entered = true
        f.step(draft)
      }),
    (error: any) =>
      error instanceof Error &&
      error.message.includes('draft NPC is Off') &&
      Reflect.get(error, 'code') !== 'ROLLBACK_FAILED',
  )
  assert.equal(entered, true)
  assert.equal(f.lukan.scriptOff, undefined)
  assert.deepEqual(cell(f), before)
  assert.deepEqual(api.inspectAuthorityOriginalNpcRunQueue(f.queue).state, state)
  assert.deepEqual(f.common(), common)
  assert.deepEqual(f.pump.readClock(), clock)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.resources.snapshot(), resources)
  const drained = f.drain()
  assert.equal(drained.events, 1)
  assert.equal(cell(f).freed, 1)
  assert.equal(cell(f).consumed, 1)
})

test('actual current shared Run interruption preserves the selected event and process until its next genuine boundary', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  commit(f.prepareClock(5))
  const before = f.common(),
    head = before.main[0]
  let dispatched: any
  assert.throws(
    () => f.engine.prepareDraft((draft: any) => api.stepAuthorityOriginalNpcRunQueue(f.queue, 40, 'current', draft)),
    /bound Queue requires actual shared selection/,
  )
  commit(
    f.engine.prepareDraft((draft: any) => {
      dispatched = f.step(draft)
    }),
  )
  assert.deepEqual(
    [dispatched.lane, dispatched.subject, dispatched.eventId, dispatched.dueNative, dispatched.continuation],
    ['run', f.lukan.sourcePath, head.eventId, head.dueNative, false],
  )
  assert.equal(dispatched.result.operation, '0042B940')
  const current = api.inspectAuthorityOriginalNpcRunQueue(f.queue).state,
    counts = cell(f),
    selected = f.common()
  assert.equal(current.process.origin, 'event')
  assert.equal(current.process.callbacks, 1)
  assert.equal(counts.consumed, 1)
  assert.equal(counts.queuedType2, 0)
  assert.equal(selected.inFlight.eventId, head.eventId)
  commit(f.engine.prepareDraft((draft: any) => api.interruptAuthorityOriginalNpcRunQueue(f.queue, 0, draft)))
  const flagged = api.inspectAuthorityOriginalNpcRunQueue(f.queue).state
  assert.equal(flagged.flags, (current.flags | 2) >>> 0)
  assert.deepEqual(flagged.process, current.process)
  assert.deepEqual(cell(f), counts)
  assert.deepEqual(f.common(), selected, 'termination does not cancel/pop/finish the genuine selected event')
  let continuation: any
  commit(
    f.engine.prepareDraft((draft: any) => {
      continuation = f.step(draft)
    }),
  )
  assert.deepEqual([continuation.eventId, continuation.continuation], [head.eventId, true])
  assert.equal(
    continuation.result.operation,
    null,
    'the retained control boundary handles flag2 without restarting its callback',
  )
  const drained = f.drain()
  assert.equal(drained.events, 0)
  assert.equal(drained.operations > 0, true)
  assert.deepEqual(cell(f), {
    generation: 1,
    activeCount: 0,
    queuedType2: 0,
    scheduled: 1,
    consumed: 1,
    cancelled: 0,
    cancelCalls: 1,
    freed: 1,
    budgetInterrupts: 0,
    cancellationGeneration: 1,
  })
  const done = f.common()
  assert.deepEqual(
    [done.phase, done.cells.length, done.main.length, done.pending.length, done.inFlight],
    ['idle', 0, 0, 0, null],
  )
  assert.deepEqual([done.scheduled, done.consumed, done.cancelled], [1, 1, 0])
})

test('captured Pump disposal preflight authenticates the genuine brand without providers, shadows or state writes', async t => {
  const f = await pumpFixture(t),
    before = JSON.stringify({ core: f.common(), scripts: f.engine.snapshot(), calendar: f.calendar.snapshot() })
  let calls = 0
  Object.defineProperty(f.pump, 'assertCanDispose', {
    configurable: true,
    value() {
      calls++
      throw Error('own preflight shadow must not run')
    },
  })
  try {
    api.assertAuthorityOriginalNpcAnimationPumpCanDispose(f.pump)
    assert.equal(calls, 0)
    assert.equal(
      JSON.stringify({ core: f.common(), scripts: f.engine.snapshot(), calendar: f.calendar.snapshot() }),
      before,
    )
    assert.throws(
      () => api.assertAuthorityOriginalNpcAnimationPumpCanDispose(Object.create(Object.getPrototypeOf(f.pump))),
      TypeError,
    )
    assert.throws(() => api.assertAuthorityOriginalNpcAnimationPumpCanDispose(new Proxy(f.pump, {})), TypeError)
    commit(f.prepareClock(5))
    api.assertAuthorityOriginalNpcAnimationPumpCanDispose(f.pump)
    assert.equal(f.pump.readClock().clockNative, 40)
    assert.equal(calls, 0)
  } finally {
    Reflect.deleteProperty(f.pump, 'assertCanDispose')
  }
})

test('actual common216 inventory query proves no PC row while preserving a different genuine Run allocation', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  const expected = { manager: f.manager, ownership: f.ownership, references: f.references, engine: f.engine },
    before = f.common(),
    scripts = f.engine.snapshot(),
    resources = f.resources.snapshot(),
    registry = f.manager.entities
  let old: any
  const tx = f.engine.prepareDraft((draft: any) => {
    old = draft
    for (let i = 0; i < 2; i++) {
      const result = api.assertInventoryNoGoal(f.world, expected, f.player, draft)
      assert.deepEqual(result, { nativeReturn: 0, capacity: 216, allocated: before.cells.length })
    }
  })
  assert.deepEqual(f.common(), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.equal(f.manager.entities === registry, true)
  commit(tx)
  assert.deepEqual(f.common(), before)
  assert.deepEqual(f.resources.snapshot(), resources)
  assert.equal(api.inspectAuthorityOriginalNpcRunQueue(f.queue).state.flags & 0x80, 0)
  assert.throws(() => api.assertInventoryNoGoal(f.world, expected, f.player, old), /active draft|draft|invocation/i)
  assert.throws(() => api.assertInventoryNoGoal(f.world, expected, f.player, {}), /active draft|draft|invocation/i)
})

test('actual common216 inventory query rejects its real matching Run payload without changing bit80 or any cell', async t => {
  const f = await pumpFixture(t)
  requestCurrent(f)
  const expected = { manager: f.manager, ownership: f.ownership, references: f.references, engine: f.engine },
    before = f.common(),
    scripts = f.engine.snapshot(),
    state = api.inspectAuthorityOriginalNpcRunQueue(f.queue).state
  assert.equal(
    before.cells.some((cell: any) => cell.subject === f.lukan.sourcePath && cell.lane === 'run'),
    true,
  )
  assert.throws(
    () => f.engine.prepareDraft((draft: any) => api.assertInventoryNoGoal(f.world, expected, f.lukan, draft)),
    /matching native goal|bit80|unavailable/i,
  )
  assert.deepEqual(f.common(), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(api.inspectAuthorityOriginalNpcRunQueue(f.queue).state, state)
})

test('actual common216 inventory query sees a same-draft planned allocation and poisons a caught refusal', async t => {
  const f = await pumpFixture(t),
    expected = { manager: f.manager, ownership: f.ownership, references: f.references, engine: f.engine },
    before = f.common(),
    scripts = f.engine.snapshot(),
    at = { low: f.lukan.base.location.y, high: f.lukan.base.location.x }
  let caught = false
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        assert.equal(f.pump.request(at, 3, draft), true)
        try {
          api.assertInventoryNoGoal(f.world, expected, f.lukan, draft)
        } catch (error) {
          caught = true
          assert.match(String((error as Error).message), /matching native goal|bit80|unavailable/i)
        }
      }),
    /matching native goal|bit80|unavailable|failed/i,
  )
  assert.equal(caught, true)
  assert.deepEqual(f.common(), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.equal(cell(f).activeCount, 0)
})

test('actual common216 inventory query refuses a foreign genuine World tuple and copied world without Source permission', async t => {
  const f = await pumpFixture(t),
    other = await pumpFixture(t),
    before = f.common(),
    otherBefore = other.common(),
    expected = { manager: f.manager, ownership: f.ownership, references: f.references, engine: f.engine }
  assert.throws(
    () => f.engine.prepareDraft((draft: any) => api.assertInventoryNoGoal(other.world, expected, f.player, draft)),
    /active draft|another|foreign|draft|invocation/i,
  )
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) =>
        api.assertInventoryNoGoal(f.world, { ...expected, ownership: other.ownership }, f.player, draft),
      ),
    /another Source world|foreign|failed/i,
  )
  assert.throws(() =>
    f.engine.prepareDraft((draft: any) =>
      api.assertInventoryNoGoal(Object.create(api.SourceWorld.prototype), expected, f.player, draft),
    ),
  )
  assert.deepEqual(f.common(), before)
  assert.deepEqual(other.common(), otherBefore)
})
