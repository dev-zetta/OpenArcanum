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
        "export * from './server/authority/AuthorityOriginalNpcMotion'",
        "export * from './server/authority/AuthorityOriginalCurrentAid'",
        "export {readAuthorityOriginalNpcPlanningOwners} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as ScriptEngine} from './shared/scripting/ScriptEngine'",
        "export {default as Ai,captureAuthorityAiPlanningOffsets,assertAuthorityAiPlanningOffsets} from './server/authority/AuthorityAi'",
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
async function fixture(t: import('node:test').TestContext, badPalette = false, planner = false, standing = false) {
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

const npcExpected = (f: any) => ({
  manager: f.manager,
  map: f.map,
  player: f.player,
  actor: f.lukan,
  scripts: f.scripts,
  resources: f.resources,
  references: f.references,
  inputs: f.box.inputs,
})
const aidExpected = (f: any) => ({
  manager: f.manager,
  map: f.map,
  player: f.player,
  scripts: f.scripts,
  resources: f.resources,
  content: f.lightContent,
})
const routeExpected = (f: any) => ({
  manager: f.manager,
  maps: f.maps,
  map: f.map,
  player: f.player,
  actor: f.lukan,
  motion: f.box.motion,
  inputs: f.box.inputs,
  scripts: f.scripts,
  resources: f.resources,
  references: f.references,
  ownership: f.ownership,
  social: f.social,
  catalog: f.source.value,
})
function descriptorUndo(object: object, key: PropertyKey) {
  const before = Object.getOwnPropertyDescriptor(object, key)
  return () => {
    if (before) Object.defineProperty(object, key, before)
    else Reflect.deleteProperty(object, key)
  }
}

test('private NPC and CurrentAid supplements use genuine identities and no public word or offset dispatcher', async t => {
  const f = await fixture(t, false, true, true),
    bound = await f.bind(),
    owners = api.readAuthorityOriginalNpcPlanningOwners(bound.world, routeExpected(f))
  assert.equal(owners.npcMotion === bound.motion, true)
  assert.equal(owners.pcMotion, null)
  assert.equal(owners.pcInputs, null)
  assert.equal(owners.currentAidContent === f.lightContent, true)
  let calls = 0,
    retained: any,
    cap: any,
    words: any
  const undoOffset = descriptorUndo(bound.motion, 'sourceOffset'),
    undoWord = descriptorUndo(bound.motion, 'readCurrentAid')
  Object.defineProperty(bound.motion, 'sourceOffset', {
    configurable: true,
    value() {
      calls++
      throw Error('public offset must not run')
    },
  })
  Object.defineProperty(bound.motion, 'readCurrentAid', {
    configurable: true,
    value() {
      calls++
      throw Error('public word must not run')
    },
  })
  try {
    const tx = f.prepare((draft: any) => {
      retained = draft
      cap = api.captureAuthorityOriginalNpcMotionPlanningState(bound.motion, npcExpected(f), draft)
      words = api.captureAuthorityOriginalCurrentAidPlanningState(owners.currentAid, aidExpected(f), draft)
      assert.equal(cap.row.actor.deref() === f.lukan, true)
      assert.deepEqual(cap.row.offset, [0, 0])
      assert.equal(cap.row.currentAid, 0x28103010)
      assert.equal(
        words.rows.some((row: any) => row.actor.deref() === f.lukan),
        false,
        'NPC delegate is not a reconstructed Source word',
      )
      assert.equal(
        words.rows.some((row: any) => row.actor.deref() === f.player),
        true,
      )
      assert.equal(Object.isFrozen(cap) && Object.isFrozen(cap.row) && Object.isFrozen(cap.row.offset), true)
      api.assertAuthorityOriginalNpcMotionPlanningState(cap, bound.motion, draft, 'pre-motion')
      api.assertAuthorityOriginalCurrentAidPlanningState(words, owners.currentAid, draft, 'pre-motion')
      assert.throws(() =>
        api.assertAuthorityOriginalNpcMotionPlanningState({ ...cap }, bound.motion, draft, 'pre-motion'),
      )
      assert.throws(
        () =>
          api.captureAuthorityOriginalNpcMotionPlanningState(bound.motion, { ...npcExpected(f), inputs: {} }, draft),
        /another supplier tuple/,
      )
    })
    tx.rollback()
    api.assertAuthorityOriginalNpcMotionPlanningState(cap, bound.motion, retained, 'outer-undo')
    api.assertAuthorityOriginalCurrentAidPlanningState(words, owners.currentAid, retained, 'outer-undo')
    assert.throws(
      () => api.captureAuthorityOriginalNpcMotionPlanningState(bound.motion, npcExpected(f), retained),
      /genuine active draft/,
    )
    cap.dispose()
    cap.dispose()
    words.dispose()
    words.dispose()
    assert.throws(
      () => api.assertAuthorityOriginalNpcMotionPlanningState(cap, bound.motion, retained, 'pre-motion'),
      /foreign or expired/,
    )
    assert.equal(calls, 0)
  } finally {
    undoWord()
    undoOffset()
    cap?.dispose()
    words?.dispose()
  }
})

test('genuine NPC staging is reviewed before Motion and only actual full undo restores its private planning baseline', async t => {
  const f = await fixture(t, false, true, true),
    { motion } = await f.bind()
  driver(f)
  const original = f.engine.host.prepareFinalizedWorld,
    beforeWord = motion.sourceCurrentAid(f.lukan),
    beforePose = motion.sourcePose(),
    beforeClock = f.engine.clockMs
  let cap: any,
    retained: any,
    observed = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const common = original(draft)
    return api.prepareAuthorityWorldCommit([
      common,
      {
        preflightApply() {
          api.assertAuthorityOriginalNpcMotionPlanningState(cap, motion, draft, 'pre-motion')
        },
        apply() {
          observed = true
          assert.throws(
            () => api.assertAuthorityOriginalNpcMotionPlanningState(cap, motion, draft, 'pre-motion'),
            /private prefix changed/,
          )
          assert.throws(
            () => api.assertAuthorityOriginalNpcMotionPlanningState(cap, motion, draft, 'outer-undo'),
            /private prefix changed|not fully rewound/,
          )
          throw Error('late genuine offset planning failure')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      },
    ])
  }
  try {
    const tx = f.prepare((draft: any) => {
      retained = draft
      cap = api.captureAuthorityOriginalNpcMotionPlanningState(motion, npcExpected(f), draft)
      motion.stageBeginSegment([84168, 90220], draft, true)
      api.assertAuthorityOriginalNpcMotionPlanningState(cap, motion, draft, 'pre-motion')
    })
    assert.throws(() => tx.commit(), /late genuine offset planning failure/)
    assert.equal(observed, true)
    api.assertAuthorityOriginalNpcMotionPlanningState(cap, motion, retained, 'outer-undo')
    assert.equal(motion.sourceCurrentAid(f.lukan), beforeWord)
    assert.deepEqual(motion.sourcePose(), beforePose)
    assert.equal(f.engine.clockMs, beforeClock)
    cap.dispose()
    f.engine.host.prepareFinalizedWorld = original
    commit(f.prepare((draft: any) => motion.stageBeginSegment([84168, 90220], draft, true)))
  } finally {
    cap?.dispose()
    f.engine.host.prepareFinalizedWorld = original
  }
})

test('CurrentAid raw recipe rejects late original source descriptor drift and accessors without invoking them', async t => {
  const f = await fixture(t, false, true, true),
    bound = await f.bind(),
    owners = api.readAuthorityOriginalNpcPlanningOwners(bound.world, routeExpected(f))
  let cap: any,
    calls = 0
  try {
    const tx = f.prepare((draft: any) => {
      cap = api.captureAuthorityOriginalCurrentAidPlanningState(owners.currentAid, aidExpected(f), draft)
      const visual = f.player.visual.classes.current,
        restore = descriptorUndo(visual, 'rawId')
      try {
        Object.defineProperty(visual, 'rawId', {
          configurable: true,
          get() {
            calls++
            return 0x28002000
          },
        })
        assert.throws(
          () => api.assertAuthorityOriginalCurrentAidPlanningState(cap, owners.currentAid, draft, 'pre-motion'),
          /Raw planning DATA|descriptor/,
        )
        assert.throws(
          () => api.captureAuthorityOriginalCurrentAidPlanningState(owners.currentAid, aidExpected(f), draft),
          /admitted AID source descriptor changed/,
        )
      } finally {
        restore()
      }
      assert.equal(calls, 0)
      api.assertAuthorityOriginalCurrentAidPlanningState(cap, owners.currentAid, draft, 'pre-motion')
      cap.dispose()
    })
    tx.rollback()
    assert.equal(calls, 0)
  } finally {
    cap?.dispose()
  }
})

test('foreign Engine and disposed genuine owners cannot mint or retain private planning child proofs', async t => {
  const f = await fixture(t, false, true, true),
    { motion, world } = await f.bind(),
    foreign = new api.ScriptEngine({
      host: {
        getObject() {
          throw Error('no host query')
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
      resolver: {
        contentIdentity: 'owned-foreign-planning',
        resolve() {
          return null
        },
      },
    })
  let cap: any, draftRef: any
  try {
    const other = foreign.prepareDraft((draft: any) => {
      assert.throws(
        () => api.captureAuthorityOriginalNpcMotionPlanningState(motion, npcExpected(f), draft),
        /genuine active draft/,
      )
    })
    other.rollback()
    const tx = f.prepare((draft: any) => {
      draftRef = draft
      cap = api.captureAuthorityOriginalNpcMotionPlanningState(motion, npcExpected(f), draft)
    })
    tx.rollback()
    world.dispose()
    assert.throws(
      () => api.assertAuthorityOriginalNpcMotionPlanningState(cap, motion, draftRef, 'outer-undo'),
      /foreign or expired/,
    )
    cap.dispose()
    cap.dispose()
    assert.throws(
      () => api.captureAuthorityOriginalNpcMotionPlanningState(motion, npcExpected(f), draftRef),
      /disposed/,
    )
  } finally {
    foreign.dispose()
    cap?.dispose()
  }
})

function aiOwner(f: any, managed = false) {
  const definitions = managed
    ? [
        {
          objectId: f.lukan.sourcePath,
          policy: 'original-follow-v1',
          home: [f.lukan.base.location.x, f.lukan.base.location.y],
          label: 'Owned follower image',
          locomotion: {
            semantics: 'reviewed-ordinary-critter-v1',
            bodyType: 0,
            speed: 30,
            clips: {
              walk: api.readOriginalNpcMotionClip(f.box.content, 'walk'),
              run: api.readOriginalNpcMotionClip(f.box.content, 'run'),
            },
          },
          commandRange: 4,
          stepGameMs: 80,
          thinkGameMs: 80,
          switchMargin: 0,
          minCommitGameMs: 0,
        },
      ]
    : []
  return new api.Ai(f.map, null, new Map(), undefined, undefined, new Map(), undefined, definitions, {
    nearProbe() {
      throw Error('unreached AI Near supplier')
    },
  })
}
test('actual AI owner projects ordered genuine actor joins and distinguishes missing from present zero offset', async t => {
  const f = await fixture(t, false, true, true)
  await f.bind()
  const absent = aiOwner(f),
    managed = aiOwner(f, true),
    actors = Object.freeze([new WeakRef(f.lukan), new WeakRef(f.player)])
  let empty: any, live: any
  try {
    empty = api.captureAuthorityAiPlanningOffsets(absent, f.map, actors)
    live = api.captureAuthorityAiPlanningOffsets(managed, f.map, actors)
    assert.deepEqual(
      empty.rows.map((row: any) => row.offset),
      [null, null],
    )
    assert.deepEqual(
      live.rows.map((row: any) => row.offset),
      [[0, 0], null],
    )
    assert.equal(live.rows[0].actor.deref() === f.lukan, true)
    assert.equal(live.rows[0].currentAid, null)
    api.assertAuthorityAiPlanningOffsets(live, managed, f.map)
    assert.throws(() => api.assertAuthorityAiPlanningOffsets(live, absent, f.map), /foreign or expired/)
    assert.throws(() => api.assertAuthorityAiPlanningOffsets({ ...live }, managed, f.map), /foreign or expired/)
    assert.throws(() => api.captureAuthorityAiPlanningOffsets(managed, {}, actors), /another or disposed/)
    assert.throws(() => api.captureAuthorityAiPlanningOffsets(managed, f.map, [actors[0], actors[0]]), /unique actor/)
  } finally {
    empty?.dispose()
    live?.dispose()
    managed.dispose()
    absent.dispose()
  }
})
test('AI raw image refuses changed current graph and replaced lookup/getter providers with zero callback invocation', async t => {
  const f = await fixture(t, false, true, true)
  await f.bind()
  const owner = aiOwner(f, true),
    actors = [new WeakRef(f.lukan)],
    cap = api.captureAuthorityAiPlanningOffsets(owner, f.map, actors)
  let calls = 0
  try {
    const brain = owner.agents.get(f.lukan.sourcePath).brain,
      old = brain.originalFollow,
      offset = old.locomotion.screenOffset
    old.locomotion.screenOffset = [1, 2]
    assert.throws(() => api.assertAuthorityAiPlanningOffsets(cap, owner, f.map), /raw DATA|Raw planning DATA/)
    old.locomotion.screenOffset = offset
    api.assertAuthorityAiPlanningOffsets(cap, owner, f.map)
    const restore = descriptorUndo(brain, 'originalFollow')
    try {
      Object.defineProperty(brain, 'originalFollow', {
        configurable: true,
        get() {
          calls++
          return old
        },
      })
      assert.throws(() => api.assertAuthorityAiPlanningOffsets(cap, owner, f.map), /Raw planning DATA/)
      assert.throws(() => api.captureAuthorityAiPlanningOffsets(owner, f.map, actors), /accessor refused/)
    } finally {
      restore()
    }
    const undoGet = descriptorUndo(owner.agents, 'get')
    try {
      Object.defineProperty(owner.agents, 'get', {
        configurable: true,
        value() {
          calls++
          return undefined
        },
      })
      assert.throws(() => api.assertAuthorityAiPlanningOffsets(cap, owner, f.map), /Raw planning DATA/)
      assert.throws(
        () => api.captureAuthorityAiPlanningOffsets(owner, f.map, actors),
        /actual ordinary AI agent Map required/,
      )
    } finally {
      undoGet()
    }
    assert.equal(calls, 0)
    api.assertAuthorityAiPlanningOffsets(cap, owner, f.map)
    owner.dispose()
    assert.throws(() => api.assertAuthorityAiPlanningOffsets(cap, owner, f.map), /foreign or expired/)
    cap.dispose()
    cap.dispose()
  } finally {
    cap.dispose()
    owner.dispose()
  }
})
test('retained disposed AI image does not keep its genuine owner alive', {
  skip: typeof global.gc !== 'function',
}, async t => {
  const f = await fixture(t, false, true, true)
  await f.bind()
  function closed() {
    const owner = aiOwner(f),
      cap = api.captureAuthorityAiPlanningOffsets(owner, f.map, [new WeakRef(f.lukan)]),
      weak = new WeakRef(owner)
    owner.dispose()
    return { cap, weak }
  }
  const held = closed()
  let collected = false
  try {
    for (let i = 0; i < 20; i++) {
      await new Promise<void>(resolve => setImmediate(resolve))
      global.gc!()
      await new Promise<void>(resolve => setImmediate(resolve))
      if (!held.weak.deref()) {
        collected = true
        break
      }
    }
    assert.equal(collected, true, 'image factories and reservations hold only weak owner roots')
  } finally {
    held.cap.dispose()
  }
})
