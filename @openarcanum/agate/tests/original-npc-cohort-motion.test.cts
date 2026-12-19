// SPDX-License-Identifier: GPL-3.0-or-later
// Generic Human + HalfOgre Motion/content owner fixture.
// Independently encoded native-byte PRO/MOB and ART; no multi-actor World/agenda acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcCohortMotionWorld } =
  require('./fixtures/original-npc-cohort-motion-world.cts') as import('./fixtures/original-npc-cohort-motion-world.cts').OriginalNpcCohortMotionWorldFixtures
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
        "export {default as EditorAdmission,bindAuthorityOriginalEditorNpcMotion,readAuthorityOriginalEditorSpeechFacing,captureAuthorityEditorNpcPlanningSupplement,assertAuthorityEditorNpcPlanningSupplement} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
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
      sourcefile: 'source-npc-cohort-motion-tests.ts',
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
async function fixture(t: import('node:test').TestContext) {
  const cleanup: (() => unknown)[] = [],
    motions = new Map<any, any>(),
    contents: any[] = [],
    readers: any[] = [],
    f = await createOriginalNpcCohortMotionWorld(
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
        sourceOffset: actor => motions.get(actor)?.sourceOffset(actor) ?? null,
      },
    ),
    root = path.resolve(__dirname, '../../..'),
    parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'npc-cohort-motion-')),
    prior = Reflect.get(globalThis, 'AGate'),
    files = new Map<string, Buffer>(),
    loader = new api.AssetLoader()
  let inputs: any
  Reflect.set(globalThis, 'AGate', {
    getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)),
  })
  t.after(async () => {
    for (const owner of motions.values()) owner.dispose()
    motions.clear()
    inputs?.dispose()
    for (const c of contents) c.dispose()
    for (const r of readers) r.dispose()
    for (const close of cleanup.reverse()) await close()
    await fs.rm(directory, { recursive: true, force: true })
    if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', prior)
  })
  f.manager.gameEngine.assetLoader = loader
  const put = (name: string, value: Uint8Array | string) => {
      const raw = Buffer.from(value)
      files.set(name, raw)
      return { path: name, sha256: hash(raw) }
    },
    missing = Buffer.alloc(332)
  missing.writeUInt32LE(0x37e1, 8)
  missing.writeUInt32LE(0x237e1, 32)
  const missingArt = { ...put('source/OriginalNpcMotion/missing.dat', missing), sourceEntry: 'art/missing.dat' },
    actors = [f.lukan, f.henchman],
    rows: any[] = []
  for (const actor of actors) {
    const human = actor === f.lukan,
      palette = human ? 1 : 0,
      resourceRoot = human ? 'Critter/Human/Male/Villager/None/Unarmed' : 'Critter/HalfOgre/Male/Leather/None/Unarmed',
      family = human ? 'hmmv1xa' : 'hgmlaxa',
      clips: any = {}
    for (const [gait, fps, code] of [
      ['walk', 17, 'b'],
      ['run', 20, 'g'],
      ['standing', 6, 'a'],
    ] as const) {
      const resource = resourceRoot + '/' + (gait === 'walk' ? 'Walk' : gait === 'run' ? 'Run' : 'Stand'),
        sourceEntry = 'art/critter/' + (human ? 'hmm/' : 'hgm/') + family + code + '.ART',
        raw = gait === 'standing' ? art(fps, 1, 0) : art(fps),
        built = buildArtAtlases(raw, sourceEntry, resource)
      clips[gait] = {
        source: { ...put('source/OriginalNpcMotion/' + family + code + '.ART', raw), sourceEntry },
        meta: put('Gfx/2D/' + resource + '/Meta.json', JSON.stringify(built.meta)),
        stages: built.sheets
          .filter(s => s.paletteSlot === palette)
          .map(s => ({
            rotation: directions.indexOf(s.direction),
            stage: put(
              'Gfx/2D/' + resource + '/' + palette + '/' + s.direction + '/Stage.json',
              JSON.stringify(s.stage),
            ),
            texture: put('Gfx/2D/' + resource + '/' + palette + '/' + s.direction + '/Sprite.png', s.png),
          })),
      }
    }
    const owner = f.lightContent.owners.find((row: any) => row.sourcePath === actor.sourcePath)
    rows.push({
      actorId: actor.sourcePath,
      sourceSha256: owner.envelope.record.sourceSha256,
      prototypeSha256: owner.envelope.prototype.sourceSha256,
      missingArt,
      clips,
    })
  }
  put(
    'rules/OriginalNpcMotion.json',
    JSON.stringify({
      format: 'openarcanum-original-npc-motion',
      version: 1,
      profile: 'source-critter-walk-run-content-v1',
      actors: rows,
    }),
  )
  for (const [name, raw] of files) {
    const target = path.join(directory, name)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, raw)
  }
  const capture = api.captureContentIdentity(loader, { dataPath: directory })
  inputs = new api.NpcInputs({
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    resources: f.resources,
    ownership: f.ownership,
    catalog: f.source.value,
    groundSources: f.sources,
    actorIds: actors.map(a => a.sourcePath),
  })
  for (const actor of actors) {
    const reader = api.captureOriginalNpcMotionContentReader(capture, loader)
    readers.push(reader)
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
    contents.push(content)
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
    motions.set(actor, motion)
    api.bindAuthorityOriginalNpcMotionAid(f.aid, motion, actor, f.references)
  }
  const editorTuple = {
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    references: f.references,
    resources: f.resources,
    doors: f.doors,
    sources: f.sources,
  }
  const empty = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorTuple)
  let one: any, two: any
  try {
    api.assertAuthorityEditorNpcPlanningSupplement(empty)
    api.bindAuthorityOriginalEditorNpcMotion(f.admission, motions.get(actors[0]), actors[0])
    assert.throws(() => api.assertAuthorityEditorNpcPlanningSupplement(empty), /foreign disposed or rebound/)
    one = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorTuple)
    api.assertAuthorityEditorNpcPlanningSupplement(one)
    api.bindAuthorityOriginalEditorNpcMotion(f.admission, motions.get(actors[1]), actors[1])
    assert.throws(() => api.assertAuthorityEditorNpcPlanningSupplement(one), /foreign disposed or rebound/)
    two = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorTuple)
    api.assertAuthorityEditorNpcPlanningSupplement(two)
    assert.throws(
      () => api.bindAuthorityOriginalEditorNpcMotion(f.admission, motions.get(actors[0]), actors[0]),
      /already bound for this actor/,
    )
    api.assertAuthorityEditorNpcPlanningSupplement(two)
  } finally {
    empty.dispose()
    one?.dispose()
    two?.dispose()
  }
  capture.finish(f.map.id)
  let fault = false
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const prepared: any[] = []
    for (const motion of motions.values()) {
      const receipt = api.NpcMotion.prototype.prepareFinalizedWorld.call(motion, draft)
      if (receipt) prepared.push(receipt)
    }
    const overlay = f.lights.hasOverlayLightOperations(draft)
    if (!prepared.length && !overlay) return undefined
    const participants: any[] = [...prepared]
    if (overlay) {
      const reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
        operations = prepared.flatMap(p => p.lightOperations)
      participants.push(reference, f.population(reference, draft, operations))
    }
    if (fault)
      participants.push({
        preflightApply() {},
        apply() {
          throw Error('late genuine cohort motion fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    return api.prepareAuthorityWorldCommit(participants)
  }
  return {
    ...f,
    actors,
    contents,
    motions,
    inputs,
    fault(value = true) {
      fault = value
    },
  }
}
const current = (f: any) => f.actors.map((actor: any) => api.readAuthorityOriginalCurrentAid(f.aid, actor))
const editorFacing = (f: any) =>
  f.actors.map((actor: any) => api.readAuthorityOriginalEditorSpeechFacing(f.admission, actor, f.player).speakerWord)
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0, 'genuine cohort common publication must succeed')
}

test('two genuine Source body families own separate raw-backed content and CurrentAid delegates in the same allocation world', async t => {
  const f = await fixture(t)
  assert.deepEqual(
    f.contents.map((c: any) => ({ prototype: c.prototypeId, body: c.bodyType, palette: c.palette, aid: c.sourceAid })),
    [
      { prototype: 17106, body: 0, palette: 1, aid: 0x28103010 },
      { prototype: 17262, body: 3, palette: 0, aid: 0x2b203000 },
    ],
  )
  assert.deepEqual(current(f), [0x28103010, 0x2b203000])
  assert.deepEqual(editorFacing(f), current(f), 'actual Editor routes each speaker to its own Motion delegate')
  assert.equal(
    f.motions.get(f.lukan) === f.motions.get(f.henchman),
    false,
    'different actual allocations own different genuine Motion states',
  )
  assert.equal(api.readAuthorityResourceActor(f.resources, f.henchman).profile, 'original-npc85-71')
  for (let i = 0; i < f.actors.length; i++) {
    const actor = f.actors[i],
      content = f.contents[i],
      motion = f.motions.get(actor),
      base = (content.sourceAid & ~0x3800) >>> 0
    for (let direction = 0; direction < 8; direction++)
      assert.doesNotThrow(() => api.assertOriginalNpcMotionStandingWord(content, (base | (direction << 11)) >>> 0))
    for (const gait of ['walk', 'run']) {
      const clip = api.readOriginalNpcMotionClip(content, gait)
      assert.equal(clip.motions.length, 8)
      assert.equal(
        clip.motions.every((r: any) => r.length === 3),
        true,
      )
    }
    assert.throws(
      () => api.bindAuthorityOriginalNpcMotionAid(f.aid, motion, actor, f.references),
      /already bound for this actor/,
    )
  }
  assert.throws(() => api.assertOriginalNpcMotionStandingWord(f.contents[1], 0x28103010), /captured source/)
  assert.throws(() => api.assertOriginalNpcMotionStandingWord(f.contents[1], 0x2b203010), /captured source/)
  assert.throws(
    () =>
      api.assertOriginalNpcMotionContentBindings(f.contents[0], {
        manager: f.manager,
        map: f.map,
        player: f.player,
        actor: f.henchman,
        scripts: f.scripts,
        catalog: f.source.value,
      }),
    /another source world/,
  )
})

test('genuine HalfOgre then Human gait word commits retain per-actor body/palette and late common undo restores both delegates', async t => {
  const f = await fixture(t),
    before = current(f),
    raw = f.actors.map((a: any) => a.visual.classes.current.rawId),
    half = f.motions.get(f.henchman),
    human = f.motions.get(f.lukan)
  f.fault()
  const failed = f.prepare((draft: any) =>
    api.NpcMotion.prototype.stageBeginSegment.call(half, [84171, 90219], draft, false),
  )
  assert.throws(() => failed.commit(), /late genuine cohort motion fault/)
  failed.rollback()
  assert.deepEqual(current(f), before, 'actual common undo restores both independent current words')
  assert.deepEqual(editorFacing(f), before, 'actual Editor sees both rewound delegates')
  f.fault(false)
  commit(f.prepare((draft: any) => api.NpcMotion.prototype.stageBeginSegment.call(half, [84171, 90219], draft, false)))
  const halfWord = api.readAuthorityOriginalCurrentAid(f.aid, f.henchman)
  assert.equal((halfWord >>> 6) & 31, 1)
  assert.equal((halfWord & ~((31 << 6) | (7 << 11) | (31 << 14))) >>> 0, 0x2b200000)
  assert.equal(
    api.readAuthorityOriginalCurrentAid(f.aid, f.lukan),
    before[0],
    'HalfOgre commit does not replace Human delegate',
  )
  assert.deepEqual(editorFacing(f), current(f), 'actual Editor sees the changed HalfOgre gait and unchanged Human')
  commit(f.prepare((draft: any) => api.NpcMotion.prototype.stageBeginSegment.call(human, [84168, 90219], draft, false)))
  const humanWord = api.readAuthorityOriginalCurrentAid(f.aid, f.lukan)
  assert.equal((humanWord >>> 6) & 31, 1)
  assert.equal((humanWord & ~((31 << 6) | (7 << 11) | (31 << 14))) >>> 0, 0x28100010)
  assert.equal(
    api.readAuthorityOriginalCurrentAid(f.aid, f.henchman),
    halfWord,
    'Human commit does not replace HalfOgre delegate',
  )
  assert.deepEqual(editorFacing(f), current(f), 'actual Editor keeps distinct gait words after both real commits')
  assert.deepEqual(
    f.actors.map((a: any) => a.visual.classes.current.rawId),
    raw,
    'native loader Visual/PRO suppliers remain immutable',
  )
})
