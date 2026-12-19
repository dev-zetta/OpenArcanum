// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine SourceWorld owns only immutable PC motion content after real captured
// filesystem reads. No mutable AID opt-in, motion clock or Server movement grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalOverlayCurrentWordWorld } =
  require('./fixtures/original-overlay-current-word-world.cts') as import('./fixtures/original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldFixtures
const { createEditorSourceSpellWorld } =
  require('./fixtures/editor-source-spell-world.cts') as import('./fixtures/editor-source-spell-world.cts').EditorSourceSpellWorldFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
const { originalItemSpellWorld } =
  require('./fixtures/original-item-spell-world.cts') as import('./fixtures/original-item-spell-world.cts').OriginalItemSpellWorldFixtures
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./fixtures/original-item-spell150.cts') as import('./fixtures/original-item-spell150.cts').OwnedItemSpell150Fixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {assertAuthorityOriginalItemSpellBackendRestore} from './server/authority/AuthorityOriginalItemSpellBackend'",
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
        "export {default as SourceRestoreGeneration, prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {readOriginalOverlayPresentation} from './shared/render/OriginalOverlayPresentation'",
        "export * from './server/authority/OriginalPcMotionContent'",
        "export {default as GameMap} from './shared/map/GameMap'",
        "export {default as Sector} from './shared/map/Sector'",
        "export {default as PathFind} from './shared/map/PathFind'",
        "export {AuthorityServer,PROTOCOL_VERSION} from './server/authority/AuthorityServer'",
        "export {default as PcMotion} from './server/authority/AuthorityOriginalPcMotion'",
        "export {default as EditorAdmission,captureAuthorityEditorSpellSourceBaseline} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export * from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {default as SourceWorld} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {default as MotionInputs, readAuthorityOriginalPcMotionInputs} from './server/authority/AuthorityOriginalPcMotionInputs'",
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
        "export * from './server/authority/AuthorityOriginalSourceRestore'",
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
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-pc-motion-input-tests.ts',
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
const resourceRoot = 'Critter/Human/Male/Underwear/None/Unarmed'
function art(
  fps: number,
  changed = 0,
  motion = false,
  authoredMotions?: readonly (readonly (readonly [number, number])[])[],
): Buffer {
  const count = authoredMotions?.[0]?.length ?? 3,
    frames = count * 8,
    head = 132 + 1024,
    raw = Buffer.alloc(head + frames * 28 + frames * 4)
  raw.writeUInt32LE(2, 0)
  raw.writeUInt32LE(fps, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(1, 12)
  raw.writeInt32LE(count, 32)
  raw.writeUInt32LE(0x00112233, 132 + 17 * 4)
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < count; frame++) {
      const ordinal = rotation * count + frame,
        at = head + ordinal * 28
      raw.writeUInt32LE(2, at)
      raw.writeUInt32LE(2, at + 4)
      raw.writeUInt32LE(4, at + 8)
      raw.writeInt32LE(1, at + 12)
      raw.writeInt32LE(2, at + 16)
      const delta =
        authoredMotions?.[rotation]?.[frame] ??
        (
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
      raw.writeInt32LE(
        motion ? delta[0] : rotation + frame + 1 + (rotation === 7 && frame === 2 ? changed : 0),
        at + 20,
      )
      raw.writeInt32LE(motion ? delta[1] : -frame, at + 24)
      raw.fill(17, head + frames * 28 + ordinal * 4, head + frames * 28 + (ordinal + 1) * 4)
    }
  return raw
}
async function fixture(t: import('node:test').TestContext, changed = 0, runtime = false, routeDrift = false) {
  const cleanup: (() => unknown)[] = [],
    box: any = {},
    publicationEpoch = { value: 1 },
    f = await (runtime ? createEditorSourceSpellWorld : createOriginalOverlayCurrentWordWorld)(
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
        motionRunCarrying: runtime,
        ...(runtime ? { motionNpcLocation: [84165, 90219] as const } : {}),
        publicationEpoch: () => publicationEpoch.value,
      },
    ),
    root = path.resolve(__dirname, '../../..'),
    parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'pc-motion-world-'))
  const prior = Reflect.get(globalThis, 'AGate')
  Reflect.set(globalThis, 'AGate', {
    getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)),
  })
  t.after(async () => {
    box.world?.dispose()
    for (const close of cleanup.reverse()) await close()
    await fs.rm(directory, { recursive: true, force: true })
    if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', prior)
  })
  const loader = new api.AssetLoader()
  f.manager.gameEngine.assetLoader = loader
  // Release only the unrun standalone fixture owners before the actual capsule
  // captures this same native-derived actor/resource/reference/light world.
  f.pool.clear()
  f.modifiers.dispose()
  f.aid.dispose()
  if (runtime) {
    // Canonical fixture occupancy is prepared before runtime owner admission.
    // All actors retain their source positions and original allocations.
    const sector = { entities: new Map<string, any>() }
    for (const actor of f.manager.entities.values()) {
      sector.entities.set(actor.id, actor)
      if (actor.base.type === 'Pc' || actor.base.type === 'Npc') {
        const tile = f.map.getTile(actor.base.location.x, actor.base.location.y)
        ;(tile[actor.base.type] ??= {})[actor.id] = actor
      }
    }
    f.map.getSectorFromLocation = (point: any) =>
      Math.floor(point.x / 64) === 1315 && Math.floor(point.y / 64) === 1409 ? sector : null
    if (routeDrift) {
      // Genuine existing GameMap/Sector collision code over this authored
      // native source's actual tiles/buckets, installed before re-admission.
      Object.assign(sector, {
        getTileFromLocation: (point: any) => f.map.getTile(point.x, point.y),
        getTileEntities: api.Sector.prototype.getTileEntities,
      })
      f.map.getTileBounds = api.GameMap.prototype.getTileBounds
      f.map.isTileBlocked = api.GameMap.prototype.isTileBlocked
      f.map.pathFind = new api.PathFind(f.map)
    }
    // Construct a fresh genuine Light owner with the private offset dispatcher;
    // it shares the same source content, References and canonical render owner.
    f.lights.dispose()
    const lights = new api.ObjectLights({
      manager: f.manager,
      maps: f.maps,
      player: f.player,
      scripts: f.scripts,
      content: f.lightContent,
      initializeOwners: false,
      sourceOffset: (actor: any) => box.world?.pcMotion?.sourceOffset(actor) ?? null,
    })
    cleanup.push(() => lights.dispose())
    f.lights = lights
    f.backendOptions = { ...f.backendOptions, overlayLights: lights }
    // Admission pins actual map methods; recompose it after the initial
    // canonical sector method is installed, never replace a pinned method.
    f.admission.dispose()
    const admission = new api.EditorAdmission({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      references: f.references,
      resources: f.resources,
      doors: new api.Doors(f.map),
      sources: f.sources,
      geometry: { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 90240n, y: 84224n }, zoom: 1 },
    })
    cleanup.push(() => admission.dispose())
    f.admission = admission
    f.backendOptions = { ...f.backendOptions, admission }
    f.population = (reference: any, draft?: any, following: readonly any[] = []) => {
      const rows = api.readAuthorityRuntimeReferenceCandidate(
          reference.allocations,
          f.references,
          f.manager,
          f.manager.entities,
        ),
        active = rows.filter((row: any) => row.row.active && row.actor),
        bindings = active.map((row: any) => {
          const actor = row.actor,
            pose = {
              mapId: actor.map.id,
              location: [actor.base.location.x, actor.base.location.y],
              offset: box.world?.pcMotion?.sourceOffset(actor) ?? [actor.base.offset.x, actor.base.offset.y],
            }
          for (const operation of following)
            if (operation.actor === actor) {
              if (operation.kind === 'move') {
                pose.mapId = operation.mapId
                pose.location = [operation.location[0], operation.location[1]]
                pose.offset = [operation.offset[0], operation.offset[1]]
              } else if (operation.kind === 'offset') pose.offset = [operation.offset[0], operation.offset[1]]
            }
          return {
            actor,
            seed: f.seeds.capture(actor, { allocations: reference.allocations, registry: f.manager.entities }),
            initialRenderWord: 0,
            ...pose,
          }
        }),
        existing = new Set(lights.snapshot().owners.map((row: any) => row.sourcePath)),
        operations = bindings
          .filter((row: any) => !existing.has(row.actor.sourcePath))
          .map((row: any) => ({ kind: 'admit', actor: row.actor }))
      return lights.preparePopulation({
        references: f.references,
        allocations: reference.allocations,
        registry: f.manager.entities,
        bindings,
        operations: [...operations, ...following],
        ...(draft ? { draft } : {}),
      })
    }
    const reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
      initial = api.prepareAuthorityWorldCommit([reference, f.population(reference)])
    initial.preflightApply()
    initial.apply()
    initial.publish()
    initial.discard()
    const refresh = lights.prepareRefresh(f.player)
    refresh.preflightApply()
    refresh.apply()
    refresh.publish()
    refresh.discard()
  }
  const policy = { profile: 'selected-source-pc16086-private-walk-v1' },
    { currentAid: _aid, modifiers: _modifiers, overlayPool: _pool, ...options } = f.backendOptions,
    world = (box.world = new api.SourceWorld({
      ...options,
      references: f.references,
      progression: f.progression,
      campaign: f.campaign,
      content: f.content,
      epoch: () => publicationEpoch.value,
      ...(runtime ? { pcMotion: policy } : {}),
    }))
  const files = new Map<string, Buffer>(),
    put = (name: string, raw: Uint8Array | string) => {
      const value = Buffer.from(raw)
      files.set(name, value)
      return { path: name, sha256: hash(value) }
    }
  const missing = Buffer.alloc(332),
    missingRef = { ...put('source/OriginalPcMotion/missing.dat', missing), sourceEntry: 'art/missing.dat' },
    clips: any = {}
  for (const [gait, fps, code] of [
    ['walk', 17, 'b'],
    ['run', 20, 'g'],
  ] as const) {
    const sourceEntry = `art/critter/hmm/hmmuwxa${code}.ART`,
      resource = `${resourceRoot}/${gait === 'walk' ? 'Walk' : 'Run'}`,
      raw = art(fps, gait === 'walk' ? changed : 0, runtime, routeDrift ? authoredServerDriftMotions() : undefined),
      built = buildArtAtlases(raw, sourceEntry, resource)
    clips[gait] = {
      source: { ...put(`source/OriginalPcMotion/hmmuwxa${code}.ART`, raw), sourceEntry },
      meta: put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
      stages: built.sheets.map(sheet => ({
        rotation: directions.indexOf(sheet.direction),
        stage: put(`Gfx/2D/${resource}/0/${sheet.direction}/Stage.json`, JSON.stringify(sheet.stage)),
        texture: put(`Gfx/2D/${resource}/0/${sheet.direction}/Sprite.png`, sheet.png),
      })),
    }
  }
  const owner = f.lightContent.owners.find(
      (row: any) => row.kind === 'controlled-prototype' && row.prototypeId === 16086,
    ),
    document: any = {
      format: 'openarcanum-original-pc-motion',
      version: 1,
      profile: 'selected-source-pc16086-walk-run-content-v1',
      actorId: '16086.json',
      prototypeSha256: owner.envelope.prototype.sourceSha256,
      missingArt: missingRef,
      clips,
    }
  const write = async () => {
    put('rules/OriginalPcMotion.json', JSON.stringify(document))
    for (const [name, raw] of files) {
      const target = path.join(directory, name)
      await fs.mkdir(path.dirname(target), { recursive: true })
      await fs.writeFile(target, raw)
    }
  }
  await write()
  const capture = api.captureContentIdentity(loader, { dataPath: directory })
  return {
    ...f,
    world,
    loader,
    capture,
    directory,
    files,
    document,
    put,
    write,
    policy,
    publicationEpoch,
    load: () => world.loadPcMotionContent(capture),
  }
}

const scalarImage = (f: any) => JSON.stringify(f.world.snapshot())
test('the composed source capsule retains immutable native clips without changing source words or enabling PC AID writes', async t => {
  const f = await fixture(t),
    before = scalarImage(f),
    sourceAid = f.player.visual.classes.current.rawId
  assert.equal(f.world.pcMotionContentIdentity, null)
  const identity = await f.load()
  assert.match(identity, /^[a-f0-9]{64}$/)
  assert.equal(f.world.pcMotionContentIdentity, identity)
  assert.equal(scalarImage(f), before)
  assert.equal(f.player.visual.classes.current.rawId, sourceAid)
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  f.world.backend.validate()
  assert.match(f.capture.finish(f.map.id), /^[a-f0-9]{64}$/)
  assert.equal(f.world.pcMotionContentIdentity, identity, 'immutable content survives capture finalization')
  await assert.rejects(f.load(), /occurs once/)
})
test('the default capsule has no motion content or new serialized words before the explicit startup operation', async t => {
  const f = await fixture(t),
    image = f.world.snapshot()
  assert.equal(f.world.pcMotionContentIdentity, null)
  assert.equal(image.continuations.length, 0)
  assert.equal(Object.hasOwn(image, 'pcMotion'), false)
  assert.equal(Object.hasOwn(image, 'currentAid'), false)
  assert.equal(f.world.backend.policyIdentity, 'source-pc16086-self-npc17190-salve20-v2')
  for (const actor of image.actors)
    assert.deepEqual([...actor.fore, ...actor.back, ...actor.underlay], Array(18).fill(0xffffffff))
  f.world.backend.validate()
})
test('foreign or copied captures refuse without poisoning the genuine capsule or its later exact loader intake', async t => {
  const f = await fixture(t),
    g = await fixture(t),
    before = scalarImage(f)
  await assert.rejects(f.world.loadPcMotionContent(g.capture), /Foreign captured content reader/)
  await assert.rejects(f.world.loadPcMotionContent({ ...f.capture }), /Foreign captured content reader/)
  assert.equal(f.world.pcMotionContentIdentity, null)
  assert.equal(scalarImage(f), before)
  assert.match(await f.load(), /^[a-f0-9]{64}$/)
  f.world.backend.validate()
})
test('an in-flight content load reserves only duplicate intake and source binding transitions', async t => {
  const f = await fixture(t),
    before = scalarImage(f),
    pending = f.load()
  await assert.rejects(f.load(), /occurs once/)
  assert.throws(() => f.world.prepareRegistration({}), /another source world transaction/)
  assert.throws(() => f.world.prepareRestore(null, {}), /another source world transaction/)
  assert.equal(scalarImage(f), before, 'immutable loading does not alter current overlay state')
  const identity = await pending
  assert.equal(f.world.pcMotionContentIdentity, identity)
  assert.equal(scalarImage(f), before)
})
test('invalid native clip intake releases temporary owners and allows a new genuine capture to load corrected content', async t => {
  const f = await fixture(t),
    saved = f.document.clips.run
  delete f.document.clips.run
  await f.write()
  await assert.rejects(f.load(), /exact own declaration fields/)
  assert.equal(f.world.pcMotionContentIdentity, null)
  f.world.backend.validate()
  const failedIdentity = f.capture.finish(f.map.id)
  f.document.clips.run = saved
  await f.write()
  const next = api.captureContentIdentity(f.loader, { dataPath: f.directory }),
    identity = await f.world.loadPcMotionContent(next)
  assert.match(identity, /^[a-f0-9]{64}$/)
  assert.notEqual(next.finish(f.map.id), failedIdentity)
  assert.equal(f.world.pcMotionContentIdentity, identity)
})
test('dispose cancels an asynchronous startup load and late reads cannot install content in the released capsule', async t => {
  const f = await fixture(t)
  // The deferred input-module import may be cancelled before the factory's
  // first file read. Establish a real captured record independently so finish
  // checks release of pending work without assuming that scheduling order.
  const initial = await api.readCapturedContentJson(f.capture, f.loader, 'rules/OriginalPcMotion.json')
  assert.equal(initial.profile, 'selected-source-pc16086-walk-run-content-v1')
  const pending = f.load()
  f.world.dispose()
  await assert.rejects(pending, /disposed|world changed/)
  assert.throws(() => f.world.pcMotionContentIdentity, /world disposed/)
  await assert.rejects(f.load(), /world disposed/)
  assert.match(
    f.capture.finish(f.map.id),
    /^[a-f0-9]{64}$/,
    'cancelled loading leaves the active capture with no pending file reads',
  )
})

function commitRuntime(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0, 'runtime source common publication remains healthy')
}
function runtimeFinalizer(f: any) {
  let fault = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const pc = f.world.preparePcMotionFinalizedWorld(draft),
      spatial = pc?.motion,
      needs =
        !!spatial ||
        !!pc?.currentAid ||
        f.lights.hasOverlayLightOperations(draft) ||
        f.world.pool.hasCurrentWordOperations(draft)
    if (!needs) return undefined
    const reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
      light = f.population(reference, draft, spatial?.lightOperations ?? []),
      words = f.world.pool.prepareFinalizedWorld(draft),
      participants = [
        ...(spatial ? [spatial] : []),
        reference,
        light,
        ...(pc?.currentAid ? [pc.currentAid] : []),
        ...(words ? [words] : []),
      ]
    if (fault)
      participants.push({
        preflightApply() {},
        apply() {
          throw Error('late composed runtime fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    return api.prepareAuthorityWorldCommit(participants)
  }
  return {
    fault(value = true) {
      fault = value
    },
    begin(runRequested = false) {
      commitRuntime(
        f.prepare((d: any) => {
          f.world.pcMotion.stageBeginSegment([84164, 90220], d, runRequested)
        }),
      )
    },
    frame() {
      let result: any
      commitRuntime(
        f.engine.prepareAdvance(0, (d: any) => {
          result = f.world.pcMotion.stageFrame(d)
        }),
      )
      return result
    },
  }
}
test('explicit runtime capsule retains genuine Inputs Motion and writer only after real captured clip load', async t => {
  const f = await fixture(t, 0, true)
  assert.equal(f.world.pcMotion, null)
  assert.equal(f.admission.profile, 'editor-source-occupancy-spell-admission-v1')
  assert.equal(f.history, null)
  assert.equal(f.order, null)
  f.policy.profile = 'foreign-after-construction' // Runtime policy is copied/frozen.
  const identity = await f.load()
  f.capture.finish(f.map.id)
  const motion = f.world.pcMotion
  assert.equal(motion.profile, 'selected-source-pc16086-private-walk-v1')
  assert.equal(f.world.pcMotionContentIdentity, identity)
  assert.equal(motion.sourceCurrentAid(f.player), 0x28002000)
  assert.equal(motion.sourceCurrentAid(f.npc), null)
  const driver = runtimeFinalizer(f)
  driver.begin()
  assert.equal(motion.sourceCurrentAid(f.player), 0x28002040)
  assert.equal(driver.frame().status, 'advanced')
  assert.equal(motion.sourceCurrentAid(f.player), 0x28006040)
  assert.deepEqual(motion.sourceOffset(f.player), [0, 6])
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.equal(f.player.base.offset.y, 0)
  f.world.backend.validate()
  assert.equal(f.world.currentPresentation({ epoch: 1, revision: 1, mapId: f.map.id }).lanes.length, 0)
})
test('composed Editor uses captured genuine motion readers and refuses unresolved frames or foreign bindings', async t => {
  const f = await fixture(t, 0, true),
    other = await fixture(t, 0, true)
  await f.load()
  await other.load()
  const ray = { parent: f.player, target: f.npc, targetLocation: { low: 0, high: 0 } },
    motion = f.world.pcMotion
  assert.throws(() => f.admission.bindPcMotion({ ...motion }), /private|motion|world|class/i)
  assert.throws(() => f.admission.bindPcMotion(other.world.pcMotion), /another source world\/service tuple/)
  let calls = 0
  motion.sourceCurrentAid = () => {
    calls++
    return 0
  }
  motion.sourceOffset = () => {
    calls++
    return [999, 999]
  }
  const driver = runtimeFinalizer(f)
  // The source dispatcher is itself a captured constructor method, matching
  // the real Server integration. Own public shadows grant no geometry.
  delete motion.sourceOffset
  const tx = f.prepare((d: any) => {
    motion.stageBeginSegment([84164, 90220], d)
  })
  assert.throws(() => api.authoritySpellRayAllows(f.admission, ray), /completed common commit/)
  commitRuntime(tx)
  driver.frame()
  assert.equal(api.authoritySpellRayAllows(f.admission, ray), true)
  assert.equal(calls, 0)
  delete motion.sourceCurrentAid
  assert.deepEqual(api.PcMotion.prototype.sourceOffset.call(motion, f.player), [0, 6])
})
test('enabled runtime captures only genuine idle checkpoints and refuses incomplete restore or registration context', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const motion = f.world.pcMotion,
    before = motion.snapshot(),
    saved = f.world.pcMotionCheckpointSnapshot()
  assert.equal(saved.version, 1)
  assert.equal(saved.currentAid.currentAid, 0x28002000)
  assert.deepEqual(saved.motion.location, before.location)
  assert.equal(saved.motion.contentIdentity, f.world.pcMotionContentIdentity)
  assert.equal(Object.isFrozen(saved) && Object.isFrozen(saved.motion) && Object.isFrozen(saved.currentAid), true)
  assert.equal(f.world.snapshot().version, 2)
  assert.throws(() => f.world.prepareRestore(null, {}), /plain coordinated PC motion checkpoint required/)
  assert.throws(() => f.world.prepareRegistration({}), /genuine prepared registry context/)
  f.world.backend.validate()
  assert.deepEqual(motion.snapshot(), before)
  const driver = runtimeFinalizer(f)
  driver.begin()
  driver.frame()
  assert.throws(() => f.world.snapshot(), /standing PC current AID word|stopped idle/)
  commitRuntime(
    f.prepare((draft: any) => {
      motion.stageInterrupt(draft)
    }),
  )
  assert.equal(motion.snapshot().locomotion.mode, null)
  assert.deepEqual(motion.sourceOffset(f.player), [0, 6])
  const stopped = f.world.pcMotionCheckpointSnapshot()
  assert.equal(stopped.motion.version, 2)
  assert.deepEqual(stopped.motion.screenOffset, [0, 6])
  assert.equal(stopped.currentAid.currentAid, motion.sourceCurrentAid(f.player))
})
test('late common fault rolls back retained runtime frame word clock and real Editor occupancy before retry', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const driver = runtimeFinalizer(f),
    motion = f.world.pcMotion
  driver.begin()
  const before = motion.snapshot(),
    word = motion.sourceCurrentAid(f.player),
    clock = f.engine.clockMs
  driver.fault()
  const tx = f.engine.prepareAdvance(0, (d: any) => {
    motion.stageFrame(d)
  })
  assert.throws(() => tx.commit(), /late composed runtime fault/)
  tx.rollback()
  assert.deepEqual(motion.snapshot(), before)
  assert.equal(motion.sourceCurrentAid(f.player), word)
  assert.equal(f.engine.clockMs, clock)
  driver.fault(false)
  assert.equal(driver.frame().status, 'advanced')
  assert.deepEqual(motion.sourceOffset(f.player), [0, 6])
  assert.equal(
    api.authoritySpellRayAllows(f.admission, { parent: f.player, target: f.npc, targetLocation: { low: 0, high: 0 } }),
    true,
  )
})
test('runtime disposal refuses an unresolved receipt and then releases the retained input content and Editor motion binding', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  runtimeFinalizer(f)
  const motion = f.world.pcMotion,
    tx = f.prepare((d: any) => {
      motion.stageBeginSegment([84164, 90220], d)
    })
  assert.throws(() => f.world.dispose(), /finish motion transaction/)
  assert.equal(f.world.pcMotion === motion, true)
  tx.rollback()
  f.world.dispose()
  assert.throws(() => motion.sourceCurrentAid(f.player), /disposed/)
  assert.throws(
    () =>
      api.authoritySpellRayAllows(f.admission, {
        parent: f.player,
        target: f.npc,
        targetLocation: { low: 0, high: 0 },
      }),
    /disposed/,
  )
})

test('invalid runtime profiles and native history admission refuse before existing source owners are changed', async t => {
  const f = await fixture(t),
    before = scalarImage(f),
    revision = api.readAuthorityResourceRevision(f.resources),
    { currentAid: _aid, modifiers: _modifiers, overlayPool: _pool, ...base } = f.backendOptions,
    options = {
      ...base,
      references: f.references,
      progression: f.progression,
      campaign: f.campaign,
      content: f.content,
      epoch: () => 1,
    }
  let touched = 0
  const accessor = {}
  Object.defineProperty(accessor, 'profile', {
    enumerable: true,
    get() {
      touched++
      throw Error('unreached profile')
    },
  })
  for (const pcMotion of [
    { profile: 'foreign' },
    { profile: 'selected-source-pc16086-private-walk-v1', extra: true },
    accessor,
  ]) {
    assert.throws(() => new api.SourceWorld({ ...options, pcMotion }), /explicit selected PC motion profile/)
    assert.equal(touched, 0)
    f.world.backend.validate()
    assert.equal(scalarImage(f), before)
  }
  assert.equal(f.admission instanceof api.AdmissionWorld, true)
  assert.throws(
    () => new api.SourceWorld({ ...options, pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' } }),
    /requires genuine Editor source occupancy/,
  )
  f.world.backend.validate()
  assert.equal(scalarImage(f), before)
  assert.equal(api.readAuthorityResourceRevision(f.resources), revision)
})

// These are composed host-only metadata tests, not Source7 startup/socket or
// renderer acceptance. The actual Server methods use the SAME genuine capsule,
// Script/Resource services and native-byte fixture common finalizer above.
function composedServer(f: any) {
  const host = new api.AuthorityServer({
    dataPath: f.directory,
    mapId: f.map.id,
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  Object.assign(host, {
    map: f.map,
    mapId: f.map.id,
    player: f.player,
    scripts: f.scripts,
    resources: f.resources,
    sourceSpellWorld: f.world,
  })
  return host
}
function frozenRoute(points: number[][]) {
  const route: any = {
    native: true,
    commandId: 1,
    path: Object.freeze(points.map(point => Object.freeze([...point]))),
    index: 0,
    elapsedMs: 0,
    durationMs: 1000,
    startedAt: 0,
  }
  for (const key of Reflect.ownKeys(route))
    if (key !== 'index') Object.defineProperty(route, key, { writable: false, configurable: false })
  return Object.preventExtensions(route)
}
function beginHostRoute(f: any, host: any, points: number[][]) {
  const route = frozenRoute(points)
  host.commitPcWalk(
    (owner: any, draft: any) => {
      owner.stageBeginSegment(points[1], draft)
    },
    [
      [host, 'movement', route],
      [host, 'lastCommand', { id: 1, status: 'accepted' }],
    ],
  )
  return route
}
function reachHostCenter(f: any) {
  let result: any
  for (let frame = 0; frame < 16; frame++) {
    commitRuntime(
      f.engine.prepareAdvance(frame === 0 ? 0 : 58, (draft: any) => {
        result = f.world.pcMotion.stageFrame(draft)
      }),
    )
    if (result.segmentCompleted) return
  }
  assert.fail('bounded synthetic source segment did not reach center')
}
function hostScalar(f: any, host: any) {
  return {
    motion: f.world.pcMotion.snapshot(),
    word: f.world.pcMotion.sourceCurrentAid(f.player),
    clock: f.engine.clockMs,
    location: [f.player.base.location.x, f.player.base.location.y],
    render: f.lights.renderState.read(f.player),
    lastCommand: { ...host.lastCommand },
    index: host.movement?.index ?? null,
    lights: JSON.stringify(f.lights.snapshot()),
    refs: JSON.stringify(f.references.snapshot()),
  }
}
test('Server terminal native route metadata rolls back a real late finish fault and retries without self-mutated capture', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const driver = runtimeFinalizer(f),
    host = composedServer(f),
    route = beginHostRoute(f, host, [
      [84163, 90219],
      [84164, 90220],
    ])
  reachHostCenter(f)
  const before = hostScalar(f, host)
  assert.equal(before.motion.segmentCompleted, true)
  assert.equal(route.index, 0)
  driver.fault()
  assert.throws(() => host.completeNativeSegment(route), /late composed runtime fault/)
  assert.equal(host.movement === route, true, 'late finish restores the exact accepted route pointer')
  assert.deepEqual(hostScalar(f, host), before)
  assert.equal(host.worldFault, null)
  assert.equal(f.engine.failure, null)
  driver.fault(false)
  host.completeNativeSegment(route)
  assert.equal(host.movement, null)
  assert.equal(host.lastCommand.status, 'completed')
  assert.equal(route.index, 0, 'retired route index is never self-mutated')
  assert.equal(f.world.pcMotion.snapshot().locomotion.mode, null)
  assert.deepEqual(f.world.pcMotion.sourceOffset(f.player), [0, 0])
  assert.equal(f.world.pcMotion.sourceCurrentAid(f.player), 0x28002000)
  f.world.backend.validate()
})
test('Server continuation metadata refuses a superseded route pointer before any genuine motion state installs', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  runtimeFinalizer(f)
  const host = composedServer(f),
    route = beginHostRoute(f, host, [
      [84163, 90219],
      [84164, 90220],
      [84165, 90221],
    ])
  reachHostCenter(f)
  const before = hostScalar(f, host)
  const tx = f.prepare((draft: any) => {
    f.world.pcMotion.stageContinueSegment(route.path[2], draft)
    host.stagePcWalkRoute(draft, [[route, 'index', 1]])
  })
  host.movement = { ...route }
  assert.throws(() => tx.commit(), /route context changed/)
  host.movement = route
  tx.rollback()
  assert.deepEqual(hostScalar(f, host), before)
  assert.equal(f.engine.failure, null)
  assert.equal(Reflect.set(route.path[1], '0', route.path[1][0] + 1), false, 'native accepted points are immutable')
  assert.deepEqual(route.path[1], [84164, 90220])
  // This compact source map has no GameMap collision API. Retry the exact
  // semantic continuation/metadata receipt; actual Server route checks belong
  // to the separately staged real Source7 public-route case.
  host.commitPcWalk(
    (owner: any, draft: any) => {
      owner.stageContinueSegment(route.path[2], draft)
    },
    [[route, 'index', 1]],
  )
  assert.equal(route.index, 1)
  assert.equal(host.movement === route, true)
  assert.equal(f.world.pcMotion.snapshot().locomotion.mode, 'walk')
  f.world.backend.validate()
})
test('Server metadata publication supersession is sticky while genuine common publication still releases the native owner', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  runtimeFinalizer(f)
  const host = composedServer(f),
    route = beginHostRoute(f, host, [
      [84163, 90219],
      [84164, 90220],
      [84165, 90221],
    ])
  reachHostCenter(f)
  const tx = f.prepare((draft: any) => {
    f.world.pcMotion.stageContinueSegment(route.path[2], draft)
    host.stagePcWalkRoute(draft, [[route, 'index', 1]])
  })
  tx.commit()
  host.movement = null
  const errors: string[] = [],
    originalError = console.error
  console.error = (...values: unknown[]) => {
    if (errors.length < 4)
      errors.push(
        values
          .map(value => (typeof value === 'string' ? value : value instanceof Error ? value.message : '[nontext]'))
          .join(' ')
          .slice(0, 2048),
      )
  }
  try {
    tx.flushEffects()
  } finally {
    console.error = originalError
  }
  assert.equal(tx.publicationErrors.length, 1)
  assert.equal(host.worldFault.code, 'PC_MOTION_PUBLICATION_FAILED')
  assert.match(tx.publicationErrors[0].message, /route context changed/)
  assert.equal(errors.length, 1)
  assert.throws(() => host.assertHealthyWorld(), /Source PC motion publication failed/)
  assert.equal(
    f.world.pcMotion.snapshot().locomotion.mode,
    'walk',
    'common publication completed despite the metadata observer failure',
  )
  f.world.backend.validate() // This is no abandoned-applied-owner recovery claim.
})
test('Server runtime policy requires own DATA and exposes idle checkpoints while unloaded operations refuse before host IO', async () => {
  let reads = 0
  const profile = {}
  Object.defineProperty(profile, 'profile', {
    enumerable: true,
    get() {
      reads++
      throw Error('unreached profile getter')
    },
  })
  const option = { dataPath: '/private-unloaded-motion-fixture' }
  Object.defineProperty(option, 'pcMotion', {
    enumerable: true,
    get() {
      reads++
      throw Error('unreached option getter')
    },
  })
  const hidden = { profile: 'selected-source-pc16086-private-walk-v1' },
    symbol = { profile: 'selected-source-pc16086-private-walk-v1' },
    foreign = Object.assign(Object.create({ foreign: true }), { profile: 'selected-source-pc16086-private-walk-v1' }),
    proxy = new Proxy(
      { profile: 'selected-source-pc16086-private-walk-v1' },
      {
        ownKeys() {
          reads++
          throw Error('unreached policy trap')
        },
        getOwnPropertyDescriptor() {
          reads++
          throw Error('unreached policy trap')
        },
      },
    )
  Object.defineProperty(hidden, 'extra', { value: true })
  Object.defineProperty(symbol, Symbol('extra'), { value: true })
  for (const options of [
    option,
    ...[profile, hidden, symbol, foreign, proxy].map(pcMotion => ({
      dataPath: '/private-unloaded-motion-fixture',
      pcMotion,
    })),
    { dataPath: '/private-unloaded-motion-fixture', pcMotion: { profile: 'foreign' } },
    {
      dataPath: '/private-unloaded-motion-fixture',
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1', extra: true },
    },
  ])
    assert.throws(() => new api.AuthorityServer(options), /Unsupported controlled source PC motion profile/)
  assert.equal(reads, 0)
  const policy = { profile: 'selected-source-pc16086-private-walk-v1' },
    host = new api.AuthorityServer({ dataPath: '/private-unloaded-motion-fixture', pcMotion: policy })
  policy.profile = 'foreign'
  assert.equal(host.options.pcMotion.profile, 'selected-source-pc16086-private-walk-v1')
  assert.equal(Object.isFrozen(host.options.pcMotion), true)
  assert.equal(host.checkpointState.supported, true)
  assert.throws(() => host.createCheckpoint(), { code: 'CHECKPOINT_INVALID' })
  assert.throws(() => host.validateCheckpoint(null), { code: 'CHECKPOINT_INVALID' })
  const rejected = await host.checkpoint({ version: api.PROTOCOL_VERSION, id: 1, actorId: '0', type: 'save' })
  assert.deepEqual(
    [rejected.ok, rejected.code, host.checkpointState.supported, host.checkpointBusy],
    [false, 'BUSY', true, false],
  )
  const ordinary = new api.AuthorityServer({ dataPath: '/private-unloaded-motion-fixture' })
  assert.equal(ordinary.checkpointState.supported, true)
})

// The actual private Server composer consumes these exact genuine services.
// This compact host does not claim startup/socket or Source7 route acceptance.
function stableFrameHost(f: any) {
  const host = composedServer(f)
  Object.assign(host, {
    world: { entityManager: f.manager },
    liveReferences: f.references,
    objectLights: f.lights,
    eyeCandyPool: f.world.pool,
  })
  host.captureReferenceUniverse = () => {
    throw Error('stable frame must not mint a reference universe')
  }
  return host
}
function stableFrameDriver(f: any, host: any) {
  let full = false,
    fault = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const pc = f.world.preparePcMotionFinalizedWorld(draft)
    assert.ok(pc?.motion && pc.currentAid, 'these tests require a genuine PC frame/word prefix')
    let common: any
    if (full) {
      const references = f.references.prepareUniverse(f.manager.entities, f.mint()),
        light = f.population(references, draft, pc.motion.lightOperations),
        words = f.world.pool.prepareFinalizedWorld(draft)
      common = api.prepareAuthorityWorldCommit([pc.motion, references, light, pc.currentAid, ...(words ? [words] : [])])
    } else common = host.preparePcMotionWorldCommit(draft, pc)
    return fault
      ? api.prepareAuthorityWorldCommit([
          common,
          {
            preflightApply() {},
            apply() {
              throw Error('late stable frame fault')
            },
            preflightRollback() {},
            rollback() {},
            publish() {},
            discard() {},
          },
        ])
      : common
  }
  return {
    full(value: boolean) {
      full = value
    },
    fault(value: boolean) {
      fault = value
    },
    begin() {
      commitRuntime(
        f.prepare((draft: any) => {
          f.world.pcMotion.stageBeginSegment([84164, 90220], draft)
        }),
      )
    },
    prepare(elapsed: number) {
      let result: any
      const tx = f.engine.prepareAdvance(elapsed, (draft: any) => {
        f.world.pool.stageAdvance(elapsed, false, draft)
        result = f.world.pcMotion.stageFrame(draft)
      })
      return { tx, result }
    },
  }
}
function stableFrameImage(f: any) {
  return {
    motion: f.world.pcMotion.snapshot(),
    word: f.world.pcMotion.sourceCurrentAid(f.player),
    clock: f.engine.clockMs,
    location: [f.player.base.location.x, f.player.base.location.y],
    rawId: f.player.visual.classes.current.rawId,
    render: f.lights.renderState.read(f.player),
    lights: JSON.stringify(f.lights.snapshot()),
    references: JSON.stringify(f.references.snapshot()),
    overlayWords: JSON.stringify(f.world.pool.currentWords('0')),
  }
}
test('Server fixed-roster frame matches the full population image through offsets and crossing without minting seeds or references', async () => {
  const run = async (full: boolean) => {
    // Sequential real worlds avoid inspecting an unresolved motion receipt or
    // granting permission through a pooled entity assertion. Cleanup callbacks
    // only scope the existing fixture's actual world/filesystem ownership.
    const closes: (() => unknown)[] = [],
      context = {
        after(close: () => unknown) {
          closes.push(close)
        },
      } as unknown as import('node:test').TestContext
    try {
      const f = await fixture(context, 0, true)
      await f.load()
      const host = stableFrameHost(f),
        driver = stableFrameDriver(f, host)
      let universeCalls = 0,
        seedCalls = 0,
        populationCalls = 0,
        shadowCalls = 0
      const universe = f.references.prepareUniverse,
        seed = f.seeds.capture,
        population = f.lights.preparePopulation
      f.references.prepareUniverse = function (...args: any[]) {
        universeCalls++
        return universe.apply(this, args)
      }
      f.seeds.capture = function (...args: any[]) {
        seedCalls++
        return seed.apply(this, args)
      }
      f.lights.preparePopulation = function (...args: any[]) {
        populationCalls++
        return population.apply(this, args)
      }
      // The Server captures the genuine new class method; an own callback grants
      // neither a prepared Light receipt nor permission to bypass its guards.
      f.lights.prepareSourceFrame = () => {
        shadowCalls++
        throw Error('unreached own light callback')
      }
      closes.push(() => {
        f.references.prepareUniverse = universe
        f.seeds.capture = seed
        f.lights.preparePopulation = population
        delete f.lights.prepareSourceFrame
      })
      driver.full(full)
      driver.begin()
      const images = [stableFrameImage(f)]
      let offsetSeen = false,
        crossingSeen = false,
        center = false
      for (let frame = 0; frame < 16; frame++) {
        const actual = driver.prepare(frame === 0 ? 0 : 58)
        commitRuntime(actual.tx)
        images.push(stableFrameImage(f))
        const after = f.world.pcMotion.snapshot()
        offsetSeen ||= after.locomotion.screenOffset.some((value: number) => value !== 0)
        crossingSeen ||= after.location[0] !== 84163 || after.location[1] !== 90219
        if (actual.result.segmentCompleted) {
          center = true
          break
        }
      }
      assert.equal(offsetSeen, true)
      assert.equal(crossingSeen, true)
      assert.equal(center, true)
      assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
      f.world.backend.validate()
      assert.equal(host.worldFault, null)
      if (full)
        assert.ok(
          universeCalls > 0 && seedCalls > 0 && populationCalls > 0,
          'control genuinely uses the old reference/seed/population path',
        )
      else assert.deepEqual([universeCalls, seedCalls, populationCalls, shadowCalls], [0, 0, 0, 0])
      return images
    } finally {
      for (const close of closes.reverse()) await close()
    }
  }
  const expected = await run(true),
    actual = await run(false)
  assert.deepEqual(
    actual,
    expected,
    'one stable candidate preserves each canonical Light/word/pose/reference frame image',
  )
})
test('Server stable source frame late undo and superseded light prefix fail before partial pose or word publication and retry', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const host = stableFrameHost(f),
    driver = stableFrameDriver(f, host)
  driver.begin()
  const before = stableFrameImage(f)
  driver.fault(true)
  const failed = driver.prepare(0).tx
  assert.throws(() => failed.commit(), /late stable frame fault/)
  failed.rollback()
  assert.deepEqual(stableFrameImage(f), before)
  assert.equal(f.engine.failure, null)
  assert.equal(host.worldFault, null)
  driver.fault(false)
  commitRuntime(driver.prepare(0).tx)
  const accepted = stableFrameImage(f)
  const stale = driver.prepare(58).tx,
    ambient = f.lights.readAmbient(),
    changed = f.lights.prepareAmbient({ indoor: ambient.indoor ^ 1, outdoor: ambient.outdoor ^ 1 })
  changed.preflightApply()
  changed.apply()
  changed.publish()
  changed.discard()
  assert.throws(() => stale.commit(), {
    code: 'UNSUPPORTED_ORIGINAL_OBJECT_LIGHT_AUTHORITY',
    message: 'Original object light authority: staged overlay-light operations lost their genuine source frame join',
  })
  stale.rollback()
  assert.deepEqual(f.world.pcMotion.snapshot(), accepted.motion)
  assert.equal(f.world.pcMotion.sourceCurrentAid(f.player), accepted.word)
  assert.equal(f.engine.clockMs, accepted.clock)
  assert.deepEqual([f.player.base.location.x, f.player.base.location.y], accepted.location)
  assert.equal(
    JSON.stringify(f.world.pool.currentWords('0')),
    accepted.overlayWords,
    'common rollback preserves source words and their animation clock',
  )
  assert.deepEqual(
    f.lights.readAmbient(),
    { indoor: ambient.indoor ^ 1, outdoor: ambient.outdoor ^ 1 },
    'independent committed ambient remains accepted',
  )
  assert.equal(f.engine.failure, null)
  assert.equal(host.worldFault, null)
  commitRuntime(driver.prepare(58).tx)
  assert.notDeepEqual(f.world.pcMotion.snapshot(), accepted.motion)
  f.world.backend.validate()
})

// Same-actor registry transitions are real Manager registrations and prepared
// reference/population receipts. No actor is invented and no source history,
// saved image, physical frame or Resource epoch is synthesized by this helper.
function runtimeRegistration(
  f: any,
  options: { lateFault?: boolean; afterPrefix?: () => void; reversePrefix?: boolean } = {},
) {
  const registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry
  let references: any, light: any, source: any
  try {
    references = f.references.prepareUniverse(registry, f.mint(registration), registration)
    const rows = api.readAuthorityRuntimeReferenceCandidate(references.allocations, f.references, f.manager, registry),
      bindings = rows
        .filter((row: any) => row.row.active && row.actor)
        .map((row: any) => ({
          actor: row.actor,
          seed: f.seeds.capture(row.actor, { allocations: references.allocations, registry, registration }),
          initialRenderWord: 0,
          mapId: row.actor.map.id,
          location: [row.actor.base.location.x, row.actor.base.location.y],
          offset: f.world.pcMotion.sourceOffset(row.actor) ?? [row.actor.base.offset.x, row.actor.base.offset.y],
        }))
    light = f.lights.preparePopulation({
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      bindings,
      operations: [],
    })
    source = f.world.prepareRegistration({ references, registry, registration })
    const prefix = [...source.beforeDerived],
      sentinel = {
        preflightApply() {},
        apply() {
          options.afterPrefix?.()
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      },
      participants = [
        references,
        ...(options.reversePrefix ? [...prefix].reverse() : prefix),
        sentinel,
        light,
        ...source.participants,
      ]
    if (options.lateFault)
      participants.push({
        preflightApply() {},
        apply() {
          throw Error('late runtime registration fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    const common = api.prepareAuthorityWorldCommit(participants)
    return {
      registration,
      registry,
      references,
      source,
      light,
      common,
      apply() {
        common.preflightApply()
        registration.preflight()
        registration.apply()
        common.apply()
      },
      publish() {
        common.publish()
        registration.publish()
        source.discard()
      },
      undo() {
        common.rollback()
        registration.rollback()
        source.rollbackComplete()
        source.discard()
      },
      discard() {
        common.discard()
        registration.rollback()
        source.rollbackComplete()
        source.discard()
      },
    }
  } catch (error) {
    source?.discard()
    light?.discard()
    references?.discard()
    registration.rollback()
    throw error
  }
}
function registrationImage(f: any) {
  const motion = f.world.pcMotion
  return {
    motion: motion.snapshot(),
    word: motion.sourceCurrentAid(f.player),
    offset: [...motion.sourceOffset(f.player)],
    clock: f.engine.clockMs,
    resource: api.readAuthorityResourceRevision(f.resources),
    content: f.world.pcMotionContentIdentity,
    handle: (() => {
      const handle = f.references.handleFor(f.player)
      return [handle.low, handle.high]
    })(),
    raw: f.player.visual.classes.current.rawId,
    lights: JSON.stringify(f.lights.snapshot()),
    refs: JSON.stringify(f.references.snapshot()),
  }
}

test('runtime idle registration keeps the exact Motion Input content and selected allocation across repeated genuine Maps', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const motion = f.world.pcMotion,
    initial = f.manager.entities,
    before = registrationImage(f)
  for (let pass = 0; pass < 3; pass++) {
    const previous = f.manager.entities,
      group = runtimeRegistration(f)
    assert.equal(group.registry === previous, false)
    assert.equal(group.source.beforeDerived.length, 3)
    assert.equal(group.source.participants.length, 2)
    assert.throws(() => motion.snapshot(), /registration reserves ordinary reads/)
    assert.deepEqual(
      motion.sourceOffset(f.player),
      before.offset,
      'derived preparation keeps the accepted old-registry offset',
    )
    group.apply()
    assert.equal(f.manager.entities === group.registry, true)
    assert.deepEqual(motion.sourceOffset(f.player), before.offset)
    assert.throws(() => motion.sourceCurrentAid(f.player), /registration reserves ordinary reads/)
    group.publish()
    assert.equal(f.world.pcMotion === motion, true)
    assert.deepEqual(registrationImage(f), before)
    f.world.backend.validate()
    assert.equal(f.manager.entities === previous, false)
  }
  assert.equal(f.manager.entities === initial, false)
  const driver = runtimeFinalizer(f)
  driver.begin()
  assert.equal(driver.frame().status, 'advanced')
  assert.deepEqual(motion.sourceOffset(f.player), [0, 6])
})

test('runtime active Walk registry rebinding preserves deadline phase accepted offset and Editor facts before the next real frame', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const driver = runtimeFinalizer(f),
    motion = f.world.pcMotion
  driver.begin()
  driver.frame()
  const before = registrationImage(f),
    registry = f.manager.entities,
    lease = f.manager.captureEntityAllocation(f.player)
  let observed = 0
  const group = runtimeRegistration(f, {
    afterPrefix() {
      observed++
      assert.equal(f.manager.entities === group.registry, true)
      assert.deepEqual(motion.sourceOffset(f.player), [0, 6])
      assert.equal(lease.isCurrent(), true)
    },
  })
  group.apply()
  group.publish()
  assert.equal(observed, 1)
  assert.equal(f.manager.entities === registry, false)
  assert.deepEqual(registrationImage(f), before)
  assert.equal(
    api.authoritySpellRayAllows(f.admission, { parent: f.player, target: f.npc, targetLocation: { low: 0, high: 0 } }),
    true,
  )
  let result: any
  commitRuntime(
    f.engine.prepareAdvance(58, (draft: any) => {
      result = motion.stageFrame(draft)
    }),
  )
  assert.equal(result.status, 'advanced')
  assert.equal(motion.snapshot().locomotion.frame, 2)
  assert.equal(motion.snapshot().locomotion.dueGameMs, before.motion.locomotion.dueGameMs + 464)
  assert.notDeepEqual(motion.sourceOffset(f.player), before.offset)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
})

test('runtime registration late undo quarantines derived reads until the actual outer registry rewind and then retries exactly', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const driver = runtimeFinalizer(f),
    motion = f.world.pcMotion
  driver.begin()
  driver.frame()
  const before = registrationImage(f),
    registry = f.manager.entities,
    group = runtimeRegistration(f, { lateFault: true })
  assert.throws(() => group.apply(), /late runtime registration fault/)
  // The common owner rolls derived bindings back before the outer Manager.
  group.common.rollback()
  assert.equal(f.manager.entities === group.registry, true)
  assert.throws(() => motion.sourceOffset(f.player), /quarantined/)
  assert.throws(() => motion.snapshot(), /registration reserves ordinary reads/)
  assert.throws(() => group.source.rollbackComplete(), /binding edge changed|registry|generation|epoch/)
  group.registration.rollback()
  assert.deepEqual(
    motion.sourceOffset(f.player),
    before.offset,
    'only the complete outer rewind admits the retained pure Light offset',
  )
  assert.throws(() => motion.snapshot(), /registration reserves ordinary reads/)
  group.source.rollbackComplete()
  group.source.discard()
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(registrationImage(f), before)
  f.world.backend.validate()
  const retry = runtimeRegistration(f)
  retry.apply()
  retry.publish()
  assert.deepEqual(registrationImage(f), before)
  let result: any
  commitRuntime(
    f.engine.prepareAdvance(58, (draft: any) => {
      result = motion.stageFrame(draft)
    }),
  )
  assert.equal(result.status, 'advanced')
})

test('runtime registration refuses mixed pending motion and foreign generation without stealing the genuine pending prefix', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  runtimeFinalizer(f)
  const motion = f.world.pcMotion,
    before = registrationImage(f)
  const registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration),
    generation = api.prepareAuthorityOriginalSourceRegistration({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    })
  try {
    const pending = f.prepare((draft: any) => {
      motion.stageBeginSegment([84164, 90220], draft)
    })
    assert.throws(() => motion.prepareRegistrationBinding(generation, f.npc), /quiescent motion/)
    pending.rollback()
    assert.deepEqual(registrationImage(f), before)
    assert.throws(
      () => motion.prepareRegistrationBinding({ ...generation }, f.npc),
      /genuine source restore generation/,
    )
    assert.throws(
      () => motion.prepareRegistrationBinding(new Proxy(generation, {}), f.npc),
      /genuine source restore generation/,
    )
    assert.deepEqual(registrationImage(f), before)
  } finally {
    generation.discard()
    references.discard()
    registration.rollback()
  }
})

test('runtime registration wrong beforeDerived order refuses without actor writes and prepared release remains retryable', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const before = registrationImage(f),
    registry = f.manager.entities,
    wrong = runtimeRegistration(f, { reversePrefix: true })
  assert.throws(() => wrong.apply(), /exact prepared order/)
  wrong.common.rollback()
  wrong.registration.rollback()
  wrong.source.rollbackComplete()
  wrong.source.discard()
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(registrationImage(f), before)
  const prepared = runtimeRegistration(f)
  prepared.discard()
  assert.deepEqual(registrationImage(f), before)
  const retry = runtimeRegistration(f)
  retry.apply()
  retry.publish()
  assert.deepEqual(registrationImage(f), before)
})

test('runtime genuine ordinary Run request phase and word survive same-allocation SourceWorld rebinding and the next native frame', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const driver = runtimeFinalizer(f),
    motion = f.world.pcMotion
  driver.begin(true)
  assert.equal(motion.snapshot().runRequested, true)
  assert.equal(motion.snapshot().locomotion.mode, 'run')
  assert.equal(driver.frame().status, 'advanced')
  const before = registrationImage(f),
    registry = f.manager.entities,
    group = runtimeRegistration(f)
  group.apply()
  group.publish()
  assert.equal(f.manager.entities === registry, false)
  assert.deepEqual(registrationImage(f), before)
  let result: any
  commitRuntime(
    f.engine.prepareAdvance(50, (draft: any) => {
      result = motion.stageFrame(draft)
    }),
  )
  assert.equal(result.status, 'advanced')
  const after = motion.snapshot()
  assert.equal(after.runRequested, true)
  assert.equal(after.locomotion.mode, 'run')
  assert.equal(after.locomotion.frame, 2)
  assert.equal(after.locomotion.dueGameMs, before.motion.locomotion.dueGameMs + 400)
  assert.equal(motion.sourceCurrentAid(f.player), (0x28000000 | (6 << 6) | (4 << 11) | (2 << 14)) >>> 0)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  f.world.backend.validate()
})

// Interaction services below are owned callbacks. These cases exercise genuine
// host/Script/Motion/Manager lifecycle; real retail validators and sockets are
// covered separately by authority-source-pc-approaches.test.cts.
function beginPendingHostUse(f: any, apply: (pending: any, actor: any) => any) {
  const host = composedServer(f),
    publications: { count: number } = { count: 0 }
  Object.assign(host, {
    world: { entityManager: f.manager },
    ground: { apply },
    publish() {
      publications.count++
    },
  })
  const originalPending = {
    targetId: f.npc.id,
    entity: f.npc,
    location: [f.npc.base.location.x, f.npc.base.location.y],
    signature: 'owned-lifecycle',
  }
  const ack = host.beginNativeMovement(
    { id: 71, type: 'Use' },
    [
      [84163, 90219],
      [84164, 90220],
    ],
    [84164, 90220],
    false,
    originalPending,
    'ground',
  )
  assert.equal(ack.ok, true, 'genuine host accepts the owned pending interaction')
  return { host, route: host.movement, originalPending, publications }
}
test('Server native pending Use executes exactly once after centered Stand and retires the accepted command', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  runtimeFinalizer(f)
  let calls = 0,
    host: any
  const started = beginPendingHostUse(f, (pending, actor) => {
    calls++
    assert.equal(actor === f.player, true)
    assert.equal(pending.entity === f.npc, true)
    assert.equal(host.movement, null)
    assert.equal(host.lastCommand.status, 'accepted')
    assert.equal(f.world.pcMotion.snapshot().locomotion.mode, null)
    assert.deepEqual(f.world.pcMotion.sourceOffset(f.player), [0, 0])
    return { result: { kind: 'ground', targetId: pending.targetId } }
  })
  host = started.host
  assert.equal(calls, 0)
  assert.equal(started.route.runRequested, false)
  assert.equal(Object.isFrozen(started.route.pendingUse), true)
  assert.equal(Object.isFrozen(started.route.pendingUse.location), true)
  assert.equal(Object.isFrozen(f.npc), false, 'retaining a pending action never freezes a pooled entity')
  started.originalPending.location[0]++
  assert.notDeepEqual(started.originalPending.location, started.route.pendingUse.location)
  reachHostCenter(f)
  assert.equal(calls, 0, 'even a centered frame cannot execute before genuine finish')
  host.completeNativeSegment(started.route)
  assert.equal(calls, 1)
  assert.deepEqual(host.lastCommand, {
    id: 71,
    type: 'use',
    targetId: f.npc.id,
    status: 'completed',
    result: { kind: 'ground', targetId: f.npc.id },
  })
  assert.throws(() => host.completeNativeSegment(started.route), /accepted command/)
  assert.equal(calls, 1)
  f.world.backend.validate()
})
test('Server native pending Use late finish failure restores route command and native state before retry', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const driver = runtimeFinalizer(f)
  let calls = 0
  const { host, route } = beginPendingHostUse(f, () => {
    calls++
    return { result: { kind: 'ground', targetId: f.npc.id } }
  })
  reachHostCenter(f)
  const before = hostScalar(f, host)
  driver.fault()
  assert.throws(() => host.completeNativeSegment(route), /late composed runtime fault/)
  assert.equal(calls, 0)
  assert.equal(host.movement === route, true)
  assert.deepEqual(hostScalar(f, host), before)
  driver.fault(false)
  host.completeNativeSegment(route)
  assert.equal(calls, 1)
  assert.equal(host.lastCommand.status, 'completed')
  assert.equal(host.movement, null)
  f.world.backend.validate()
})
test('Server native pending Use service refusal retains centered Stand without replaying or rolling motion back', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  runtimeFinalizer(f)
  let calls = 0
  const { host, route } = beginPendingHostUse(f, () => {
    calls++
    throw Error('owned action unavailable')
  })
  reachHostCenter(f)
  host.completeNativeSegment(route)
  assert.equal(calls, 1)
  assert.equal(host.movement, null)
  assert.equal(host.lastCommand.id, 71)
  assert.equal(host.lastCommand.status, 'interrupted')
  assert.equal(host.lastCommand.code, 'USE_UNAVAILABLE')
  assert.equal(f.world.pcMotion.snapshot().locomotion.mode, null)
  assert.deepEqual(f.world.pcMotion.sourceOffset(f.player), [0, 0])
  assert.throws(() => host.completeNativeSegment(route), /accepted command/)
  assert.equal(calls, 1)
  f.world.backend.validate()
})
test('Server native pending Use interruption retains its native offset and never dispatches the action', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const driver = runtimeFinalizer(f)
  let calls = 0
  const { host, route } = beginPendingHostUse(f, () => {
    calls++
    return { result: { kind: 'ground', targetId: f.npc.id } }
  })
  assert.equal(driver.frame().status, 'advanced')
  const offset = f.world.pcMotion.sourceOffset(f.player)
  assert.deepEqual(offset, [0, 6])
  assert.equal(host.interruptNativeMovement(route, 'BLOCKED', 'owned obstruction'), true)
  assert.equal(calls, 0)
  assert.equal(host.movement, null)
  assert.deepEqual(f.world.pcMotion.sourceOffset(f.player), offset)
  assert.deepEqual(host.lastCommand, {
    id: 71,
    type: 'use',
    targetId: f.npc.id,
    status: 'interrupted',
    code: 'BLOCKED',
    message: 'owned obstruction',
  })
  assert.equal(host.interruptNativeMovement(route, 'BLOCKED', 'retired'), false)
  assert.equal(calls, 0)
  f.world.backend.validate()
})
test('Server native pending Use survives genuine same-allocation SourceWorld registration', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const driver = runtimeFinalizer(f)
  let calls = 0
  const { host, route } = beginPendingHostUse(f, () => {
    calls++
    return { result: { kind: 'ground', targetId: f.npc.id } }
  })
  driver.frame()
  const before = hostScalar(f, host),
    group = runtimeRegistration(f)
  group.apply()
  group.publish()
  assert.equal(route.nativePendingUse.targetLease.isCurrent(), true)
  assert.equal(host.movement === route, true)
  assert.deepEqual(hostScalar(f, host), before)
  reachHostCenter(f)
  host.completeNativeSegment(route)
  assert.equal(calls, 1)
  assert.equal(host.lastCommand.status, 'completed')
  f.world.backend.validate()
})
test('Server native pending Use rejects a changed host epoch after finishing without invoking its retained service', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  runtimeFinalizer(f)
  let calls = 0
  const { host, route } = beginPendingHostUse(f, () => {
    calls++
    return { result: { kind: 'ground', targetId: f.npc.id } }
  })
  reachHostCenter(f)
  host.mapEpoch++
  host.completeNativeSegment(route)
  assert.equal(calls, 0)
  assert.equal(host.lastCommand.code, 'TARGET_CHANGED')
  assert.equal(host.lastCommand.status, 'interrupted')
  assert.equal(host.movement, null)
  assert.equal(f.world.pcMotion.snapshot().locomotion.mode, null)
  assert.deepEqual(f.world.pcMotion.sourceOffset(f.player), [0, 0])
  f.world.backend.validate()
})

test('idle checkpoint envelope is strict and trusted outer location mismatches release every source reservation', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const motion = f.world.pcMotion,
    saved = f.world.pcMotionCheckpointSnapshot(),
    before = motion.snapshot()
  let callbacks = 0
  const accessor = {
      version: 1,
      motion: saved.motion,
      get currentAid() {
        callbacks++
        return saved.currentAid
      },
    },
    wrong = {
      ...saved,
      motion: { ...saved.motion, location: [saved.motion.location[0] + 1, saved.motion.location[1]] },
    },
    context = (pcMotionSnapshot: any) => ({ pcMotionSnapshot, pcLocation: [...saved.motion.location] })
  for (const image of [
    null,
    { ...saved, extra: true },
    accessor,
    new Proxy(saved, {
      get() {
        callbacks++
        throw Error('unreached checkpoint proxy')
      },
    }),
  ]) {
    assert.throws(
      () => f.world.prepareRestore(null, context(image)),
      (error: any) => error.code === 'UNSUPPORTED_ORIGINAL_SPELL_WORLD',
    )
    assert.deepEqual(motion.snapshot(), before)
    f.world.backend.validate()
  }
  assert.equal(callbacks, 0)
  const restoredLocationMismatch = (error: any) =>
    error.code === 'UNSUPPORTED_ORIGINAL_SPELL_WORLD' && /restored location/.test(error.message)
  assert.throws(() => f.world.prepareRestore(null, context(wrong)), restoredLocationMismatch)
  assert.throws(
    () =>
      f.world.prepareRestore(null, {
        pcMotionSnapshot: saved,
        pcLocation: [saved.motion.location[0], saved.motion.location[1] + 1],
      }),
    restoredLocationMismatch,
  )
  assert.deepEqual(motion.snapshot(), before)
  assert.deepEqual(f.world.pcMotionCheckpointSnapshot(), saved)
  f.world.backend.validate()
})
test('idle checkpoint readers use captured Motion methods and default source refuses a runtime PC image', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const motion = f.world.pcMotion,
    saved = f.world.pcMotionCheckpointSnapshot()
  let shadow = 0
  Object.defineProperty(motion, 'idleCheckpointSnapshot', {
    configurable: true,
    get() {
      shadow++
      throw Error('own idle snapshot getter must be ignored')
    },
  })
  assert.deepEqual(f.world.pcMotionCheckpointSnapshot(), saved)
  assert.equal(shadow, 0)
  delete motion.idleCheckpointSnapshot
  const ordinary = await fixture(t)
  assert.equal(ordinary.world.pcMotionCheckpointSnapshot(), null)
  assert.throws(
    () => ordinary.world.prepareRestore(null, { pcMotionSnapshot: saved }),
    /default source world refuses a PC motion checkpoint/,
  )
  ordinary.world.backend.validate()
  f.world.backend.validate()
})

function idleGoalRow(
  bytes: Buffer,
  index: number,
  callback: number,
  yes: number,
  no = 0x90000000,
  params = [0, -1, -1],
) {
  const at = 32 + index * 32
  bytes.writeUInt32LE(callback, at)
  params.forEach((n, i) => bytes.writeInt32LE(n, at + 4 + i * 4))
  bytes.writeUInt32LE(no, at + 16)
  bytes.writeUInt32LE(yes, at + 24)
}
async function idleGoalContent() {
  const f = Buffer.alloc(512),
    o = Buffer.alloc(512)
  f.writeInt32LE(3)
  f.writeInt32LE(3, 4)
  f.writeInt32LE(1, 8)
  idleGoalRow(f, 0, 0x429b50, 2, 0x90000000, [0, 1, -1])
  idleGoalRow(f, 1, 0x429bc0, 3, 0x90000000, [0, 1, -1])
  idleGoalRow(f, 2, 0x4246c0, 0x7000001b, 0x90000000, [-1, -1, -1])
  o.writeInt32LE(3)
  o.writeInt32LE(4, 4)
  idleGoalRow(o, 0, 0x431320, 2)
  idleGoalRow(o, 1, 0x429f00, 0x90000000, 3, [11, -1, -1])
  idleGoalRow(o, 2, 0x429c80, 0x90000000, 0x90000000, [11, -1, -1])
  idleGoalRow(o, 14, 0x429cd0, 0, 0x90000000, [0, 11, 1])
  return api.loadOriginalSpellGoalContent(
    {
      format: 'openarcanum-original-spell-goals',
      version: 1,
      profile: 'original-item-spell-goals-v1',
      sources: {
        friendly: { path: 'owned/f.bin', sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0', sha256: hash(f) },
        ordinary: { path: 'owned/o.bin', sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0', sha256: hash(o) },
      },
    },
    {
      async readBytes(name: string) {
        return name === 'owned/f.bin' ? f : o
      },
    },
  )
}

// The merchant host is genuine and independently byte-backed, as in the
// default source capsule suite. Empty Runs/Casting never consult its items.
async function idleSpellServices(t: import('node:test').TestContext, f: any) {
  const merchant = await originalItemSpellWorld(
      { ...api, social: api.converter },
      { gold: false, nativeItems: false, bindings: false },
    ),
    spellList = ownedItemSpell150Source(),
    names = ownedItemSpell150Names(),
    files = new Map([
      ['owned/SpellList.mes', spellList],
      ['owned/MagicTech.mes', names],
    ]),
    content = await api.loadOriginalItemSpellContent(
      {
        format: 'openarcanum-original-item-spells',
        version: 1,
        profile: 'original-item-spell-150-v1',
        sources: {
          spellList: { path: 'owned/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: hash(spellList) },
          componentNames: { path: 'owned/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: hash(names) },
        },
      },
      {
        async readBytes(name: string) {
          return files.get(name)
        },
      },
    ),
    goals = await idleGoalContent(),
    runs = new api.Runs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      references: f.references,
      ownership: f.ownership,
      merchant: merchant.host,
      scripts: f.scripts,
      resources: f.resources,
      content,
    }),
    casting = new api.Casting({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      runs,
      references: f.references,
      content,
      goals,
      eyeCandy: f.eyeContent,
      backend: f.world.backend,
    })
  t.after(() => {
    casting.dispose()
    runs.dispose()
    goals.dispose()
    content.dispose()
    merchant.close()
  })
  return { runs, casting }
}
function idleImage(f: any, services: any) {
  return {
    pc: f.world.pcMotionCheckpointSnapshot(),
    words: f.world.snapshot(),
    references: f.references.snapshot(),
    resources: f.resources.snapshot(),
    scripts: f.scripts.snapshot(),
    runs: services.runs.snapshot(),
    casting: services.casting.snapshot(),
    lights: f.lights.snapshot(),
  }
}
function idleRestore(f: any, services: any, saved: any, late = false) {
  const oldEpoch = f.publicationEpoch.value,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    placement = api.preparePartyPlacement(
      [{ entity: f.player, destination: f.map, position: [...saved.pc.motion.location], sourceOffset: [0, 0] }],
      'validated-overlap',
      undefined,
      'restore',
    ),
    references = f.references.prepareRestore(saved.references, registry, f.mint(registration), registration),
    resources = f.resources.prepareRestore(saved.resources, saved.resources.clockMs),
    scripts = f.scripts.prepareRestore(saved.scripts),
    runs = services.runs.prepareRestore(saved.runs, { references, registry, resources }),
    rows = api.readAuthorityRuntimeReferenceCandidate(references.allocations, f.references, f.manager, registry),
    bindings = rows
      .filter((row: any) => row.row.active && row.actor)
      .map((row: any) => ({
        actor: row.actor,
        seed: f.seeds.capture(row.actor, { allocations: references.allocations, registry, registration }),
        initialRenderWord: f.lights.renderState.read(row.actor),
        mapId: row.actor.map.id,
        location:
          row.actor === f.player
            ? [...saved.pc.motion.location]
            : [row.actor.base.location.x, row.actor.base.location.y],
        offset: row.actor === f.player ? [0, 0] : [row.actor.base.offset.x, row.actor.base.offset.y],
      })),
    light = f.lights.preparePopulation({
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      bindings,
      operations: placement.movementOperations.map((move: any) => ({
        kind: 'move',
        actor: move.actor,
        mapId: move.to.map.id,
        location: move.to.location,
        offset: move.to.offset,
      })),
      restore: saved.lights,
    }),
    source = f.world.prepareRestore(saved.words, {
      resources,
      references,
      registry,
      registration,
      restoredEpoch: oldEpoch + 1,
      casting: services.casting,
      castingSnapshot: saved.casting,
      runs,
      pcMotionSnapshot: saved.pc,
      pcLocation: [...saved.pc.motion.location],
    }),
    fault = {
      preflightApply() {},
      apply() {
        throw Error('late idle source checkpoint fault')
      },
      preflightRollback() {},
      rollback() {},
      publish() {},
      discard() {},
    },
    common = api.prepareAuthorityWorldCommit([
      references,
      ...source.beforeDerived,
      light,
      ...source.participants,
      ...(late ? [fault] : []),
    ])
  return {
    source,
    registry,
    resources,
    placement,
    common,
    preflight() {
      placement.preflightApply()
      registration.preflight()
      resources.preflightApply()
      scripts.metadata.preflight(false)
      common.preflightApply()
    },
    apply() {
      placement.apply()
      registration.apply()
      resources.apply()
      f.scripts.restore(scripts)
      f.publicationEpoch.value = oldEpoch + 1
      common.apply()
    },
    publish() {
      resources.publish()
      scripts.transaction.flushEffects()
      assert.equal(scripts.transaction.publicationErrors.length, 0)
      registration.publish()
      common.publish()
      common.discard()
      source.discard()
      resources.discard()
    },
    undo() {
      resources.preflightRollback()
      scripts.transaction.preflightRollback()
      common.preflightRollback()
      common.rollback()
      source.discard()
      assert.throws(() => f.world.pcMotion.snapshot(), /reserves ordinary reads/)
      assert.throws(() => f.world.pcMotion.sourceOffset(f.player), /epoch|binding edge|registry|allocation|generation/)
      f.scripts.rollbackRestore(scripts)
      resources.rollback()
      registration.rollback()
      placement.rollback()
      f.publicationEpoch.value = oldEpoch
      assert.deepEqual(f.world.pcMotion.sourceOffset(f.player), [0, 0])
      assert.throws(() => f.world.pcMotion.snapshot(), /reserves ordinary reads/)
      source.rollbackComplete()
      source.discard()
      resources.discard()
      f.world.backend.validate()
    },
  }
}
function moveIdleCheckpointActor(f: any) {
  const driver = runtimeFinalizer(f)
  driver.begin()
  reachHostCenter(f)
  commitRuntime(
    f.prepare((draft: any) => {
      f.world.pcMotion.stageFinishSegment(draft)
    }),
  )
  assert.deepEqual(f.world.pcMotion.sourceOffset(f.player), [0, 0])
  assert.equal(f.world.pcMotion.snapshot().locomotion.mode, null)
}
test('centered idle Source checkpoint installs the retained owners before genuine derived Light in a NEW Resource generation', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const services = await idleSpellServices(t, f),
    saved = idleImage(f, services),
    motion = f.world.pcMotion,
    oldRegistry = f.manager.entities,
    oldLease = f.manager.captureEntityAllocation(f.player),
    beforeEpoch = api.readAuthorityResourceRevision(f.resources).split('/')[0]
  moveIdleCheckpointActor(f)
  assert.notDeepEqual(motion.snapshot().location, saved.pc.motion.location)
  const p = idleRestore(f, services, saved)
  assert.equal(p.source.beforeDerived.length, 3)
  assert.equal(p.source.participants.length, 4)
  assert.throws(() => motion.snapshot(), /reserves ordinary reads/)
  p.preflight()
  p.apply()
  assert.throws(() => motion.snapshot(), /reserves ordinary reads/)
  p.publish()
  assert.equal(f.world.pcMotion === motion, true)
  assert.equal(oldLease.isCurrent(), true)
  assert.equal(f.manager.entities === oldRegistry, false)
  assert.equal(Number(api.readAuthorityResourceRevision(f.resources).split('/')[0]), Number(beforeEpoch) + 1)
  assert.deepEqual(f.world.pcMotionCheckpointSnapshot(), saved.pc)
  assert.deepEqual(f.world.snapshot(), saved.words)
  assert.deepEqual([f.player.base.location.x, f.player.base.location.y], saved.pc.motion.location)
  assert.deepEqual(services.runs.snapshot(), saved.runs)
  assert.deepEqual(services.casting.snapshot(), saved.casting)
  f.world.backend.validate()
  moveIdleCheckpointActor(f)
  assert.notDeepEqual(
    motion.snapshot().location,
    saved.pc.motion.location,
    'same retained owner accepts a new genuine segment after publication',
  )
})
test('late idle Source checkpoint failure rewinds physical state epoch and bindings only after the genuine outer rewind then retries', async t => {
  const f = await fixture(t, 0, true)
  await f.load()
  const services = await idleSpellServices(t, f),
    saved = idleImage(f, services)
  moveIdleCheckpointActor(f)
  const before = idleImage(f, services),
    oldRegistry = f.manager.entities,
    epoch = api.readAuthorityResourceRevision(f.resources).split('/')[0],
    p = idleRestore(f, services, saved, true)
  p.preflight()
  assert.throws(() => p.apply(), /late idle source checkpoint fault/)
  p.undo()
  assert.equal(f.manager.entities === oldRegistry, true)
  assert.equal(api.readAuthorityResourceRevision(f.resources).split('/')[0], epoch)
  assert.deepEqual(f.world.pcMotionCheckpointSnapshot(), before.pc)
  assert.deepEqual(f.world.snapshot(), before.words)
  assert.deepEqual([f.player.base.location.x, f.player.base.location.y], before.pc.motion.location)
  const retry = idleRestore(f, services, saved)
  retry.preflight()
  retry.apply()
  retry.publish()
  assert.deepEqual(f.world.pcMotionCheckpointSnapshot(), saved.pc)
  f.world.backend.validate()
})

export type {}

// Independent authored native ART vectors, not copied retail frame payloads.
function authoredServerDriftMotions(): readonly (readonly (readonly [number, number])[])[] {
  const xs = [5, 4, 4, 4, 4, 4, 4, 4, 4, 5],
    ys = [3, 2, 2, 2, 2, 2, 2, 2, 2, 3]
  return Array.from({ length: 8 }, (_, rotation) =>
    Array.from({ length: 10 }, (_, frame): readonly [number, number] => {
      const x = xs[frame]!,
        y = ys[frame]!
      return (
        [
          [0, -3],
          [x, -y],
          [6, 0],
          [x, y],
          [0, 3],
          [-x, y],
          [-6, 0],
          [-x, -y],
        ] as const
      )[rotation]!
    }),
  )
}
test('Server replans a genuine odd clip center drift with original pending Use lease and atomic route rollback', async t => {
  const f = await fixture(t, 0, true, true)
  await f.load()
  const driver = runtimeFinalizer(f),
    host = composedServer(f),
    points = Array.from({ length: 33 }, (_, index) => [84163, 90219 - index]),
    goal = points.at(-1)!,
    publications = { count: 0 }
  Object.assign(host, {
    world: { entityManager: f.manager },
    publish() {
      publications.count++
    },
  })
  const pending = {
    targetId: f.npc.id,
    entity: f.npc,
    location: [f.npc.base.location.x, f.npc.base.location.y],
    signature: 'owned-drift-lifecycle',
  }
  const ack = host.beginNativeMovement({ id: 91, type: 'use' }, points, goal, false, pending, 'original-conversation')
  assert.equal(ack.ok, true, 'actual Server accepts immutable native route metadata and captures its target lease')
  const original = host.movement,
    originalPath = JSON.stringify(original.path),
    pendingPointer = original.pendingUse,
    context = original.nativePendingUse
  assert.equal(context.manager === f.manager && context.map === f.map, true, 'actual defining Manager and map captured')
  assert.equal(context.targetLease.isCurrent(), true)
  assert.equal(original.pendingUse.entity === f.npc, true)
  let drift = false,
    frames = 0
  for (; frames < 640; frames++) {
    let result: any
    commitRuntime(
      f.engine.prepareAdvance(frames === 0 ? 0 : 58, (draft: any) => {
        result = f.world.pcMotion.stageFrame(draft)
      }),
    )
    assert.equal(result.status, 'advanced', 'real due ART frame advances through actual common Source owners')
    await new Promise<void>(resolve => setImmediate(resolve))
    if (!result.segmentCompleted) continue
    const route = host.movement,
      current = [f.player.base.location.x, f.player.base.location.y],
      next = route.path[route.index + 1]
    if (current[0] === next[0] && current[1] === next[1]) {
      host.completeNativeSegment(route)
      continue
    }
    drift = true
    assert.equal(route === original, true, 'first residual drift still belongs to the original accepted command')
    const before = hostScalar(f, host),
      oldIndex = route.index,
      goalTile = f.map.getTile(goal[0], goal[1])
    goalTile.blocked = true
    try {
      assert.equal(
        host.replanNativePcRoute(route, current) === null,
        true,
        'real bounded planner reports a genuinely blocked original goal',
      )
    } finally {
      goalTile.blocked = false
    }
    assert.deepEqual(hostScalar(f, host), before, 'read-only failed search does not install a route or motion')
    driver.fault()
    assert.throws(() => host.completeNativeSegment(route), /late composed runtime fault/)
    assert.equal(host.movement === route, true, 'late common fault restores exact prior route')
    assert.deepEqual(
      hostScalar(f, host),
      before,
      'replacement cursor and genuine Motion/Aid/Light/Reference/clock rewind together',
    )
    assert.equal(context.targetLease.isCurrent(), true, 'genuine retained target allocation survives rollback')
    driver.fault(false)
    host.completeNativeSegment(route)
    const replacement = host.movement
    assert.equal(replacement !== route, true, 'actual completed-center drift installs a fresh immutable route')
    assert.equal(replacement.index, 0)
    assert.deepEqual(replacement.path[0], current)
    assert.deepEqual(replacement.path.at(-1), goal)
    assert.equal(Object.isFrozen(replacement.path) && replacement.path.every(Object.isFrozen), true)
    assert.equal(Object.isExtensible(replacement), false)
    assert.equal(replacement.pendingUse === pendingPointer, true, 'same pending Use object survives replan')
    assert.equal(replacement.nativePendingUse === context, true, 'same private target lease context survives replan')
    assert.equal(replacement.commandId, original.commandId)
    assert.equal(replacement.startedAt, original.startedAt)
    assert.equal(replacement.durationMs, original.durationMs)
    assert.equal(replacement.runRequested, false)
    assert.equal(replacement.pendingUseKind, 'original-conversation')
    assert.equal(route.index, oldIndex)
    assert.equal(JSON.stringify(route.path), originalPath, 'original immutable route is not rewritten')
    assert.equal(host.lastCommand.id, 91)
    assert.equal(host.lastCommand.type, 'use')
    assert.equal(host.lastCommand.targetId, f.npc.id)
    assert.equal(host.lastCommand.status, 'accepted')
    assert.equal(
      f.world.pcMotion.snapshot().segmentCompleted,
      false,
      'same common commit genuinely continues from the completed center',
    )
    assert.equal(host.worldFault === null && f.engine.failure === null, true)
    f.world.backend.validate()
    break
  }
  assert.equal(drift, true, 'bounded genuine native clip produces the replan-triggering center drift')
  assert.equal(frames < 640, true)
  assert.equal(publications.count, 1, 'only initial command publication was requested')
  // This composed test stops before the distant goal/action. Full Server
  // bootstrap, public approach authorization and successful Use are separate.
})
