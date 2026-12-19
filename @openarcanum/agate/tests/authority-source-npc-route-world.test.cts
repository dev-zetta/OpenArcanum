// SPDX-License-Identifier: GPL-3.0-or-later
// Real AssetLoader filesystem reads plus genuine native-byte Source bindings.
// Independently encoded palette1 ART and native source MOB/PRO; no retail payload or Server/goal acceptance.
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
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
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
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression, LEVEL_EXPERIENCE} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground,readAuthoritySourceGroundRouteQueryCount} from './server/authority/AuthoritySourceGroundOrder'",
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
        "export {default as RouteWorld,assertAuthorityOriginalNpcRouteCanDispose,tryAuthorityOriginalNpcRouteAdjacentNativePath,assertAuthorityOriginalNpcRouteStationaryDraft,readAuthorityOriginalNpcRouteStaticQueries,readAuthorityOriginalNpcRouteRevisionDiagnostics} from './server/authority/AuthorityOriginalNpcRouteWorld'",
        "export {AuthorityServer,readAuthorityServerNpcRouteRevisionDiagnostics} from './server/authority/AuthorityServer'",
        "export {default as PortalActions} from './server/authority/OriginalPortalActions'",
        "export {default as GameMap} from './shared/map/GameMap'",
        "export {default as Sector} from './shared/map/Sector'",
        "export * from './server/authority/AuthorityEditorSpatialOrder'",
        "export * from './server/authority/AuthorityInitialSpatialOrder'",
        "export {default as StaticQueries,captureAuthorityStaticReferenceRouteScope,queryAuthorityStaticReferenceRouteScopeRows,assertAuthorityStaticReferenceRouteScope,disposeAuthorityStaticReferenceRouteScope} from './server/authority/AuthorityStaticReferenceQueries'",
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
  effects = false,
  portalAtNpc = false,
  separatedPc = false,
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
        ...(effects ? { routeDryTerrain: true, routeOriginalRandom: true, routeTriggerableTrap: true } : {}),
        ...(scene ? { routeObjects: true } : {}),
        ...(portalAtNpc ? { routePortalAtNpc: true } : {}),
        ...(separatedPc ? { routeSeparatedPc: true } : {}),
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
    capture.finish(f.map.id)
    return { content, inputs, motion, world }
  }
  return { ...f, loader, capture, reader, document, files, options, load, bind, box }
}

function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
async function routeFixture(
  t: import('node:test').TestContext,
  scene = false,
  effects = false,
  portalAtNpc = false,
  separatedPc = false,
) {
  const f = await fixture(t, false, true, true, scene, effects, portalAtNpc, separatedPc),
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
        throw Error('unreached Portal Use in route fixture')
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
    route = (f.box.route = new api.RouteWorld(options))
  let fault = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const read = route.prepareFinalizedWorld(draft),
      parts = read ? [read] : []
    if (fault)
      parts.push({
        preflightApply() {},
        apply() {
          throw Error('late genuine route common fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    return parts.length ? api.prepareAuthorityWorldCommit(parts) : undefined
  }
  return {
    ...f,
    route,
    routeOptions: options,
    portals,
    planner,
    fault(value = true) {
      fault = value
    },
  }
}
const native = (x: number, y: number) => ({ low: y, high: x })
test('real GameMap Sector acquisitions supply native loaded rows and five acquired route query masks', async t => {
  const f = await routeFixture(t),
    at = native(84163, 90219),
    tied = f.order.queryLoadedRows({ mapId: f.map.id, location: [84163, 90219] }, 0x1800c, 3)
  assert.equal(f.map instanceof api.GameMap, true)
  assert.equal(f.map.getSector(1315, 1409) instanceof api.Sector, true)
  assert.equal(f.order !== null, true)
  assert.equal(f.editor.profile, 'authority-editor-acquired-spatial-order-v1')
  assert.equal(tied.length, 2, 'the authored NPC and independently placed controlled PC share this tile')
  assert.equal(new Set(tied.map((r: any) => r.facts.type)).size, 2)
  assert.deepEqual(
    tied.map((r: any) => f.references.resolve(r.handle).entity.sourcePath),
    [f.lukan.sourcePath, f.player.sourcePath],
    'native equal-F20 insertion retains the earlier real source acquisition before the later PC placement',
  )
  const q = new api.StaticQueries({ references: f.references, order: f.order, currentMap: () => f.map.id })
  try {
    for (const mask of [3, 0x3801f, 8, 0x20000, 0x1800c]) {
      const token = q.queryLocation(at, mask),
        rows = q.handles(token)
      assert.equal(Object.isFrozen(rows), true)
      q.cleanupQuery(token)
    }
    const d = q.diagnostics()
    assert.deepEqual([d.activeQueries, d.sectorPins, d.queriesCreated, d.queriesCleaned], [0, 0, 5, 5])
  } finally {
    q.dispose()
  }
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.destinationBlocked(at, draft), true)
      assert.equal(f.route.firstRestriction(at, draft), null)
      assert.equal(f.route.firstSpecialRestriction(at, draft), null)
    }),
  )
  assert.equal(f.routeOptions.world.npcMotion === f.box.motion, true)
})
test('native route collision uses actual canonical life and independent numeric/blocker channels', async t => {
  const f = await routeFixture(t),
    gnome = f.references.handleFor(f.npc)
  assert.equal(!!gnome, true)
  commit(
    f.prepare((draft: any) => {
      const r = f.route.collision({ location: native(84164, 90220), rotation: 1, flags: 0 }, draft)
      assert.deepEqual([r.status, r.blockerClass, r.softPenalty], [0, 16, 0])
      assert.deepEqual(r.blocker, gnome)
      assert.deepEqual(f.route.collisionBlocked({ location: native(84164, 90220), rotation: 1, flags: 0 }, draft), {
        blocked: 1,
        softPenalty: 0,
      })
      assert.deepEqual(f.route.collisionBlocked({ location: native(84164, 90220), rotation: 1, flags: 4 }, draft), {
        blocked: 0,
        softPenalty: 0,
      })
    }),
  )
  assert.equal(f.box.motion.sourcePose().animation, null)
})
test('genuine route terrain uses same encoded SEC and TILENAME sound and slippery metadata independently from block mask', async t => {
  const f = await routeFixture(t)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.terrainBlocked(native(84162, 90218), 1, draft), 1, 'raw SEC mask is not bypassed')
      assert.equal(
        f.route.terrainSlippery(native(84162, 90218), draft),
        8,
        'metadata8 is independent from SEC blocking',
      )
      assert.equal(f.route.terrainSoundType(native(84162, 90218), draft), 3)
      assert.equal(f.route.terrainBlocked(native(84163, 90219), 0, draft), 0)
      assert.deepEqual(f.route.adjacent(native(84163, 90219), 2, draft), native(84164, 90218))
      const handle = f.references.handleFor(f.lukan),
        ground = f.order.read(handle).facts,
        facts = f.route.readSelectedRunFacts(draft)
      assert.deepEqual(facts.handle, handle)
      assert.equal(facts.baseFlags, ground.baseFlags)
      assert.deepEqual(
        [
          facts.type,
          f.route.selectedObjectFlags(draft),
          f.route.selectedSpellFlags(draft),
          facts.spellFlags,
          facts.critterFlags,
          facts.critterFlags2,
        ],
        [16, ground.baseFlags, 0, 0, 0, 0],
      )
    }),
  )
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.route.terrainBlocked(native(0, 0), 0, draft)
      }),
    /coverage|covered|sector/,
  )
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.terrainSoundType(native(84163, 90219), draft), 3)
    }),
  )
})
test('exact genuine source tuple and current pose drift refuse without cached approval', async t => {
  const f = await routeFixture(t),
    other = new api.NpcInputs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      catalog: f.source.value,
      groundSources: f.sources,
      actorIds: [f.lukan.sourcePath],
    })
  try {
    assert.throws(() => new api.RouteWorld({ ...f.routeOptions, inputs: other }), /another source world|owner/)
  } finally {
    other.dispose()
  }
  assert.throws(() => new api.RouteWorld({ ...f.routeOptions, terrain: { ...f.routeTerrain } }), /uncaptured/)
  const before = f.npc.base.location.x
  f.npc.base.location.x = before + 1
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          f.route.collision({ location: native(84164, 90220), rotation: 1, flags: 0 }, draft)
        }),
      /unjournaled|movement|pose/,
    )
  } finally {
    f.npc.base.location.x = before
  }
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.destinationBlocked(native(84164, 90219), draft), true)
    }),
  )
})
test('actual route common late failure rewinds and releases read quarantine for a genuine retry', async t => {
  const f = await routeFixture(t),
    prior = f.engine.snapshot(),
    word = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan)
  f.fault()
  const tx = f.prepare((draft: any) => {
    f.route.destinationBlocked(native(84164, 90219), draft)
  })
  assert.throws(() => tx.commit(), /late genuine route common fault/)
  assert.deepEqual(f.engine.snapshot(), prior)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
  f.fault(false)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.destinationBlocked(native(84164, 90219), draft), true)
    }),
  )
})
test('real enlisted PartyPlacement invalidates an earlier query before Motion and outer undo restores Sector occupancy', async t => {
  const f = await routeFixture(t),
    before = [f.npc.base.location.x, f.npc.base.location.y],
    placement = api.preparePartyPlacement([
      { entity: f.npc, destination: f.map, position: [84165, 90219], sourceOffset: [0, 0] },
    ]),
    tx = f.prepare((draft: any) => {
      draft.enlist({ ...placement, publish() {}, discard() {} })
      assert.equal(
        f.route.collisionBlocked({ location: native(84164, 90220), rotation: 1, flags: 0 }, draft).blocked,
        1,
      )
    })
  assert.throws(
    () => tx.commit(),
    (error: unknown) => {
      const diagnostic = error as { code?: string; message?: string }
      assert.notEqual(
        diagnostic.code,
        'ROLLBACK_FAILED',
        'a read-only Route apply refusal must not create an undo barrier',
      )
      assert.match(diagnostic.message ?? '', /unjournaled|pose|movement|source row changed/)
      return true
    },
  )
  assert.equal(f.engine.failure, null, 'the genuine engine remains usable after partial Route apply refusal')
  assert.deepEqual([f.npc.base.location.x, f.npc.base.location.y], before)
  assert.equal(f.map.getTile(before[0], before[1]).Npc[f.npc.id] === f.npc, true, 'actual sector membership rewinds')
  commit(
    f.prepare((draft: any) => {
      assert.equal(
        f.route.collisionBlocked({ location: native(84164, 90220), rotation: 1, flags: 0 }, draft).blocked,
        1,
      )
    }),
  )
})
test('genuine HP healing keeps route reads quarantined until Resource outer undo and permits a fresh retry', async t => {
  const f = await routeFixture(t),
    before = api.readAuthorityResourceActor(f.resources, f.npc),
    resources = f.resources.snapshot(),
    refs = f.references.allocationRevision(),
    word = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan)
  assert.equal(
    before.maxHitPoints - before.hitPoints,
    3,
    'the admitted byte-backed Gnome starts with actual HP damage3',
  )
  let observed = false
  f.fault()
  const tx = f.prepare((draft: any) => {
    f.resources.healHp(f.npc.sourcePath, 3, draft)
    // Resource enlists first. Reverse undo runs common, this observer, then Resource.
    draft.enlist({
      apply() {},
      preflightRollback() {},
      rollback() {
        const applied = api.readAuthorityResourceActor(f.resources, f.npc)
        assert.equal(
          applied.hitPoints,
          before.maxHitPoints,
          'genuine Resource healing is still applied between common and Resource undo',
        )
        assert.throws(
          () => f.route.dispose(),
          /finish route reads and outer rollback/,
          'common discard must retain route quarantine until outer undo completes',
        )
        observed = true
      },
      publish() {},
      discard() {},
    })
    assert.equal(f.route.destinationBlocked(native(84164, 90219), draft), true)
  })
  assert.throws(() => tx.commit(), /late genuine route common fault/)
  assert.equal(observed, true, 'the actual outer Resource rollback boundary was observed')
  assert.deepEqual(f.resources.snapshot(), resources)
  assert.equal(f.references.allocationRevision() === refs, true)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).hitPoints, before.hitPoints)
  f.fault(false)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.destinationBlocked(native(84164, 90219), draft), true)
    }),
  )
})
test('owned loaded Portal has authenticated native current AID and actual Door state in ordinary collision', async t => {
  const f = await routeFixture(t, true),
    portal = f.sourceEntities.find((actor: any) => actor.base.type === 'Portal'),
    handle = f.references.handleFor(portal)
  assert.equal(!!portal && !!handle, true)
  assert.equal(f.map.getTile(84166, 90219).Portal[portal.id] === portal, true)
  assert.deepEqual(
    f.order.queryLoadedRows({ mapId: f.map.id, location: [84166, 90219] }, 3, 3).map((row: any) => row.handle),
    [handle],
  )
  assert.deepEqual(api.EditorAdmission.prototype.readNpcRoutePortalState.call(f.admission, handle), {
    rawId: 0x30000400,
    open: false,
  })
  assert.equal(f.sceneSuppliers.length, 3)
  assert.deepEqual(
    f.sceneSuppliers
      .map((row: any) => [row.sourceEntry, row.frames, row.rotations])
      .sort((a: any, b: any) => a[0].localeCompare(b[0])),
    [
      ['art/portal/owneddoor.ART', 7, 1],
      ['art/scenery/ownedscenery.ART', 1, 1],
      ['art/scenery/ownedtrap.ART', 1, 1],
    ],
  )
  for (const row of f.sceneSuppliers) {
    const bytes = f.sceneArtFiles.get(row.path)
    assert.equal(!!bytes, true)
    assert.equal(hash(bytes), row.sha256)
  }
  commit(
    f.prepare((draft: any) => {
      const forced = f.route.collision({ location: native(84166, 90219), rotation: 1, flags: 1 }, draft)
      assert.deepEqual([forced.status, forced.blockerClass, forced.softPenalty], [0, 1, 0])
      assert.deepEqual(forced.blocker, handle)
      // The flags0 branch calls genuine same-draft Portal permission/Unlock3.
      // No attachment means the actual Scripts host supplies native run-default.
      assert.deepEqual(f.route.collisionBlocked({ location: native(84166, 90219), rotation: 1, flags: 0 }, draft), {
        blocked: 0,
        softPenalty: 0,
      })
    }),
  )
  assert.equal(portal.portalOpen, false, 'permission does not open or reframe the actual Portal')
})
test('missing current Portal word refuses explicitly and restores the genuine source reader after descriptor repair', async t => {
  const f = await routeFixture(t, true),
    portal = f.sourceEntities.find((actor: any) => actor.base.type === 'Portal'),
    handle = f.references.handleFor(portal),
    visual = portal.visual,
    descriptor = Object.getOwnPropertyDescriptor(visual, 'classes')
  assert.equal(!!descriptor && Object.hasOwn(descriptor, 'value'), true)
  Object.defineProperty(visual, 'classes', { ...descriptor, value: null })
  try {
    assert.throws(
      () => api.EditorAdmission.prototype.readNpcRoutePortalState.call(f.admission, handle),
      (error: unknown) => {
        const diagnostic = error as { code?: string; message?: string }
        assert.equal(error instanceof TypeError, false)
        assert.equal(diagnostic.code, 'UNSUPPORTED_EDITOR_SPELL_ADMISSION_WORLD')
        assert.match(diagnostic.message ?? '', /native current Portal AID required/)
        return true
      },
    )
  } finally {
    Object.defineProperty(visual, 'classes', descriptor!)
  }
  assert.deepEqual(api.EditorAdmission.prototype.readNpcRoutePortalState.call(f.admission, handle), {
    rawId: 0x30000400,
    open: false,
  })
  commit(
    f.prepare((draft: any) => {
      assert.equal(
        f.route.collisionBlocked({ location: native(84166, 90219), rotation: 1, flags: 1 }, draft).blocked,
        1,
      )
    }),
  )
})
test('real encoded Scenery initial native lanes do not grant fire-goal absence and actual Trap query remains acquired', async t => {
  const f = await routeFixture(t, true),
    scenery = f.sourceEntities.find((actor: any) => actor.base.type === 'Scenery'),
    trap = f.sourceEntities.find((actor: any) => actor.base.type === 'Trap'),
    sceneryHandle = f.references.handleFor(scenery),
    trapHandle = f.references.handleFor(trap),
    facts = api.EditorAdmission.prototype.readNpcRouteSceneryBootstrapFacts.call(f.admission, sceneryHandle)
  assert.equal(f.map.getTile(84167, 90220).Scenery[scenery.id] === scenery, true)
  assert.equal(f.map.getTile(84168, 90221).Trap[trap.id] === trap, true)
  assert.deepEqual([facts.initialFlags, facts.currentFlags], [0, 0])
  assert.deepEqual([facts.fore.length, facts.back.length, facts.underlay.length], [7, 7, 4])
  assert.equal(
    [...facts.fore, ...facts.back, ...facts.underlay].every((word: number) => word === 0xffffffff),
    true,
  )
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.route.firstSpecialRestriction(native(84167, 90220), draft)
      }),
    /Source Scenery goal writer closure is not yet enrolled/,
  )
  assert.equal(f.engine.failure, null)
  commit(
    f.prepare((draft: any) => {
      assert.deepEqual(f.route.firstRestriction(native(84168, 90221), draft), trapHandle)
      assert.equal(f.route.destinationBlocked(native(84167, 90220), draft), true)
      assert.equal(f.route.destinationBlocked(native(84168, 90221), draft), false)
    }),
  )
})
test('native slot400 predicate checks real SEC terrain before ordinary collision and accepts a genuine clear branch', async t => {
  const f = await routeFixture(t),
    at = native(84163, 90219),
    input = { location: at, direction: 0, pathFlags: 0, index: 0, count: 200, slotFlags: 0x400, slot400Flags: 0 },
    before = f.engine.snapshot()
  commit(
    f.prepare((draft: any) => {
      assert.deepEqual(f.route.adjacent(at, 0, draft), native(84162, 90218))
      assert.equal(f.route.terrainBlocked(native(84162, 90218), 0, draft), 1)
      // count200 skips near-end actor interception; terrain returns true without
      // manufacturing a blocker write or consulting a substitute grid.
      assert.deepEqual(f.route.runNextTileInterrupt(input, draft), { interrupted: 1 })
      assert.equal(f.route.terrainBlocked(native(84163, 90218), 0, draft), 0)
      assert.deepEqual(f.route.runNextTileInterrupt({ ...input, direction: 1 }, draft), { interrupted: 0 })
    }),
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.box.motion.sourcePose().animation, null)
})
test('native slot400 uses actual collision and preserves no-blocker result through late common undo and retry', async t => {
  const f = await routeFixture(t),
    at = native(84163, 90219),
    input = { location: at, direction: 3, pathFlags: 0, index: 0, count: 200, slotFlags: 0x400, slot400Flags: 0 },
    before = f.engine.snapshot(),
    refs = f.references.allocationRevision()
  const read = (draft: any) => {
    assert.deepEqual(f.route.adjacent(at, 3, draft), native(84164, 90219))
    assert.equal(f.route.terrainBlocked(native(84164, 90219), 0, draft), 0)
    assert.equal(f.route.collisionBlocked({ location: at, rotation: 3, flags: 0 }, draft).blocked, 1)
    // Native425760 returns only bool. The alive Gnome blocks via collision;
    // it must not get the distinct near-end427110 frame-blocker write.
    assert.deepEqual(f.route.runNextTileInterrupt(input, draft), { interrupted: 1 })
    assert.deepEqual(
      f.route.runNextTileInterrupt({ ...input, slot400Flags: 3 }, draft),
      { interrupted: 1 },
      'native Portal/window bits do not supply Critter bypass bit2',
    )
  }
  f.fault()
  assert.throws(() => f.prepare(read).commit(), /late genuine route common fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.references.allocationRevision() === refs, true)
  f.fault(false)
  commit(f.prepare(read))
  assert.deepEqual(f.engine.snapshot(), before)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.route.runNextTileInterrupt({ ...input, slot400Flags: null }, draft)
      }),
    /native unsigned DWORD/,
  )
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.route.runNextTileInterrupt({ ...input, slot400Flags: 4 }, draft)
      }),
    /collision flags0..3/,
  )
  commit(f.prepare(read))
})
test('genuine Source footstep reads current PC, terrain and native saved LCG before any presentation', async t => {
  const f = await routeFixture(t, false, true),
    at = native(84163, 90219),
    aid = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan)
  assert.equal(typeof aid, 'number')
  assert.equal(f.engine.randomProfile, 'original-lcg15-v1')
  commit(
    f.prepare((draft: any) => {
      draft.seedOriginalRandom(0)
      assert.equal(f.route.terrainSoundType(at, draft), 3)
      assert.equal(f.route.runFootstepLookup({ location: at, currentAid: aid }, draft), 2923)
    }),
  )
  assert.equal(f.engine.snapshot().rng, 1013904223, 'one exact native draw was installed')
})
test('genuine Source footstep late common failure rewinds native RNG and permits deterministic retry', async t => {
  const f = await routeFixture(t, false, true),
    at = native(84163, 90219),
    aid = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan),
    before = f.engine.snapshot()
  const read = (draft: any) => {
    draft.seedOriginalRandom(0)
    assert.equal(f.route.runFootstepLookup({ location: at, currentAid: aid }, draft), 2923)
  }
  f.fault()
  assert.throws(() => f.prepare(read).commit(), /late genuine route common fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  f.fault(false)
  commit(f.prepare(read))
  assert.equal(f.engine.snapshot().rng, 1013904223)
})
test('genuine dry center marks actual source-absent first Trap and nextTile interception remains zero', async t => {
  const f = await routeFixture(t, true, true),
    at = native(84168, 90221),
    before = f.engine.snapshot()
  commit(
    f.prepare((draft: any) => {
      assert.deepEqual(f.route.runCenterEffects(native(84163, 90219), draft), { trapped: false, slipped: false })
      assert.deepEqual(f.route.runCenterEffects(at, draft), { trapped: true, slipped: false })
      assert.deepEqual(
        f.route.runNextTileInterrupt(
          {
            location: native(84167, 90221),
            direction: 3,
            pathFlags: 0,
            index: 0,
            count: 200,
            slotFlags: 0,
            slot400Flags: null,
          },
          draft,
        ),
        { interrupted: 0 },
      )
    }),
  )
  assert.deepEqual(f.engine.snapshot(), before, 'absent native Use1 has no script or RNG mutation')
})
test('genuine icy center refuses unbound skill and fall authority and preserves the script candidate', async t => {
  const f = await routeFixture(t, true),
    before = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        try {
          f.route.runCenterEffects(native(84168, 90221), draft)
        } catch {}
      }),
    /slippery center requires actual NPC skill1 and435A90/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.terrainSlippery(native(84168, 90221), draft), 8)
    }),
  )
})

test('Route authenticates copied, expired and genuine foreign-engine drafts before using their guard', async t => {
  const f = await routeFixture(t),
    at = native(84163, 90219),
    before = f.engine.snapshot()
  let copiedGuardCalls = 0,
    expired: any,
    foreignHostReads = 0
  assert.throws(
    () =>
      f.route.adjacent(at, 2, {
        guard() {
          copiedGuardCalls++
          return { low: 0, high: 0 }
        },
      }),
    (error: any) => error.code === 'INVALID_INVOCATION',
  )
  assert.equal(copiedGuardCalls, 0, 'caller-owned guard never receives a Source operation')
  commit(
    f.prepare((draft: any) => {
      assert.throws(
        () => f.route.adjacent(at, 2, { ...draft }),
        (error: any) => error.code === 'INVALID_INVOCATION',
      )
      assert.equal(
        draft.gameClockMs(),
        before.clockMs,
        'a copied capability is rejected before poisoning the genuine guard',
      )
      assert.deepEqual(f.route.adjacent(at, 2, draft), native(84164, 90218))
    }),
  )
  const prior = f.prepare((draft: any) => {
    expired = draft
  })
  prior.rollback()
  assert.throws(
    () => f.route.adjacent(at, 2, expired),
    (error: any) => error.code === 'INVALID_INVOCATION',
  )
  // Genuine separate Engine, owned empty host: no Source lookup is supplied
  // and its still-active capability cannot authorize this Route owner.
  const foreign = new api.ScriptEngine({
    resolver: {
      contentIdentity: 'owned:foreign-route-draft',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject() {
        foreignHostReads++
        throw Error('foreign Source lookup must remain unreached')
      },
      isOff() {
        foreignHostReads++
        throw Error('foreign Off must remain unreached')
      },
      prepareObjectWrites(writes: any[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
    },
  })
  try {
    const other = foreign.prepareDraft((draft: any) => {
      assert.throws(
        () => f.route.adjacent(at, 2, draft),
        (error: any) => error.code === 'INVALID_INVOCATION',
      )
      assert.equal(draft.gameClockMs(), 0, 'rejected foreign capability never enters its guard')
    })
    commit(other)
    assert.equal(foreignHostReads, 0)
    assert.equal(foreign.failure, null)
  } finally {
    foreign.dispose()
  }
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.engine.failure, null)
  commit(
    f.prepare((draft: any) => {
      assert.deepEqual(f.route.adjacent(at, 2, draft), native(84164, 90218))
    }),
  )
})
test('caught Route canonical-source failure still poisons its real draft after exact repair', async t => {
  const f = await routeFixture(t),
    at = native(84163, 90219),
    original = f.manager.prototypes.get('17106'),
    replacement = f.manager.prototypes.get('17190'),
    before = f.engine.snapshot(),
    refs = f.references.allocationRevision(),
    ground = f.order.queryRevision(),
    resources = api.readAuthorityResourceRevision(f.resources),
    word = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan)
  assert.equal(Boolean(original) && Boolean(replacement) && original !== replacement, true)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.manager.prototypes.set('17106', replacement)
        try {
          assert.throws(() => f.route.adjacent(at, 2, draft), /canonical/)
        } finally {
          f.manager.prototypes.set('17106', original)
        }
        assert.equal(
          f.manager.prototypes.get('17106') === original,
          true,
          'the exact canonical source was repaired before handler return',
        )
      }),
    /canonical/,
  )
  assert.equal(f.manager.prototypes.get('17106') === original, true)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.engine.failure, null)
  assert.equal(f.references.allocationRevision() === refs, true)
  assert.equal(f.order.queryRevision(), ground)
  assert.equal(api.readAuthorityResourceRevision(f.resources), resources)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
  // The service exposes a runtime-writable engine field. Outside draft auth
  // must retain its constructor engine; the guarded live identity check must
  // poison that actual draft even when a caller repairs the pointer exactly.
  const actualEngine = f.scripts.engine,
    foreign = new api.ScriptEngine({
      resolver: {
        contentIdentity: 'owned:temporary-route-engine',
        resolve() {
          return undefined
        },
      },
      host: {
        getObject() {
          throw Error('temporary foreign Source lookup must remain unreached')
        },
        isOff() {
          throw Error('temporary foreign Off must remain unreached')
        },
        prepareObjectWrites(writes: any[]) {
          assert.equal(writes.length, 0)
          return { apply() {}, rollback() {} }
        },
      },
    })
  try {
    f.scripts.engine = foreign
    try {
      assert.throws(() => new api.RouteWorld(f.routeOptions), /Script world player binding was superseded/)
    } finally {
      f.scripts.engine = actualEngine
    }
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          f.scripts.engine = foreign
          try {
            assert.throws(() => f.route.adjacent(at, 2, draft), /Script world player binding was superseded/)
          } finally {
            f.scripts.engine = actualEngine
          }
          assert.equal(f.scripts.engine === actualEngine, true, 'the exact engine was repaired before handler return')
        }),
      /Script world player binding was superseded/,
    )
  } finally {
    f.scripts.engine = actualEngine
    foreign.dispose()
  }
  assert.equal(f.scripts.engine === actualEngine, true)
  assert.equal(f.engine.failure, null)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.references.allocationRevision() === refs, true)
  assert.equal(f.order.queryRevision(), ground)
  assert.equal(api.readAuthorityResourceRevision(f.resources), resources)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
  commit(
    f.prepare((draft: any) => {
      assert.deepEqual(f.route.adjacent(at, 2, draft), native(84164, 90218))
    }),
  )
})

test('an active Off NPC still reaches the genuine stationary candidate-Off guard', async t => {
  const f = await routeFixture(t),
    actor = f.npc,
    at = native(84163, 90219),
    references = f.references,
    scriptOff = Object.getOwnPropertyDescriptor(actor, 'scriptOff'),
    host = f.engine.host,
    isOff = Object.getOwnPropertyDescriptor(host, 'isOff')!,
    original = host.isOff
  assert.equal(references.allocationFor(actor).row.active, true)
  try {
    Object.defineProperty(actor, 'scriptOff', {
      ...(scriptOff ?? { configurable: true, enumerable: true, writable: true }),
      value: true,
    })
    assert.equal(
      references.allocationFor(actor).row.active,
      true,
      'Off does not turn an active NPC into an inactive future allocation',
    )
    Object.defineProperty(host, 'isOff', {
      ...isOff,
      value(id: string) {
        return id === actor.sourcePath ? false : Reflect.apply(original, host, [id])
      },
    })
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          f.route.adjacent(at, 2, draft)
        }),
      (error: any) =>
        error.code === 'UNSUPPORTED_OPERATION' && /Staged stationary pose or Off differs/.test(error.message),
      'the real Engine must compare this active Off NPC instead of skipping it',
    )
    assert.equal(f.engine.failure, null, 'a refused stationary observation does not poison the genuine engine')
    Object.defineProperty(host, 'isOff', isOff)
    commit(
      f.prepare((draft: any) => {
        assert.deepEqual(f.route.adjacent(at, 2, draft), native(84164, 90218))
      }),
    )
  } finally {
    Object.defineProperty(host, 'isOff', isOff)
    if (scriptOff) Object.defineProperty(actor, 'scriptOff', scriptOff)
    else Reflect.deleteProperty(actor, 'scriptOff')
  }
  commit(
    f.prepare((draft: any) => {
      assert.deepEqual(f.route.adjacent(at, 2, draft), native(84164, 90218))
    }),
  )
})

test('Route disposal metadata accepts completed retirement but preserves genuine pending and live-read fences', async t => {
  const f = await routeFixture(t),
    checkDispose = api.assertAuthorityOriginalNpcRouteCanDispose
  assert.equal(checkDispose(f.route), undefined)
  assert.throws(() => checkDispose({ ...f.route }), /finish route reads/)
  let traps = 0
  const proxy = new Proxy(f.route, {
    get() {
      traps++
      throw Error('unreached Route proxy getter')
    },
  })
  assert.throws(() => checkDispose(proxy), /finish route reads/)
  assert.equal(traps, 0)
  const pending = f.prepare((draft: any) => {
    f.route.adjacent(native(84163, 90219), 2, draft)
  })
  assert.throws(() => checkDispose(f.route), /finish route reads/)
  assert.throws(() => f.route.dispose(), /finish route reads/)
  commit(pending)
  assert.equal(checkDispose(f.route), undefined)
  f.route.dispose()
  assert.equal(checkDispose(f.route), undefined)
  assert.equal(checkDispose(f.route), undefined)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.route.adjacent(native(84163, 90219), 2, draft)
      }),
    /route owner expired/,
  )
})

test('selected scalar Run facts retain relevant flag DATA and before-after Off callback fences', async t => {
  const f = await routeFixture(t),
    before = f.engine.snapshot(),
    flags = f.lukan.critter.flags,
    set = Object.getOwnPropertyDescriptor(flags, '_set')!,
    values = set.value as Set<string>,
    host = f.engine.host,
    isOff = Object.getOwnPropertyDescriptor(host, 'isOff')!,
    original = host.isOff,
    off = Object.getOwnPropertyDescriptor(f.lukan, 'scriptOff')
  let getters = 0
  try {
    Object.defineProperty(flags, '_set', {
      get() {
        getters++
        return values
      },
      configurable: true,
    })
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          f.route.readSelectedRunFacts(draft)
        }),
      /DATA|descriptor|flags|source/i,
    )
  } finally {
    Object.defineProperty(flags, '_set', set)
  }
  assert.equal(getters, 0, 'relevant source storage accessors are rejected before invocation')
  for (const trigger of [1, 2])
    for (const change of ['flags', 'Off']) {
      let changed = false,
        calls = 0
      Object.defineProperty(host, 'isOff', {
        ...isOff,
        value(id: string) {
          const result = Reflect.apply(original, host, [id])
          if (id === f.lukan.sourcePath && ++calls === trigger) {
            changed = true
            if (change === 'flags') Set.prototype.add.call(values, 'Concealed')
            else
              Object.defineProperty(f.lukan, 'scriptOff', {
                ...(off ?? { configurable: true, enumerable: true, writable: true }),
                value: true,
              })
          }
          return result
        },
      })
      try {
        assert.throws(
          () =>
            f.prepare((draft: any) => {
              f.route.readSelectedRunFacts(draft)
            }),
          /DATA|descriptor|flags|source|Off/i,
        )
        assert.equal(changed, true)
      } finally {
        Object.defineProperty(host, 'isOff', isOff)
        Set.prototype.delete.call(values, 'Concealed')
        if (off) Object.defineProperty(f.lukan, 'scriptOff', off)
        else Reflect.deleteProperty(f.lukan, 'scriptOff')
      }
      assert.deepEqual(f.engine.snapshot(), before)
      assert.equal(f.engine.failure, null)
    }
  commit(
    f.prepare((draft: any) => {
      const facts = f.route.readSelectedRunFacts(draft)
      assert.equal(facts.type, 16)
      assert.equal(facts.baseFlags & 3, 0)
    }),
  )
})

test('selected scalar Run facts do not claim Armor fire proof while spatial reads still reject it fresh', async t => {
  const f = await routeFixture(t),
    armor = [...f.manager.entities.values()].find((actor: any) => actor.base.type === 'Armor') as any,
    fire = armor.armor.resistanceAdjustment,
    descriptor = Object.getOwnPropertyDescriptor(fire, 'fire'),
    before = f.engine.snapshot()
  let getters = 0,
    scalarRead = false
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        Object.defineProperty(fire, 'fire', {
          get() {
            getters++
            throw Error('unreached equipment fire getter')
          },
          configurable: true,
        })
        try {
          assert.equal(f.route.readSelectedRunFacts(draft).type, 16)
          scalarRead = true
          assert.throws(() => f.route.adjacent(native(84163, 90219), 2, draft), /DATA|descriptor|captured|source/i)
        } finally {
          if (descriptor) Object.defineProperty(fire, 'fire', descriptor)
          else Reflect.deleteProperty(fire, 'fire')
        }
      }),
    /DATA|descriptor|captured|source/i,
  )
  assert.equal(scalarRead, true)
  assert.equal(getters, 0, 'neither scalar purpose nor source rejection invokes the Armor getter')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.engine.failure, null)
  commit(
    f.prepare((draft: any) => {
      assert.deepEqual(f.route.adjacent(native(84163, 90219), 2, draft), native(84164, 90218))
    }),
  )
})

test('selected scalar facts leave unrelated reached-row drift for the unchanged finalizer to reject atomically', async t => {
  const f = await routeFixture(t),
    before = f.engine.snapshot(),
    x = f.npc.base.location.x,
    at = native(84164, 90220),
    host = f.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld')!,
    original = host.prepareFinalizedWorld
  let scalarRead = false,
    finalizerRejected = false
  try {
    Object.defineProperty(host, 'prepareFinalizedWorld', {
      ...descriptor,
      value(draft: any) {
        try {
          return Reflect.apply(original, host, [draft])
        } catch (error) {
          finalizerRejected = true
          throw error
        } finally {
          f.npc.base.location.x = x
        }
      },
    })
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          assert.equal(f.route.collisionBlocked({ location: at, rotation: 1, flags: 0 }, draft).blocked, 1)
          f.npc.base.location.x = x + 1
          assert.equal(f.route.readSelectedRunFacts(draft).type, 16)
          scalarRead = true
        }),
      /pose|movement|LOCATION|linked|row/i,
    )
  } finally {
    f.npc.base.location.x = x
    Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
  }
  assert.equal(
    finalizerRejected,
    true,
    'the actual full finalizer rejects the unrelated drift before test repair/Engine cleanup',
  )
  assert.equal(scalarRead, true, 'the scalar purpose does not claim an unrelated critter pose verdict')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.engine.failure, null)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.collisionBlocked({ location: at, rotation: 1, flags: 0 }, draft).blocked, 1)
    }),
  )
})

/** Scout only actual native Route queries; return detached geometry after
 * the genuine finalizer publishes all reached read guards. */
function clearAdjacentFixtureRoute(f: any): { target: readonly [number, number]; direction: number } {
  const at = native(f.lukan.base.location.x, f.lukan.base.location.y),
    rows: {
      direction: number
      target: readonly [number, number]
      terrain: number
      destination?: boolean
      blocked?: number
      softPenalty?: number
      restriction?: number
    }[] = []
  let selected: { target: readonly [number, number]; direction: number } | undefined
  commit(
    f.prepare((draft: any) => {
      for (let direction = 0; direction < 8; direction++) {
        const target = f.route.adjacent(at, direction, draft),
          pair = [target.low, target.high] as const,
          row: (typeof rows)[number] = { direction, target: pair, terrain: f.route.terrainBlocked(target, 0, draft) }
        rows.push(row)
        if (row.terrain !== 0) continue
        row.destination = f.route.destinationBlocked(target, draft)
        if (row.destination) continue
        const collision = f.route.collisionBlocked({ location: at, rotation: direction, flags: 0 }, draft)
        row.blocked = collision.blocked
        row.softPenalty = collision.softPenalty
        if (collision.blocked || collision.softPenalty) continue
        const restriction = f.route.firstRestriction(target, draft)
        row.restriction = restriction ? f.route.objectRestricts(restriction, draft) : 0
        if (row.restriction !== 0) continue
        selected = { target: pair, direction }
        break
      }
      assert.equal(selected !== undefined, true, 'no genuinely clear adjacent fixture route: ' + JSON.stringify(rows))
    }),
  )
  assert.equal(selected !== undefined, true)
  return selected!
}

test('bounded adjacent prefix uses genuine Route rows and preserves terminal native gates without a weighted owner', async t => {
  const f = await routeFixture(t, false, false, false, true),
    probe = api.tryAuthorityOriginalNpcRouteAdjacentNativePath,
    mover = f.references.handleFor(f.lukan),
    clear = clearAdjacentFixtureRoute(f),
    request = { actor: mover, from: [90219, 84163], target: clear.target, flags: 0, maximumSteps: 200 },
    before = f.engine.snapshot()
  assert.deepEqual(
    [f.player.base.location.x, f.player.base.location.y],
    [84163, 90222],
    'controlled PC was instantiated separately before Source admission',
  )
  commit(
    f.prepare((draft: any) => {
      const path = probe(f.route, request, draft)
      assert.deepEqual(path, { count: 1, partialCount: 0, writtenDirections: [clear.direction] })
      assert.equal(Object.isFrozen(path) && Object.isFrozen(path.writtenDirections), true)
      assert.deepEqual(probe(f.route, { ...request, target: request.from }, draft), {
        count: 0,
        partialCount: 0,
        writtenDirections: [],
      })
      assert.equal(
        probe(f.route, { ...request, flags: 1 }, draft),
        null,
        'native adjacent flag1 count0 still requires weighted continuation',
      )
      assert.equal(probe(f.route, { ...request, flags: 0x200 }, draft), null, 'native darkness bypasses greedy')
      assert.equal(
        probe(f.route, { ...request, target: [90218, 84165] }, draft),
        null,
        'a nonadjacent request stays with complete atomic planning',
      )
    }),
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.engine.failure, null)
})

test('adjacent Portal probe defers before genuine permission and never invokes the Unlock-capable Script surface', async t => {
  const f = await routeFixture(t, true, false, true),
    probe = api.tryAuthorityOriginalNpcRouteAdjacentNativePath,
    portal = f.sourceEntities.find((actor: any) => actor.base.type === 'Portal'),
    host = f.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'getObject')!,
    original = host.getObject,
    mover = f.references.handleFor(f.lukan),
    before = f.engine.snapshot()
  let portalReads = 0
  assert.deepEqual(
    [portal.base.location.x, portal.base.location.y],
    [84163, 90219],
    'actual native Portal MOB was encoded at the selected source LOCATION',
  )
  try {
    Object.defineProperty(host, 'getObject', {
      ...descriptor,
      value(id: string) {
        if (id === portal.sourcePath) portalReads++
        return Reflect.apply(original, host, [id])
      },
    })
    commit(
      f.prepare((draft: any) => {
        assert.equal(
          probe(
            f.route,
            { actor: mover, from: [90219, 84163], target: [90218, 84163], flags: 0, maximumSteps: 200 },
            draft,
          ),
          null,
        )
        assert.equal(portalReads, 0, 'no Portal Script pose/permission query runs in the discarded greedy probe')
      }),
    )
    const afterProbe = portalReads
    commit(
      f.prepare((draft: any) => {
        assert.deepEqual(f.route.collisionBlocked({ location: native(84163, 90219), rotation: 1, flags: 0 }, draft), {
          blocked: 0,
          softPenalty: 0,
        })
      }),
    )
    assert.equal(
      portalReads > afterProbe,
      true,
      'the same genuine ordinary Portal route actually reaches its Script permission surface',
    )
  } finally {
    Object.defineProperty(host, 'getObject', descriptor)
  }
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(portal.portalOpen, false)
})

test('adjacent prefix retains real read quarantine through physical late undo and refuses caller request accessors', async t => {
  const f = await routeFixture(t, false, false, false, true),
    probe = api.tryAuthorityOriginalNpcRouteAdjacentNativePath,
    mover = f.references.handleFor(f.lukan),
    clear = clearAdjacentFixtureRoute(f),
    request = { actor: mover, from: [90219, 84163], target: clear.target, flags: 0, maximumSteps: 200 },
    before = f.engine.snapshot(),
    placement = api.preparePartyPlacement([
      { entity: f.lukan, destination: f.map, position: [84165, 90219], sourceOffset: [0, 0] },
    ])
  const tx = f.prepare((draft: any) => {
    draft.enlist({ ...placement, publish() {}, discard() {} })
    assert.equal(probe(f.route, request, draft).count, 1)
  })
  assert.throws(() => tx.commit(), /unjournaled|pose|movement|source row changed/)
  assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], [84163, 90219])
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.engine.failure, null)
  let reads = 0
  const source = { ...request }
  Object.defineProperty(source, 'target', {
    get() {
      reads++
      throw Error('unreached caller target getter')
    },
    configurable: true,
  })
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        probe(f.route, source, draft)
      }),
    /own DATA accessor refused/,
  )
  assert.equal(reads, 0)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        probe(f.route, { ...request, actor: { low: (mover.low ^ 1) >>> 0, high: mover.high } }, draft)
      }),
    /actual mover/,
  )
  commit(
    f.prepare((draft: any) => {
      assert.equal(probe(f.route, request, draft).count, 1)
    }),
  )
})

// This observes genuine Source admission and Script candidates only. The owned
// diagnostics below do not enroll a Source agenda or grant physical travel.
test('captured stationary Route admission creates no Route Work and preserves the genuine world', async t => {
  const f = await routeFixture(t),
    read = api.assertAuthorityOriginalNpcRouteStationaryDraft,
    world = f.box.world,
    physical = () =>
      [f.player, f.lukan, f.npc, f.sogg].map(actor => ({
        id: actor.sourcePath,
        map: actor.map.id,
        location: [actor.base.location.x, actor.base.location.y],
        offset: [actor.base.offset.x, actor.base.offset.y],
        off: actor.scriptOff,
      })),
    control = () => ({
      motion: world.npcMotionCheckpointSnapshot(),
      run: world.npcRunCheckpointSnapshot(),
      cohort: world.npcMovementCheckpointSnapshot(),
      turn: world.actorAnimationSnapshot(),
    }),
    before = f.engine.snapshot(),
    poses = physical(),
    controls = control(),
    resources = f.resources.snapshot(),
    reference = f.references.allocationRevision(),
    ground = f.order.queryRevision(),
    word = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan),
    host = f.engine.host,
    objectDescriptor = Object.getOwnPropertyDescriptor(host, 'getObject')!,
    getObject = host.getObject,
    seen = new Map<string, number>()
  assert.deepEqual(
    [controls.run, controls.cohort, controls.turn],
    [null, null, null],
    'this genuine Motion-only fixture has no Queue, common Core or planning budget to initialize',
  )
  let callerGuards = 0,
    expired: any,
    foreignReads = 0
  assert.throws(
    () =>
      read(f.route, {
        guard() {
          callerGuards++
        },
      }),
    (error: any) => error.code === 'INVALID_INVOCATION',
  )
  assert.equal(callerGuards, 0, 'the retained actual Engine authenticates before any caller guard')
  const foreign = new api.ScriptEngine({
    resolver: {
      contentIdentity: 'owned:foreign-stationary-route',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject() {
        foreignReads++
        throw Error('foreign stationary lookup must remain unreached')
      },
      isOff() {
        foreignReads++
        throw Error('foreign stationary Off must remain unreached')
      },
      prepareObjectWrites(writes: any[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
    },
  })
  try {
    Object.defineProperty(host, 'getObject', {
      ...objectDescriptor,
      value(id: string, draft: any) {
        seen.set(id, (seen.get(id) ?? 0) + 1)
        return Reflect.apply(getObject, host, [id, draft])
      },
    })
    commit(
      f.prepare((draft: any) => {
        assert.throws(
          () =>
            read(f.route, {
              ...draft,
              guard() {
                callerGuards++
              },
            }),
          (error: any) => error.code === 'INVALID_INVOCATION',
        )
        assert.equal(callerGuards, 0)
        assert.equal(draft.gameClockMs(), before.clockMs)
        read(f.route, draft)
        assert.equal(
          f.route.prepareFinalizedWorld(draft),
          undefined,
          'the assertion does not create a Route ReadSet or common receipt',
        )
      }),
    )
    for (const id of [f.player.id, f.player.sourcePath, f.lukan.sourcePath, f.npc.sourcePath, f.sogg.sourcePath])
      assert.equal(
        (seen.get(id) ?? 0) >= 2,
        true,
        'the real stationary batch must observe both PC aliases and every other same-map NPC: ' + id,
      )
    const previous = f.prepare((draft: any) => {
      expired = draft
    })
    previous.rollback()
    assert.throws(
      () => read(f.route, expired),
      (error: any) => error.code === 'INVALID_INVOCATION',
    )
    commit(
      foreign.prepareDraft((draft: any) => {
        assert.throws(
          () => read(f.route, draft),
          (error: any) => error.code === 'INVALID_INVOCATION',
        )
        assert.equal(draft.gameClockMs(), 0, 'foreign refusal never enters that Engine guard')
      }),
    )
    assert.equal(foreignReads, 0)
    assert.equal(foreign.failure, null)
  } finally {
    Object.defineProperty(host, 'getObject', objectDescriptor)
    foreign.dispose()
  }
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(physical(), poses)
  assert.deepEqual(control(), controls)
  assert.deepEqual(f.resources.snapshot(), resources)
  assert.equal(f.references.allocationRevision() === reference, true)
  assert.equal(f.order.queryRevision(), ground)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
  assert.equal(api.assertAuthorityOriginalNpcRouteCanDispose(f.route), undefined)
  assert.equal(f.engine.failure, null)
  commit(
    f.prepare((draft: any) => {
      read(f.route, draft)
      assert.equal(f.route.prepareFinalizedWorld(draft), undefined)
    }),
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(control(), controls)
})

test('captured stationary Route rejects real same-draft SDK Off and travel before physical preparation and retries honestly', async t => {
  const f = await routeFixture(t),
    read = api.assertAuthorityOriginalNpcRouteStationaryDraft,
    engine = f.engine,
    host = engine.host,
    resolver = engine.resolver,
    resolveDescriptor = Object.getOwnPropertyDescriptor(resolver, 'resolve'),
    resolve = resolver.resolve,
    travelDescriptor = Object.getOwnPropertyDescriptor(host, 'prepareTeleports'),
    offId = 'owned:route-stationary-off',
    travelId = 'owned:route-stationary-travel',
    offScript = api.defineScript({
      id: offId,
      name: 'Owned actual stationary candidate Off diagnostic',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.toggleOff(ctx.attachee, true)
          return api.flow.runDefault()
        },
      },
    }),
    travelScript = api.defineScript({
      id: travelId,
      name: 'Owned actual stationary pending travel diagnostic',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.teleport(ctx.attachee, ctx.attachee.mapId, ctx.attachee.location)
          return api.flow.runDefault()
        },
      },
    }),
    physical = () =>
      [f.player, f.lukan, f.npc, f.sogg].map(actor => ({
        id: actor.sourcePath,
        map: actor.map.id,
        location: [actor.base.location.x, actor.base.location.y],
        offset: [actor.base.offset.x, actor.base.offset.y],
        off: actor.scriptOff,
      })),
    stationaryError = (error: any) =>
      error?.code === 'UNSUPPORTED_OPERATION' &&
      /Stationary native service requires a current pose without pending travel|Staged stationary pose or Off differs from loaded world/.test(
        error.message,
      )
  let travelPreparations = 0
  // A real SDK request is staged, but this deliberately refusing host can never
  // approve or apply travel; the new assertion must reject before finalization.
  Object.defineProperty(host, 'prepareTeleports', {
    configurable: true,
    writable: true,
    value() {
      travelPreparations++
      throw Error('stationary refusal must precede physical travel preparation')
    },
  })
  Object.defineProperty(resolver, 'resolve', {
    ...(resolveDescriptor ?? { configurable: true, writable: true, enumerable: true }),
    value(id: string, ...args: any[]) {
      return id === offId ? offScript : id === travelId ? travelScript : Reflect.apply(resolve, resolver, [id, ...args])
    },
  })
  try {
    engine.registerAttachment(offId, { scriptId: offId })
    engine.registerAttachment(travelId, { scriptId: travelId })
    const before = engine.snapshot(),
      poses = physical(),
      motion = f.box.world.npcMotionCheckpointSnapshot(),
      resources = f.resources.snapshot(),
      reference = f.references.allocationRevision(),
      ground = f.order.queryRevision(),
      word = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan),
      cases = [
        { scriptId: offId, actor: f.npc.sourcePath, kind: 'off' },
        { scriptId: travelId, actor: f.player.id, kind: 'travel' },
        { scriptId: travelId, actor: f.player.sourcePath, kind: 'travel' },
      ]
    assert.notEqual(
      f.npc.sourcePath,
      f.routeOptions.actor.sourcePath,
      'Off diagnostic targets an unrelated actual same-map NPC',
    )
    assert.notEqual(f.player.id, f.player.sourcePath, 'both real PC identities are independently covered')
    for (const row of cases) {
      let staged = false,
        caught: unknown
      assert.throws(
        () =>
          f.prepare((draft: any) => {
            draft.setSharedFlag('owned', 7, 1)
            draft.invoke({
              attachmentId: row.scriptId,
              scriptId: row.scriptId,
              entryLine: 0,
              attacheeId: row.actor,
              triggererId: f.player.id,
              playerId: f.player.id,
            })
            if (row.kind === 'off')
              assert.equal(draft.objectIsOff(row.actor), true, 'actual SDK Off changed this candidate')
            else
              assert.equal(
                engine.hasPendingTravel(draft, row.actor),
                true,
                'same-pose SDK travel still creates a pending real request',
              )
            staged = true
            try {
              read(f.route, draft)
            } catch (error) {
              caught = error
            }
            assert.equal(
              stationaryError(caught),
              true,
              'the refusal must come from the genuine candidate/loaded-world stationary check',
            )
            // Returning after catching must not commit the earlier shared or Off
            // write: the genuine guard has poisoned this exact Script candidate.
          }),
        stationaryError,
      )
      assert.equal(staged, true)
      assert.equal(stationaryError(caught), true)
      assert.equal(travelPreparations, 0)
      assert.deepEqual(engine.snapshot(), before)
      assert.deepEqual(physical(), poses)
      assert.deepEqual(f.box.world.npcMotionCheckpointSnapshot(), motion)
      assert.deepEqual(f.resources.snapshot(), resources)
      assert.equal(f.references.allocationRevision() === reference, true)
      assert.equal(f.order.queryRevision(), ground)
      assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
      assert.equal(engine.failure, null)
      commit(
        f.prepare((draft: any) => {
          read(f.route, draft)
          assert.equal(f.route.prepareFinalizedWorld(draft), undefined)
        }),
      )
      assert.deepEqual(engine.snapshot(), before)
      assert.deepEqual(physical(), poses)
      assert.equal(api.assertAuthorityOriginalNpcRouteCanDispose(f.route), undefined)
    }
    // Registered diagnostic attachments still require their resolver definitions
    // during the final real Engine snapshot validation.
    commit(
      f.prepare((draft: any) => {
        read(f.route, draft)
        assert.equal(f.route.prepareFinalizedWorld(draft), undefined)
      }),
    )
  } finally {
    if (resolveDescriptor) Object.defineProperty(resolver, 'resolve', resolveDescriptor)
    else Reflect.deleteProperty(resolver, 'resolve')
    if (travelDescriptor) Object.defineProperty(host, 'prepareTeleports', travelDescriptor)
    else Reflect.deleteProperty(host, 'prepareTeleports')
  }
  assert.equal(travelPreparations, 0)
})

test('actual Route lends its preconstructed Static owner before semantic providers and preserves it after scope release', async t => {
  const f = await routeFixture(t),
    borrow = api.readAuthorityOriginalNpcRouteStaticQueries,
    at = native(84163, 90219),
    before = f.engine.snapshot(),
    reference = f.references.allocationRevision(),
    ground = f.order.queryRevision(),
    size = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
    ownSize = Object.getOwnPropertyDescriptor(f.maps, 'size'),
    fields = ['id', 'width', 'height'] as const,
    descriptors = fields.map(key => [key, Object.getOwnPropertyDescriptor(f.map, key)!] as const),
    calls = { maps: 0, id: 0, width: 0, height: 0 },
    reset = () => {
      calls.maps = 0
      calls.id = 0
      calls.width = 0
      calls.height = 0
    },
    restore = () => {
      if (ownSize) Object.defineProperty(f.maps, 'size', ownSize)
      else Reflect.deleteProperty(f.maps, 'size')
      for (const [key, descriptor] of descriptors) Object.defineProperty(f.map, key, descriptor)
    }
  let expired: any,
    callerGuards = 0,
    borrowed: any
  const prior = f.prepare((draft: any) => {
    expired = draft
  })
  prior.rollback()
  for (const [, descriptor] of descriptors)
    assert.equal(Boolean(descriptor) && Object.hasOwn(descriptor, 'value') && descriptor.configurable, true)
  try {
    Object.defineProperty(f.maps, 'size', {
      configurable: true,
      get() {
        calls.maps++
        return Reflect.apply(size, f.maps, [])
      },
    })
    for (const [key, descriptor] of descriptors)
      Object.defineProperty(f.map, key, {
        configurable: true,
        enumerable: descriptor.enumerable,
        get() {
          calls[key]++
          return descriptor.value
        },
      })
    // This is a genuine construction control over the exact retained Ground:
    // its unchanged #live must reach these actual map/geometry providers.
    const control = new api.StaticQueries({ references: f.references, order: f.order, currentMap: () => f.map.id })
    try {
      for (const count of Object.values(calls))
        assert.equal(count > 0, true, 'the eager legacy constructor genuinely reaches the instrumented world')
    } finally {
      control.dispose()
    }
    reset()
    assert.throws(
      () =>
        borrow(f.route, {
          guard() {
            callerGuards++
          },
        }),
      (error: any) => error.code === 'INVALID_INVOCATION',
    )
    assert.throws(
      () => borrow(f.route, expired),
      (error: any) => error.code === 'INVALID_INVOCATION',
    )
    assert.equal(callerGuards, 0)
    assert.deepEqual(calls, { maps: 0, id: 0, width: 0, height: 0 })
    commit(
      f.prepare((draft: any) => {
        assert.throws(
          () =>
            borrow(f.route, {
              ...draft,
              guard() {
                callerGuards++
              },
            }),
          (error: any) => error.code === 'INVALID_INVOCATION',
        )
        borrowed = borrow(f.route, draft)
        assert.equal(callerGuards, 0)
        assert.deepEqual(
          calls,
          { maps: 0, id: 0, width: 0, height: 0 },
          'borrowing may not construct a new Static owner or invoke bindings, geometry or its current-map selector',
        )
        // Restore the original own DATA descriptors before genuine Raw capture;
        // these temporary observation getters are never admission suppliers.
        restore()
        const scope = api.captureAuthorityStaticReferenceRouteScope(borrowed)
        try {
          api.assertAuthorityStaticReferenceRouteScope(borrowed, scope)
          api.assertAuthorityOriginalNpcRouteStationaryDraft(f.route, draft)
          api.assertAuthorityStaticReferenceRouteScope(borrowed, scope)
          const rows = api.queryAuthorityStaticReferenceRouteScopeRows(borrowed, scope, at, 0x18000)
          assert.deepEqual(
            rows.map((row: any) => f.references.resolve(row.handle).entity.sourcePath),
            [f.lukan.sourcePath, f.player.sourcePath],
          )
          for (const row of rows) {
            const actual = f.references.resolve(row.handle)
            assert.equal(Boolean(actual) && actual.entity.map === f.map, true)
          }
        } finally {
          api.disposeAuthorityStaticReferenceRouteScope(borrowed, scope)
        }
        assert.equal(borrowed.diagnostics().disposed, false)
        assert.equal(borrowed.diagnostics().activeQueries, 0)
        assert.equal(borrowed.diagnostics().sectorPins, 0)
        assert.equal(api.readAuthoritySourceGroundRouteQueryCount(f.order), 0)
        assert.equal(
          borrow(f.route, draft) === borrowed,
          true,
          'the defining Route keeps the same preconstructed owner',
        )
        const next = api.captureAuthorityStaticReferenceRouteScope(borrowed)
        try {
          assert.equal(api.queryAuthorityStaticReferenceRouteScopeRows(borrowed, next, at, 0x18000).length, 2)
        } finally {
          api.disposeAuthorityStaticReferenceRouteScope(borrowed, next)
        }
        assert.equal(
          f.route.prepareFinalizedWorld(draft),
          undefined,
          'borrowing and temporary Static scopes create no Route Work',
        )
      }),
    )
  } finally {
    restore()
  }
  assert.equal(Boolean(borrowed) && borrowed.diagnostics().disposed === false, true)
  assert.equal(borrowed.diagnostics().activeQueries, 0)
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(f.order), 0)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.references.allocationRevision() === reference, true)
  assert.equal(f.order.queryRevision(), ground)
  // The original Route still uses its own Static service after the borrower
  // released only its tokens; the borrower must never dispose that owner.
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.route.destinationBlocked(native(84164, 90219), draft), true)
    }),
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.engine.failure, null)
})

export type {}

test('sealed Source route capture keeps genuine ordered rows and rejects mutable pose fields and retired allocation leases', async t => {
  const f = await createOriginalNpcRouteWorld(t, api, {
      ownedRegistry: true,
      deferBackend: true,
      sourcePool: false,
      sourceBlitScale: 100,
      motionOccupancy: true,
    }),
    registry = f.manager.entities,
    actor = f.lukan,
    id = actor.id,
    lease = f.manager.captureEntityAllocation(actor),
    handle = f.references.handleFor(actor),
    at = native(84163, 90219),
    queries = new api.StaticQueries({ references: f.references, order: f.order, currentMap: () => f.map.id }),
    image = (rows: readonly any[]) =>
      rows.map(row => ({
        key: row.key,
        sourceRowKey: row.sourceRowKey,
        incarnation: row.incarnation,
        low: row.handle.low,
        high: row.handle.high,
        type: row.facts.type,
        mapId: row.pose.mapId,
        location: [...row.pose.location],
      })),
    read = (scope: any) => api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, at, 0x18000),
    rawFault = (error: unknown) => error instanceof Error && /Raw planning DATA/.test(error.message),
    x = actor.base.location.x,
    idDescriptor = Object.getOwnPropertyDescriptor(actor, 'id')!
  assert.equal(registry instanceof Map, false)
  assert.equal(Object.isFrozen(registry), true)
  assert.equal(lease.isCurrent(), true)
  assert.equal(!!handle, true)
  assert.equal(idDescriptor.writable, true)
  assert.equal(Object.hasOwn(idDescriptor, 'value'), true)
  let scope: any, fresh: any
  try {
    scope = api.captureAuthorityStaticReferenceRouteScope(queries)
    api.assertAuthorityStaticReferenceRouteScope(queries, scope)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(f.order), 1)
    const rows = read(scope),
      expected = image(rows)
    assert.equal(rows.length, 2)
    assert.deepEqual(
      rows.map((row: any) => f.references.resolve(row.handle).entity.sourcePath),
      [f.lukan.sourcePath, f.player.sourcePath],
    )
    assert.equal(
      rows.some((row: any) => row.handle.low === handle.low && row.handle.high === handle.high),
      true,
    )
    assert.equal(Object.isFrozen(rows) && rows.every((row: any) => Object.isFrozen(row)), true)
    actor.base.location.x = x + 1
    try {
      assert.throws(() => api.assertAuthorityStaticReferenceRouteScope(queries, scope), rawFault)
    } finally {
      actor.base.location.x = x
    }
    assert.deepEqual(image(read(scope)), expected)
    assert.equal(lease.isCurrent(), true)
    actor.id = id + '-changed-data'
    try {
      assert.equal(lease.isCurrent(), false)
      assert.throws(() => api.assertAuthorityStaticReferenceRouteScope(queries, scope), rawFault)
    } finally {
      Object.defineProperty(actor, 'id', idDescriptor)
    }
    assert.equal(actor.id, id)
    assert.equal(lease.isCurrent(), true)
    assert.deepEqual(image(read(scope)), expected)
    api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    scope = undefined
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(f.order), 0)
    fresh = api.captureAuthorityStaticReferenceRouteScope(queries)
    assert.deepEqual(image(read(fresh)), expected)
    // This actual owner retirement changes the installed generation and its
    // private allocation lifetime; an immutable historical view grants neither.
    f.manager.removeEntity(actor)
    assert.equal(f.manager.entities === registry, false)
    assert.equal(lease.isCurrent(), false)
    assert.equal(registry.get(id) === actor, true, 'historical immutable membership cannot revive an allocation')
    assert.throws(
      () => api.assertAuthorityStaticReferenceRouteScope(queries, fresh),
      error => error instanceof TypeError && error.message === 'Owned registry property generation differs',
    )
  } finally {
    if (scope) api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    if (fresh) api.disposeAuthorityStaticReferenceRouteScope(queries, fresh)
    queries.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(f.order), 0)
  assert.deepEqual([queries.diagnostics().activeQueries, queries.diagnostics().sectorPins], [0, 0])
})

test('Route diagnostics read the actual private query counters without a Script operation or Source grant', async t => {
  const f = await routeFixture(t),
    before = JSON.stringify({
      scripts: f.engine.snapshot(),
      references: f.references.snapshot(),
      resources: f.resources.snapshot(),
      ground: f.order.snapshot(),
    })
  const first = api.readAuthorityOriginalNpcRouteRevisionDiagnostics(f.route, f.routeOptions)
  assert.deepEqual(Object.keys(first).sort(), ['fallback', 'faults', 'shared'])
  assert.equal(first.faults, 0)
  assert.equal(
    JSON.stringify({
      scripts: f.engine.snapshot(),
      references: f.references.snapshot(),
      resources: f.resources.snapshot(),
      ground: f.order.snapshot(),
    }),
    before,
    'the observation itself is not a game operation',
  )
  commit(
    f.prepare((draft: any) => {
      const owner = api.readAuthorityOriginalNpcRouteStaticQueries(f.route, draft),
        scope = api.captureAuthorityStaticReferenceRouteScope(owner)
      try {
        api.assertAuthorityOriginalNpcRouteStationaryDraft(f.route, draft)
        api.queryAuthorityStaticReferenceRouteScopeRows(owner, scope, native(84163, 90219), 0x18000)
      } finally {
        api.disposeAuthorityStaticReferenceRouteScope(owner, scope)
      }
    }),
  )
  const second = api.readAuthorityOriginalNpcRouteRevisionDiagnostics(f.route, f.routeOptions)
  assert.equal(second.shared + second.fallback > first.shared + first.fallback, true)
  assert.equal(second.faults, 0)
  const current = JSON.stringify(f.engine.snapshot())
  api.readAuthorityOriginalNpcRouteRevisionDiagnostics(f.route, f.routeOptions)
  assert.equal(JSON.stringify(f.engine.snapshot()), current)
})

test('Route diagnostic reads reject copied foreign proxy disposed and accessor cohorts without dispatching providers', async t => {
  const f = await routeFixture(t),
    current = JSON.stringify(f.engine.snapshot())
  let traps = 0
  assert.throws(() =>
    api.readAuthorityOriginalNpcRouteRevisionDiagnostics(Object.create(api.RouteWorld.prototype), f.routeOptions),
  )
  assert.throws(() =>
    api.readAuthorityOriginalNpcRouteRevisionDiagnostics(
      new Proxy(f.route, {
        get() {
          traps++
          throw Error('unknown provider')
        },
      }),
      f.routeOptions,
    ),
  )
  assert.throws(
    () => api.readAuthorityOriginalNpcRouteRevisionDiagnostics(f.route, { ...f.routeOptions, actor: f.npc }),
    /tuple changed/,
  )
  const accessor = { ...f.routeOptions }
  Object.defineProperty(accessor, 'actor', {
    get() {
      traps++
      throw Error('unknown actor provider')
    },
  })
  assert.throws(() => api.readAuthorityOriginalNpcRouteRevisionDiagnostics(f.route, accessor), /accessor/)
  const fake = Object.create(api.AuthorityServer.prototype)
  Object.defineProperty(fake, 'world', {
    get() {
      traps++
      throw Error('unknown Server provider')
    },
  })
  assert.throws(() => api.readAuthorityServerNpcRouteRevisionDiagnostics(fake))
  assert.equal(traps, 0)
  assert.equal(JSON.stringify(f.engine.snapshot()), current)
  f.route.dispose()
  assert.throws(() => api.readAuthorityOriginalNpcRouteRevisionDiagnostics(f.route, f.routeOptions), /live quiescent/)
})

test('genuine Run scenery uses ordered acquired Wall buckets and releases them through late common undo', async t => {
  const f = await routeFixture(t),
    at = native(84163, 90219),
    next = native(84164, 90219),
    before = f.engine.snapshot()
  let queries: any,
    beforeQueries = 0,
    result: any
  assert.equal(f.order.queryLoadedRows({ mapId: f.map.id, location: [at.high, at.low] }, 1, 0).length, 0)
  assert.equal(f.order.queryLoadedRows({ mapId: f.map.id, location: [next.high, next.low] }, 1, 0).length, 0)
  const prepare = () =>
    f.prepare((draft: any) => {
      queries = api.readAuthorityOriginalNpcRouteStaticQueries(f.route, draft)
      beforeQueries = queries.diagnostics().queriesCreated
      result = f.route.runSceneryContext(at, 3, draft)
      assert.deepEqual(result, { matched: 0, target: null })
      const q = queries.diagnostics()
      assert.equal(
        q.queriesCreated - beforeQueries,
        4,
        'two reached Wall buckets plus the independent closing bucket review',
      )
      assert.deepEqual([q.activeQueries, q.sectorPins], [0, 0])
      assert.equal(api.readAuthoritySourceGroundRouteQueryCount(f.order), 0)
    })
  f.fault()
  const failed = prepare()
  assert.throws(() => commit(failed), /late genuine route common fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  f.fault(false)
  commit(prepare())
  assert.deepEqual([queries.diagnostics().activeQueries, queries.diagnostics().sectorPins], [0, 0])
})
