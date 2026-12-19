// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine CurrentAid→Motion registry tests with the existing native-byte Source fixture.
// Independently encoded palette1 ART; no second-owner admission, Server or goal acceptance.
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
        "export * from './server/authority/AuthorityOriginalCurrentAid'",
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
      sourcefile: 'source-current-aid-motion-registry-tests.ts',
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
  const createMotion = async () => {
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
      motionOptions = {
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
      },
      motion = (box.motion = new api.NpcMotion(motionOptions))
    capture.finish(f.map.id)
    return { content, inputs, motion, motionOptions }
  }
  return { ...f, loader, capture, reader, document, files, options, load, createMotion, box }
}

const planningBindings = (f: any) => ({
  manager: f.manager,
  map: f.map,
  player: f.player,
  scripts: f.scripts,
  resources: f.resources,
  content: f.lightContent,
})

test('genuine NPC delegates dispatch by actor identity through captured Motion methods and reject same-actor duplicates', async t => {
  const f = await fixture(t),
    { motion, motionOptions } = await f.createMotion(),
    pc = api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    target = api.readAuthorityOriginalCurrentAid(f.aid, f.npc)
  assert.throws(
    () => api.readAuthorityOriginalCurrentAid(f.aid, f.lukan),
    /captured controlled source parent or selected source target/,
  )
  api.bindAuthorityOriginalNpcMotionAid(f.aid, motion, f.lukan, f.references)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28103010)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28103010)
  assert.equal(
    api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    pc,
    'controlled PC retains its own captured source word',
  )
  assert.equal(
    api.peekAuthorityOriginalCurrentAid(f.aid, f.npc),
    target,
    'selected Salve target retains its own captured source word',
  )
  assert.throws(
    () => api.readAuthorityOriginalCurrentAid(f.aid, f.sogg),
    /captured controlled source parent or selected source target/,
  )
  assert.throws(
    () => api.bindAuthorityOriginalNpcMotionAid(f.aid, motion, f.sogg, f.references),
    /another source world/,
  )
  const readDescriptor = Object.getOwnPropertyDescriptor(motion, 'readCurrentAid'),
    peekDescriptor = Object.getOwnPropertyDescriptor(motion, 'peekCurrentAid')
  Object.defineProperty(motion, 'readCurrentAid', {
    configurable: true,
    value() {
      throw Error('replaceable public read must not run')
    },
  })
  Object.defineProperty(motion, 'peekCurrentAid', {
    configurable: true,
    value() {
      throw Error('replaceable public peek must not run')
    },
  })
  try {
    assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28103010)
    assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28103010)
  } finally {
    if (readDescriptor) Object.defineProperty(motion, 'readCurrentAid', readDescriptor)
    else Reflect.deleteProperty(motion, 'readCurrentAid')
    if (peekDescriptor) Object.defineProperty(motion, 'peekCurrentAid', peekDescriptor)
    else Reflect.deleteProperty(motion, 'peekCurrentAid')
  }
  assert.throws(
    () => api.bindAuthorityOriginalNpcMotionAid(f.aid, motion, f.lukan, f.references),
    /already bound for this actor/,
  )
  const conflicting = new api.NpcMotion(motionOptions)
  try {
    assert.throws(
      () => api.bindAuthorityOriginalNpcMotionAid(f.aid, conflicting, f.lukan, f.references),
      /already bound for this actor/,
    )
  } finally {
    conflicting.dispose()
  }
  assert.equal(
    api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan),
    0x28103010,
    'rejected enrollments leave the genuine delegate intact',
  )
})

test('genuine planning proof is invalidated by first Motion enrollment and a fresh proof sees the new private root', async t => {
  const f = await fixture(t),
    { motion } = await f.createMotion(),
    expected = planningBindings(f)
  let old: any, fresh: any
  const tx = f.prepare((draft: any) => {
    old = api.captureAuthorityOriginalCurrentAidPlanningState(f.aid, expected, draft)
    try {
      assert.doesNotThrow(() => api.assertAuthorityOriginalCurrentAidPlanningState(old, f.aid, draft, 'pre-motion'))
      api.bindAuthorityOriginalNpcMotionAid(f.aid, motion, f.lukan, f.references)
      assert.throws(
        () => api.assertAuthorityOriginalCurrentAidPlanningState(old, f.aid, draft, 'pre-motion'),
        /planning AID private prefix changed/,
      )
      fresh = api.captureAuthorityOriginalCurrentAidPlanningState(f.aid, expected, draft)
      assert.doesNotThrow(() => api.assertAuthorityOriginalCurrentAidPlanningState(fresh, f.aid, draft, 'pre-motion'))
      assert.throws(
        () => api.bindAuthorityOriginalNpcMotionAid(f.aid, motion, f.lukan, f.references),
        /already bound for this actor/,
      )
      assert.doesNotThrow(
        () => api.assertAuthorityOriginalCurrentAidPlanningState(fresh, f.aid, draft, 'pre-motion'),
        'refused duplicate preserves the committed planning root',
      )
    } finally {
      old?.dispose()
      fresh?.dispose()
    }
  })
  tx.rollback()
  assert.equal(
    api.readAuthorityOriginalCurrentAid(f.aid, f.lukan),
    0x28103010,
    'startup enrollment survives disposal of an unrelated prepared draft',
  )
})

test('genuine Motion disposal revokes its registered reads and CurrentAid disposal revokes planning proofs and baseline reads', async t => {
  const f = await fixture(t),
    { motion } = await f.createMotion(),
    pc = api.readAuthorityOriginalCurrentAid(f.aid, f.player)
  api.bindAuthorityOriginalNpcMotionAid(f.aid, motion, f.lukan, f.references)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), 0x28103010)
  motion.dispose()
  f.box.motion = null
  assert.throws(() => api.readAuthorityOriginalCurrentAid(f.aid, f.lukan), /disposed/)
  assert.throws(() => api.peekAuthorityOriginalCurrentAid(f.aid, f.lukan), /disposed/)
  assert.equal(
    api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    pc,
    'retiring the NPC owner does not select it for the controlled PC',
  )
  let cap: any
  const tx = f.prepare((draft: any) => {
    cap = api.captureAuthorityOriginalCurrentAidPlanningState(f.aid, planningBindings(f), draft)
    assert.doesNotThrow(() => api.assertAuthorityOriginalCurrentAidPlanningState(cap, f.aid, draft, 'pre-motion'))
    f.aid.dispose()
    assert.throws(
      () => api.assertAuthorityOriginalCurrentAidPlanningState(cap, f.aid, draft, 'pre-motion'),
      /foreign or expired planning AID state/,
    )
    cap.dispose()
  })
  tx.rollback()
  assert.throws(() => api.readAuthorityOriginalCurrentAid(f.aid, f.player), /disposed/)
  assert.throws(() => api.peekAuthorityOriginalCurrentAid(f.aid, f.npc), /disposed/)
})

test('genuine ordinary artwork proof cannot stand in for a selected Native supplement or call its supplied roles', async t => {
  const f = await fixture(t)
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  const tx = f.prepare((draft: any) => {
    const ordinary = api.captureAuthorityOriginalCurrentAidPlanningState(f.aid, planningBindings(f), draft)
    try {
      assert.throws(
        () =>
          api.assertAuthorityOriginalCurrentAidAttackPlanningState(
            ordinary,
            f.aid,
            supplier,
            supplier,
            draft,
            'pre-motion',
          ),
        /foreign or expired Native artwork/,
      )
      assert.throws(
        () =>
          api.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(
            ordinary,
            f.aid,
            supplier,
            supplier,
            draft,
          ),
        /foreign Native artwork undo supplement/,
      )
      assert.equal(api.readAuthorityOriginalCurrentAidPlanningCaptureCount(f.aid), 1)
      assert.throws(
        () => api.captureAuthorityOriginalCurrentAidAttackPlanningState(f.aid, supplier, supplier, draft),
        /private|brand|member|receiver|Native/i,
      )
      assert.doesNotThrow(() =>
        api.assertAuthorityOriginalCurrentAidPlanningState(ordinary, f.aid, draft, 'pre-motion'),
      )
      assert.equal(calls, 0)
    } finally {
      ordinary.dispose()
    }
  })
  tx.rollback()
})
