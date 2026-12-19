// SPDX-License-Identifier: GPL-3.0-or-later
// Real AssetLoader filesystem reads plus genuine native-byte Source bindings.
// Independently encoded palette1 ART and native source MOB/PRO; no retail payload or Server/goal acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcMotionWorld } =
  require('./fixtures/original-npc-motion-world.cts') as import('./fixtures/original-npc-motion-world.cts').OriginalNpcMotionWorldFixtures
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
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded,assertAuthorityOriginalNpcRouteCastingGoalPolicy} from './server/authority/AuthorityOriginalSpellWorld'",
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
  standingFps = 6,
) {
  const cleanup: (() => unknown)[] = [],
    box: any = {},
    f = await createOriginalNpcMotionWorld(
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
  const files = new Map<string, Buffer>(),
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
    ...(standing ? [['standing', standingFps, 'a'] as const] : []),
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
  assert.equal(tx.publicationErrors.length, 0, 'one healthy common source publication required')
}
function driver(f: any) {
  let fault = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const motion = f.box.world.prepareNpcMotionFinalizedWorld(draft)
    const overlay = f.lights.hasOverlayLightOperations(draft)
    if (!motion && !overlay) return undefined
    // A blocked frame still owns a genuine draft/common receipt. It performs no
    // pose/word/light write and releases through this no-op common participant.
    if (motion && !overlay && motion.movementOperations.length === 0) return api.prepareAuthorityWorldCommit([motion])
    const reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
      light = f.population(reference, draft, motion?.lightOperations ?? []),
      participants = [...(motion ? [motion] : []), reference, light]
    if (fault)
      participants.push({
        preflightApply() {},
        apply() {
          throw Error('late joined NPC frame fault')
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
    begin() {
      commit(f.prepare((draft: any) => f.box.motion.stageBeginSegment([84168, 90220], draft, true)))
    },
    frame(elapsed = 0) {
      let result: any
      commit(
        f.engine.prepareAdvance(elapsed, (draft: any) => {
          result = f.box.motion.stageFrame(draft)
        }),
      )
      return result
    },
  }
}

test('genuine native Lukan content authenticates palette1 raw ART and rejects a palette0 declaration or copied capability', async t => {
  const f = await fixture(t),
    content = await f.load(),
    walk = api.readOriginalNpcMotionClip(content, 'walk'),
    run = api.readOriginalNpcMotionClip(content, 'run')
  assert.deepEqual(
    [content.prototypeId, content.sourceAid, content.palette, walk.rawFps, run.rawFps, walk.motions.length],
    [17106, 0x28103010, 1, 17, 20, 8],
  )
  assert.deepEqual(run.motions[4][1], [0, 6])
  assert.equal(Object.isFrozen(run.motions[4][1]), true)
  assert.equal(f.lukan.visual.classes.current.rawId, 0x28103010)
  assert.equal(f.lukan.visual.classes.current.variant, 1)
  assert.throws(() => api.readOriginalNpcMotionClip({ ...content }, 'run'), /foreign|disposed/)
  const foreign = await fixture(t)
  assert.throws(() => api.assertOriginalNpcMotionContentBindings(content, foreign.options), /another source world/)
  const wrong = await fixture(t, true)
  await assert.rejects(wrong.load(), /canonical source-palette stage paths/)
})
test('genuine NPC common Run frame drives the exact CurrentAid and Editor readers without changing loader Visual or offset', async t => {
  const f = await fixture(t),
    { motion, world } = await f.bind(),
    d = driver(f),
    raw = f.lukan.visual.classes.current.rawId,
    ray = { parent: f.player, target: f.lukan, targetLocation: { low: 0, high: 0 } }
  assert.equal(world.npcMotion === motion, true)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), raw)
  assert.deepEqual(world.npcMotionCheckpointSnapshot().location, [84167, 90219])
  const beforeMotion = motion.snapshot(),
    beforeRay = api.authoritySpellRayAllows(f.admission, ray),
    peek = () => api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan),
    offset = () => api.NpcMotion.prototype.sourceOffset.call(motion, f.lukan)
  assert.equal(beforeRay, true)
  assert.equal(peek(), raw)
  assert.deepEqual(offset(), [0, 0])
  const pending = f.prepare((draft: any) => motion.stageBeginSegment([84168, 90220], draft, true))
  assert.throws(() => api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), /completed common commit/)
  // Editor geometry deliberately uses captured committed word/offset peeks.
  // It neither observes the uncommitted intent nor takes ordinary Aid's read.
  assert.equal(peek(), raw)
  assert.deepEqual(offset(), [0, 0])
  assert.equal(api.authoritySpellRayAllows(f.admission, ray), beforeRay)
  pending.commit()
  assert.throws(() => api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), /completed common commit/)
  assert.equal(peek(), 0x28102190)
  assert.deepEqual(offset(), [0, 0])
  assert.equal(api.authoritySpellRayAllows(f.admission, ray), beforeRay)
  pending.preflightRollback()
  pending.rollback()
  assert.deepEqual(motion.snapshot(), beforeMotion)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), raw)
  assert.equal(peek(), raw)
  assert.deepEqual(offset(), [0, 0])
  assert.equal(api.authoritySpellRayAllows(f.admission, ray), beforeRay)
  const retry = f.prepare((draft: any) => motion.stageBeginSegment([84168, 90220], draft, true))
  assert.throws(() => api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), /completed common commit/)
  commit(retry)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28102190)
  assert.equal(peek(), 0x28102190)
  assert.deepEqual(offset(), [0, 0])
  assert.equal(api.authoritySpellRayAllows(f.admission, ray), beforeRay)
  assert.equal(d.frame().status, 'advanced')
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28106190)
  assert.deepEqual(api.NpcMotion.prototype.sourceOffset.call(motion, f.lukan), [0, 6])
  let calls = 0
  motion.sourceCurrentAid = () => {
    calls++
    throw Error('own AID shadow')
  }
  motion.sourceOffset = () => {
    calls++
    return [999, 999]
  }
  assert.equal(api.authoritySpellRayAllows(f.admission, ray), true)
  assert.equal(calls, 0)
  delete motion.sourceCurrentAid
  delete motion.sourceOffset
  assert.equal(f.lukan.visual.classes.current.rawId, raw)
  assert.deepEqual([f.lukan.base.offset.x, f.lukan.base.offset.y], [0, 0])
  assert.equal(motion.sourcePose().animation.mode, 'run')
  assert.equal(motion.sourcePose().animation.frame, 1)
  assert.throws(() => world.npcMotionCheckpointSnapshot(), /centered idle/)
})
test('SourceWorld refuses a different genuine same-world input owner before binding the NPC lifetime', async t => {
  const f = await fixture(t),
    { motion } = await f.bind(),
    otherInputs = new api.NpcInputs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      catalog: f.source.value,
      groundSources: f.sources,
      actorIds: [f.lukan.sourcePath],
    }),
    { currentAid: _aid, modifiers: _modifiers, overlayPool: _pool, ...worldOptions } = f.backendOptions,
    otherWorld = new api.SourceWorld({
      ...worldOptions,
      references: f.references,
      progression: f.progression,
      campaign: f.campaign,
      content: f.content,
      epoch: () => 1,
    })
  t.after(() => {
    otherWorld.dispose()
    otherInputs.dispose()
  })
  assert.throws(() => otherWorld.bindNpcMotion(motion, otherInputs, f.lukan), /input owner/)
  assert.equal(otherWorld.npcMotion, null, 'failed pair grants no lifetime ownership')
  assert.equal(f.box.world.npcMotion === motion, true, 'the genuine source owner retains the original input lifetime')
  assert.equal(
    api.readAuthorityOriginalNpcMotionInputs(otherInputs, f.lukan).weight,
    0,
    'the refused independent owner remains usable',
  )
})
test('native route pairing retains the actual Editor across pending Motion and rejects every foreign supplier', async t => {
  const f = await fixture(t),
    { motion, inputs, world } = await f.bind(),
    expected = {
      manager: f.manager,
      maps: f.maps,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      references: f.references,
      ownership: f.ownership,
      social: f.social,
      catalog: f.source.value,
      actor: f.lukan,
      motion,
      inputs,
    },
    editor = api.readAuthorityOriginalNpcRouteEditor(world, expected)
  assert.equal(editor === f.backendOptions.admission, true)
  api.assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded(world, expected)
  assert.throws(
    () => api.assertAuthorityOriginalNpcRouteCastingGoalPolicy(world, expected),
    /actual Source casting policy is not bound/,
  )
  for (const field of Object.keys(expected)) {
    // Actor selection reaches the actual row policy before tuple comparison.
    const rejection =
      field === 'actor'
        ? {
            code: 'UNSUPPORTED_ORIGINAL_SPELL_WORLD',
            message: 'Original source spell world: rotation requires the genuine realtime Editor NPC world',
          }
        : /another source world or motion\/input owner/
    assert.throws(() => api.readAuthorityOriginalNpcRouteEditor(world, { ...expected, [field]: {} }), rejection, field)
    assert.throws(
      () => api.assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded(world, { ...expected, [field]: {} }),
      rejection,
      field,
    )
  }
  world.readNpcRouteEditor = () => {
    throw Error('uncaptured replacement must never be invoked')
  }
  driver(f)
  commit(
    f.prepare((draft: any) => {
      motion.stageBeginSegment([84168, 90220], draft, true)
      assert.equal(
        api.readAuthorityOriginalNpcRouteEditor(world, expected) === editor,
        true,
        'identity-only pairing must not read quarantined motion inputs',
      )
      api.assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded(world, expected)
    }),
  )
  assert.equal(api.readAuthorityOriginalNpcRouteEditor(world, expected) === editor, true)
  assert.throws(() => api.readAuthorityOriginalNpcRouteEditor(Object.create(api.SourceWorld.prototype), expected))
  world.dispose()
  assert.throws(() => api.readAuthorityOriginalNpcRouteEditor(world, expected), /disposed/)
})
test('late joined NPC frame rollback preserves word clock Light and pose, then retries and finishes only at the actual center', async t => {
  const f = await fixture(t),
    { motion, world } = await f.bind(),
    d = driver(f)
  d.begin()
  const before = motion.snapshot(),
    word = api.readAuthorityOriginalCurrentAid(f.aid, f.lukan),
    light = f.lights.snapshot(),
    clock = f.engine.clockMs,
    position = [f.lukan.base.location.x, f.lukan.base.location.y]
  d.fault()
  const failed = f.engine.prepareAdvance(0, (draft: any) => {
    motion.stageFrame(draft)
  })
  assert.throws(() => failed.commit(), /late joined NPC frame fault/)
  failed.rollback()
  assert.deepEqual(motion.snapshot(), before)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
  assert.equal(f.engine.clockMs, clock)
  assert.deepEqual(f.lights.snapshot(), light)
  assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], position)
  d.fault(false)
  assert.equal(d.frame().status, 'advanced')
  assert.throws(() => f.prepare((draft: any) => motion.stageFinishSegment(draft)), /target-center completion/)
  // The exact raw-frame engine, not a host teleport, reaches every crossing.
  for (let i = 0; i < 32 && !motion.snapshot().segmentCompleted; i++) assert.equal(d.frame(100).status, 'advanced')
  assert.equal(motion.snapshot().segmentCompleted, true)
  commit(f.prepare((draft: any) => motion.stageFinishSegment(draft)))
  assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], [84168, 90220])
  assert.deepEqual(motion.sourceOffset(f.lukan), [0, 0])
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28102010)
  assert.equal(motion.sourcePose().animation, null)
  const image = world.npcMotionCheckpointSnapshot()
  assert.deepEqual(image.location, [84168, 90220])
  assert.equal(image.currentAid, 0x28102010)
  let getters = 0
  assert.throws(
    () =>
      api.readOriginalNpcMotionIdleCheckpoint({
        ...image,
        get currentAid() {
          getters++
          return image.currentAid
        },
      }),
    /DATA/,
  )
  assert.equal(getters, 0)
})
test('read-only social publication retains source flag Sets and the same NPC Inputs owner admits the next Run frame', async t => {
  const f = await fixture(t),
    { motion, inputs } = await f.bind(),
    before = api.readAuthorityOriginalNpcMotionInputs(inputs, f.lukan),
    socialBefore = f.social.snapshot(),
    npcFlags = f.lukan.npc.flags._set,
    critterFlags = f.lukan.critter.flags._set
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.Social.prototype.currentInterlocutor.call(f.social, f.lukan.sourcePath, draft), null)
    }),
  )
  assert.deepEqual(f.social.snapshot(), socialBefore)
  assert.equal(
    f.lukan.npc.flags._set === npcFlags,
    true,
    'unchanged NPC flags retain their backing Set through social publication',
  )
  assert.equal(
    f.lukan.critter.flags._set === critterFlags,
    true,
    'unchanged Critter flags retain their backing Set through social publication',
  )
  assert.deepEqual(api.readAuthorityOriginalNpcMotionInputs(inputs, f.lukan), before)
  const d = driver(f)
  d.begin()
  assert.equal(d.frame().status, 'advanced')
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28106190)
  assert.deepEqual(motion.sourceOffset(f.lukan), [0, 6])
})

function relocateSourceActor(f: any, actor: any, location: readonly [number, number]) {
  const placement = api.preparePartyPlacement([
      { entity: actor, destination: f.map, position: [...location], sourceOffset: [0, 0] },
    ]),
    reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
    operations = placement.movementOperations.map((move: any) => ({
      kind: 'move',
      actor: move.actor,
      mapId: move.to.map.id,
      location: move.to.location,
      offset: move.to.offset,
    })),
    light = f.population(reference, undefined, operations),
    common = api.prepareAuthorityWorldCommit([{ ...placement, publish() {}, discard() {} }, reference, light])
  common.preflightApply()
  common.apply()
  common.publish()
  common.discard()
}
test('blocked genuine NPC crossing retires its zero-overlay common prefix without phase debt loss and retries after a real blocker move', async t => {
  const f = await fixture(t),
    { motion } = await f.bind(),
    d = driver(f),
    blocker = f.sogg,
    original = [blocker.base.location.x, blocker.base.location.y] as const
  relocateSourceActor(f, blocker, [84168, 90220])
  d.begin()
  let blocked = false
  for (let i = 0; i < 32; i++) {
    const before = motion.snapshot(),
      light = f.lights.snapshot(),
      revision = f.references.allocationRevision(),
      word = api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan),
      result = d.frame(i === 0 ? 0 : 100)
    if (result.status === 'blocked') {
      blocked = true
      assert.deepEqual(motion.snapshot(), before)
      assert.deepEqual(f.lights.snapshot(), light)
      assert.equal(f.references.allocationRevision(), revision, 'no-op frame needs no new reference population')
      assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), word)
      break
    }
    assert.equal(result.status, 'advanced')
  }
  assert.equal(blocked, true, 'actual registered NPC blocks the reached source crossing')
  const before = motion.snapshot()
  relocateSourceActor(f, blocker, original)
  assert.equal(d.frame().status, 'advanced')
  assert.equal(motion.snapshot().revision, before.revision + 1)
  assert.equal(motion.snapshot().locomotion.dueGameMs > before.locomotion.dueGameMs, true)
})

test('fresh planner reservation joins real NPC begin and physical Run frames through CurrentAid References and Light publication', async t => {
  const f = await fixture(t, false, true),
    { motion, inputs } = await f.bind(),
    d = driver(f),
    planner = new api.PlannerInputs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      actor: f.lukan,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      inputs,
      catalog: f.source.value,
      groundSources: f.sources,
    })
  t.after(() => planner.dispose())
  const start = [f.lukan.base.location.x, f.lukan.base.location.y]
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.readAuthorityOriginalNpcPlannerInputs(planner, draft).fireResistance, 3)
      motion.stageBeginSegment([84168, 90220], draft, true)
    }),
  )
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28102190)
  let frame: any
  commit(
    f.engine.prepareAdvance(0, (draft: any) => {
      api.readAuthorityOriginalNpcPlannerInputs(planner, draft)
      frame = motion.stageFrame(draft)
    }),
  )
  assert.equal(frame.status, 'advanced')
  assert.deepEqual(motion.sourceOffset(f.lukan), [0, 6])
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28106190)
  for (let i = 0; i < 32 && !motion.snapshot().segmentCompleted; i++) {
    commit(
      f.engine.prepareAdvance(100, (draft: any) => {
        assert.equal(api.readAuthorityOriginalNpcPlannerInputs(planner, draft).fireResistance, 3)
        frame = motion.stageFrame(draft)
      }),
    )
    assert.equal(frame.status, 'advanced')
  }
  assert.equal(motion.snapshot().segmentCompleted, true)
  commit(
    f.prepare((draft: any) => {
      api.readAuthorityOriginalNpcPlannerInputs(planner, draft)
      motion.stageFinishSegment(draft)
    }),
  )
  assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], [84168, 90220])
  assert.equal(start[0] !== f.lukan.base.location.x || start[1] !== f.lukan.base.location.y, true)
  assert.deepEqual(motion.sourceOffset(f.lukan), [0, 0])
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28102010)
  assert.equal(
    api.readAuthorityOriginalNpcPlannerInputs(planner).fireResistance,
    3,
    'source values survive real pose changes and passive revoked-draft reviews',
  )
  // A later EXTRA source-field change still refuses the same genuine joined
  // preparation. It does not grant a route or bypass the Motion finalizer.
  const armor = f.ownership
      .ownedEntries(f.lukan.sourcePath)
      .map((row: any) => f.ownership.itemView(row.id).entity)
      .find((row: any) => row.base.type === 'Armor'),
    part = armor.armor.resistanceAdjustment,
    before = Object.getOwnPropertyDescriptor(part, 'fire'),
    snapshot = motion.snapshot(),
    failed = f.prepare((draft: any) => {
      api.readAuthorityOriginalNpcPlannerInputs(planner, draft)
      motion.stageBeginSegment([84169, 90221], draft, true)
    })
  Object.defineProperty(part, 'fire', { value: 4, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => failed.commit(), /source DATA edge changed/)
  } finally {
    if (before) Object.defineProperty(part, 'fire', before)
    else Reflect.deleteProperty(part, 'fire')
  }
  assert.deepEqual(motion.snapshot(), snapshot)
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(planner).fireResistance, 3)
})
test('planner preparation refuses native invLocation drift before any later physical segment applies', async t => {
  const f = await fixture(t, false, true),
    { motion, inputs } = await f.bind()
  driver(f)
  const planner = new api.PlannerInputs({
    manager: f.manager,
    map: f.map,
    player: f.player,
    actor: f.lukan,
    scripts: f.scripts,
    resources: f.resources,
    ownership: f.ownership,
    inputs,
    catalog: f.source.value,
    groundSources: f.sources,
  })
  t.after(() => planner.dispose())
  const armor = f.ownership
      .ownedEntries(f.lukan.sourcePath)
      .map((row: any) => f.ownership.itemView(row.id).entity)
      .find((row: any) => row.base.type === 'Armor'),
    item = armor.item,
    before = Object.getOwnPropertyDescriptor(item, 'invLocation'),
    snapshot = motion.snapshot(),
    tx = f.prepare((draft: any) => {
      api.readAuthorityOriginalNpcPlannerInputs(planner, draft)
      motion.stageBeginSegment([84168, 90220], draft, true)
    })
  Object.defineProperty(item, 'invLocation', { value: 1007, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => tx.commit(), /source|inventory|item|metadata|identity|planner/i)
  } finally {
    if (before) Object.defineProperty(item, 'invLocation', before)
    else Reflect.deleteProperty(item, 'invLocation')
  }
  assert.deepEqual(motion.snapshot(), snapshot)
  assert.equal(armor.item.invLocation, 1006)
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(planner).equipment[6].itemId, armor.sourcePath)
})

test('centered native rotation requires byte-backed Standing proof only when a write is reached', async t => {
  const f = await fixture(t),
    { motion, world } = await f.bind()
  driver(f)
  const before = motion.snapshot(),
    raw = api.readAuthorityOriginalCurrentAid(f.aid, f.lukan)
  let result: any
  commit(
    f.prepare((draft: any) => {
      result = world.stageNpcRotationStep(6, draft)
      assert.equal(f.lights.hasOverlayLightOperations(draft), false)
    }),
  )
  assert.deepEqual([result.status, result.nativeReturn, result.currentAid], ['at-target', 0, raw])
  assert.deepEqual(motion.snapshot(), before)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        world.stageNpcRotationStep(7, draft)
      }),
    /Standing rotation proof/,
  )
  assert.deepEqual(motion.snapshot(), before)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), raw)
  commit(
    f.prepare((draft: any) => {
      motion.stageBeginSegment([84168, 90220], draft, true)
    }),
  )
  assert.equal(
    motion.snapshot().locomotion.mode,
    'run',
    'absence of optional Standing evidence does not disable existing genuine Run',
  )
})
test('pickup Standing timing reads its original ART rate independently of Walk and Run', async t => {
  const f = await fixture(t, false, false, true),
    { content } = await f.bind()
  const timing = api.readOriginalNpcMotionStandingTiming(content, 0x28100010)
  assert.deepEqual(
    timing,
    { rawFps: 6, frameIntervalMs: 166 },
    'native1000/6 truncates; Walk17 and Run20 do not supply Standing timing',
  )
  assert.equal(Object.isFrozen(timing), true)
  assert.deepEqual(
    api.readOriginalNpcMotionStandingTiming(content, 0x28103810),
    timing,
    'rotation does not change the Standing source rate',
  )
  assert.throws(() => api.readOriginalNpcMotionStandingTiming({ ...content }, 0x28100010), /foreign|disposed/)
  assert.throws(() => api.readOriginalNpcMotionStandingTiming(content, 0x28104010), /idle Standing word/)
  content.dispose()
  assert.throws(() => api.readOriginalNpcMotionStandingTiming(content, 0x28100010), /foreign|disposed/)
})
test('pickup Standing timing requires raw Standing evidence instead of an invented fallback', async t => {
  const f = await fixture(t),
    { content } = await f.bind()
  assert.throws(() => api.readOriginalNpcMotionStandingTiming(content, 0x28100010), /Standing rotation proof/)
})
test('pickup Standing timing preserves the native zero quotient above1000FPS', async t => {
  const f = await fixture(t, false, false, true, 1001),
    { content } = await f.bind()
  assert.deepEqual(
    api.readOriginalNpcMotionStandingTiming(content, 0x28103010),
    { rawFps: 1001, frameIntervalMs: 0 },
    'minimum scheduling is a later common-controller operation',
  )
})
test('genuine Source rotation stages one octant per dispatched callback and completes on the next unchanged callback', async t => {
  const f = await fixture(t, false, false, true),
    { motion, world, content } = await f.bind()
  driver(f)
  const before = motion.snapshot(),
    location = [f.lukan.base.location.x, f.lukan.base.location.y],
    supplier = f.lukan.visual.classes.current.rawId,
    words: number[] = [],
    returns: number[] = [],
    clocks: number[] = []
  assert.throws(() => api.assertOriginalNpcMotionStandingWord({ ...content }, 0x28100010), /foreign|disposed/)
  assert.throws(() => api.assertOriginalNpcMotionStandingWord(content, 0x28104010), /idle Standing word/)
  for (const elapsed of [0, 30, 30]) {
    commit(
      f.engine.prepareAdvance(elapsed, (draft: any) => {
        const result = world.stageNpcRotationStep(0, draft)
        words.push(result.currentAid)
        returns.push(result.nativeReturn)
        clocks.push(draft.gameClockMs())
        assert.equal(f.lights.hasOverlayLightOperations(draft), result.status === 'written')
        assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan, draft), result.currentAid)
      }),
    )
  }
  assert.deepEqual(words, [0x28103810, 0x28100010, 0x28100010])
  assert.deepEqual(returns, [1, 1, 0])
  assert.deepEqual(
    clocks,
    [0, 240, 480],
    'ScriptEngine scales explicit elapsed30 by8; this test does not claim an autonomous goal timer',
  )
  assert.equal(
    motion.snapshot().revision,
    before.revision + 2,
    'final equal callback has no private word/revision write',
  )
  assert.deepEqual([f.lukan.base.location.x, f.lukan.base.location.y], location)
  assert.deepEqual(motion.sourceOffset(f.lukan), [0, 0])
  assert.equal(f.lukan.visual.classes.current.rawId, supplier, 'native supplier Visual is immutable')
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28100010)
  assert.equal(
    api.authoritySpellRayAllows(f.admission, {
      parent: f.player,
      target: f.lukan,
      targetLocation: { low: 0, high: 0 },
    }),
    true,
    'genuine Editor query remains bound to the same current owner',
  )
  // At exact negative half-turn0→4 the native signed difference chooses+1.
  let half: any
  commit(
    f.engine.prepareAdvance(30, (draft: any) => {
      half = world.stageNpcRotationStep(4, draft)
    }),
  )
  assert.deepEqual([half.nativeReturn, half.currentAid], [1, 0x28100810])
})
test('Source rotation captures genuine owner methods and refuses forged World/draft or active/retained-offset states', async t => {
  const f = await fixture(t, false, false, true),
    { motion, world } = await f.bind()
  const d = driver(f),
    stage = api.SourceWorld.prototype.stageNpcRotationStep
  assert.throws(() => stage.call(Object.create(api.SourceWorld.prototype), 7, {}), TypeError)
  let reads = 0
  assert.throws(
    () =>
      stage.call(world, 7, {
        get guard() {
          reads++
          throw Error('unreached fake draft getter')
        },
      }),
    /draft|invocation|genuine/i,
  )
  assert.equal(reads, 0)
  motion.stageRotationStep = () => {
    throw Error('unreached own rotation shadow')
  }
  motion.hasRotationDraftOperations = () => false
  commit(
    f.prepare((draft: any) => {
      stage.call(world, 7, draft)
    }),
  )
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28103810)
  d.begin()
  const active = motion.snapshot()
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        stage.call(world, 0, draft)
      }),
    /centered idle/,
  )
  assert.deepEqual(motion.snapshot(), active)
  assert.equal(d.frame().status, 'advanced')
  commit(
    f.prepare((draft: any) => {
      motion.stageInterrupt(draft)
    }),
  )
  const retained = motion.snapshot()
  assert.equal(
    retained.locomotion.screenOffset.some((v: number) => v !== 0),
    true,
  )
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        stage.call(world, 0, draft)
      }),
    /centered idle/,
  )
  assert.deepEqual(motion.snapshot(), retained)
})
test('one-octant common publication is atomic with real CurrentAid References and Light rollback then retry', async t => {
  const f = await fixture(t, false, false, true),
    { motion, world } = await f.bind(),
    d = driver(f),
    before = motion.snapshot(),
    raw = api.readAuthorityOriginalCurrentAid(f.aid, f.lukan),
    lights = JSON.stringify(f.lights.snapshot())
  d.fault()
  const tx = f.prepare((draft: any) => {
    world.stageNpcRotationStep(2, draft)
  })
  assert.throws(() => tx.commit(), /late joined NPC frame fault/)
  assert.deepEqual(motion.snapshot(), before)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), raw)
  assert.equal(JSON.stringify(f.lights.snapshot()), lights)
  d.fault(false)
  let result: any
  commit(
    f.prepare((draft: any) => {
      result = world.stageNpcRotationStep(2, draft)
    }),
  )
  assert.deepEqual(
    [result.nativeReturn, result.currentAid],
    [1, 0x28102810],
    'positive half-turn6→2 chooses decrease to5',
  )
  assert.equal(motion.snapshot().revision, before.revision + 1)
  assert.deepEqual(motion.sourceOffset(f.lukan), [0, 0])
})

test('successful rotation common receipt keeps discard idempotent after genuine World disposal and refuses all stale phases', async t => {
  const f = await fixture(t, false, false, true),
    { world } = await f.bind()
  driver(f)
  const prepare = api.SourceWorld.prototype.prepareNpcMotionFinalizedWorld
  let captured: any
  world.prepareNpcMotionFinalizedWorld = (draft: any) => {
    const receipt = prepare.call(world, draft)
    if (receipt) captured = receipt
    return receipt
  }
  commit(
    f.prepare((draft: any) => {
      world.stageNpcRotationStep(7, draft)
    }),
  )
  assert.equal(
    Boolean(captured),
    true,
    'capture the actual common World rotation wrapper, not a manufactured participant',
  )
  captured.discard()
  captured.discard()
  world.dispose()
  assert.doesNotThrow(() => captured.discard(), 'terminal release must not dereference its now-disposed World')
  assert.doesNotThrow(() => captured.discard(), 'repeated terminal discard remains inert')
  for (const operation of ['preflightApply', 'apply', 'preflightRollback', 'rollback', 'publish'])
    assert.throws(
      () => captured[operation](),
      /NPC rotation receipt is terminal/,
      'no stale operation revives the released receipt',
    )
})

test('retarget rotation preserves a completed native Walk or Run frame deadline and accepted offset', async t => {
  for (const running of [false, true]) {
    const f = await fixture(t),
      { motion, world } = await f.bind(),
      d = driver(f)
    commit(
      f.prepare((draft: any) => {
        motion.stageBeginSegment([84168, 90220], draft, running)
      }),
    )
    for (let i = 0; i < 32 && !motion.snapshot().segmentCompleted; i++)
      assert.equal(d.frame(i === 0 ? 0 : 100).status, 'advanced')
    const before = motion.snapshot(),
      raw = api.readAuthorityOriginalCurrentAid(f.aid, f.lukan)
    assert.equal(before.segmentCompleted, true)
    assert.equal(
      before.locomotion.frame > 0 && before.locomotion.screenOffset.some((v: number) => v !== 0),
      true,
      'real frame motion leaves both frameN and center overshoot to preserve',
    )
    let result: any
    commit(
      f.prepare((draft: any) => {
        result = world.stageNpcRotationStep(0, draft)
      }),
    )
    const after = motion.snapshot()
    assert.deepEqual([result.nativeReturn, result.currentAid], [1, ((raw & ~0x3800) | (3 << 11)) >>> 0])
    assert.deepEqual(
      [
        after.locomotion.mode,
        after.locomotion.frame,
        after.locomotion.dueGameMs,
        after.locomotion.screenOffset,
        after.segmentCompleted,
        after.runRequested,
      ],
      [
        before.locomotion.mode,
        before.locomotion.frame,
        before.locomotion.dueGameMs,
        before.locomotion.screenOffset,
        true,
        running,
      ],
    )
    assert.deepEqual(after.location, before.location)
    assert.equal(after.revision, before.revision + 1)
    assert.throws(
      () => motion.idleCheckpointSnapshot(),
      /centered idle/,
      'turning must not silently stand or center a completed gait',
    )
    assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), result.currentAid)
  }
})

test('native rotation cleanup reaches the exact target and retains gait frame offset and deadline, including equal return1', async t => {
  const f = await fixture(t),
    { motion, world } = await f.bind(),
    d = driver(f)
  d.begin()
  for (let i = 0; i < 32 && !motion.snapshot().segmentCompleted; i++)
    assert.equal(d.frame(i === 0 ? 0 : 100).status, 'advanced')
  const before = motion.snapshot(),
    raw = api.readAuthorityOriginalCurrentAid(f.aid, f.lukan)
  let changed: any, equal: any
  commit(
    f.prepare((draft: any) => {
      changed = world.stageNpcRotationCleanup(0, draft)
    }),
  )
  const after = motion.snapshot()
  assert.deepEqual(
    [changed.nativeReturn, changed.currentAid],
    [1, (raw & ~0x3800) >>> 0],
    'cleanup turns directly from4 to0 in one write',
  )
  assert.deepEqual(
    [
      after.locomotion.frame,
      after.locomotion.mode,
      after.locomotion.dueGameMs,
      after.locomotion.screenOffset,
      after.location,
    ],
    [before.locomotion.frame, 'run', before.locomotion.dueGameMs, before.locomotion.screenOffset, before.location],
  )
  commit(
    f.prepare((draft: any) => {
      equal = world.stageNpcRotationCleanup(0, draft)
      assert.equal(f.lights.hasOverlayLightOperations(draft), false)
    }),
  )
  assert.deepEqual([equal.status, equal.nativeReturn, equal.currentAid], ['at-target', 1, changed.currentAid])
  assert.deepEqual(motion.snapshot(), after, 'equal cleanup does not write frame, deadline, pose or revision')
})
