// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine source-byte world, captured ART/content and live Motion/Inputs/Aid.
// Direct idle image/admission cases only; the separate composed SourceWorld
// suite proves real placement, NEW-epoch publication and outer rollback/retry.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalPcMotionContentWorld } =
  require('./fixtures/original-pc-motion-content-world.cts') as import('./fixtures/original-pc-motion-content-world.cts').OriginalPcMotionContentWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalPcMotionContent'",
        "export {default as PcMotion,assertAuthorityOriginalPcMotionBindings,readOriginalPcMotionIdleCheckpoint} from './server/authority/AuthorityOriginalPcMotion'",
        "export {default as SourceRestoreGeneration,prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {default as SpatialJournal} from './server/authority/AuthoritySpatialJournal'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {originalLocomotionFrameDurationMs} from './shared/ai/OriginalLocomotion'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {default as MotionInputs, readAuthorityOriginalPcMotionInputs} from './server/authority/AuthorityOriginalPcMotionInputs'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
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
      sourcefile: 'source-pc-idle-checkpoint-motion-tests.ts',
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

const origin = [84163, 90219]
const aid = (f: any) => api.peekAuthorityOriginalCurrentAid(f.aid, f.player)
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0, 'genuine Motion common publication remains healthy')
}
async function fixture(t: import('node:test').TestContext, runInputs = true) {
  let owner: any = null
  const f = await createOriginalPcMotionContentWorld(t, api, {
      pcCurrentAid: true,
      motionOccupancy: true,
      motionRunCarrying: true,
      sourceOffset: actor => (owner ? api.PcMotion.prototype.sourceOffset.call(owner, actor) : null),
    }),
    content = await f.load()
  t.after(() => content.dispose())
  f.capture.finish(f.map.id)
  let inputs = f.inputs
  if (runInputs) {
    // This is the SAME genuine source world and ownership retained by its real
    // finalizeDraft host. Only constructor admission enables carrying facts.
    inputs = new api.MotionInputs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      currentAid: f.aid,
      social: f.social,
      catalog: f.source.value,
      campaign: f.campaign,
      progression: f.progression,
      run: { profile: 'selected-source-pc16086-empty-flags-run-v1', ownership: f.ownership },
    })
    f.inputs.dispose()
    t.after(() => inputs.dispose())
  }
  const motion = new api.PcMotion({
    manager: f.manager,
    maps: f.maps,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    resources: f.resources,
    references: f.references,
    currentAid: f.aid,
    inputs,
    content,
  })
  owner = motion
  t.after(() => {
    owner = null
    motion.dispose()
  })
  const journal = new api.SpatialJournal({ manager: f.manager, maps: f.maps, references: f.references, order: f.order })
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const physical = motion.hasDraftOperations(draft) ? motion.prepareFinalizedWorld(draft) : undefined,
      moves = physical?.movementOperations ?? [],
      lightOperations = physical?.lightOperations ?? [],
      needs =
        !!physical ||
        f.lights.hasOverlayLightOperations(draft) ||
        f.aid.hasPcCurrentAidOperations(draft) ||
        f.pool.hasCurrentWordOperations(draft)
    if (!needs) return undefined
    const reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
      links = journal.prepare(
        moves.map((movement: any) => ({ kind: 'move', movement })),
        { allocations: reference.allocations, registry: f.manager.entities },
      ),
      light = f.population(reference, draft, lightOperations),
      word = f.aid.preparePcCurrentAidFinalizedWorld(draft),
      overlays = f.pool.prepareFinalizedWorld(draft),
      participants = [
        ...(physical ? [physical] : []),
        reference,
        links,
        light,
        ...(word ? [word] : []),
        ...(overlays ? [overlays] : []),
      ]
    return api.prepareAuthorityWorldCommit(participants)
  }
  return {
    ...f,
    inputs,
    content,
    motion,
    begin(target: number[], requested = false) {
      commit(
        f.prepare((draft: any) => {
          assert.equal(motion.stageBeginSegment(target, draft, requested), true)
        }),
      )
    },
    frame(elapsed = 50) {
      let result: any
      commit(
        f.engine.prepareAdvance(elapsed, (draft: any) => {
          result = motion.stageFrame(draft)
        }),
      )
      return result
    },
    interrupt() {
      commit(
        f.prepare((draft: any) => {
          assert.equal(motion.stageInterrupt(draft), true)
        }),
      )
    },
  }
}

/** No replacement owner, source edit or fake generation. Only a genuine
 * detached registry/reference candidate and prepared Resource restore. */
function generation(f: any, mode: 'restore' | 'registration' = 'restore', character?: any) {
  const registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration),
    image = f.resources.snapshot(),
    resources = mode === 'restore' ? f.resources.prepareRestore(image, image.clockMs, character) : undefined,
    options = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      ...(resources ? { preparedResources: resources } : {}),
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    },
    proof =
      mode === 'restore'
        ? new api.SourceRestoreGeneration(options)
        : api.prepareAuthorityOriginalSourceRegistration(options)
  return {
    proof,
    resources,
    close() {
      proof.discard()
      references.discard()
      resources?.discard()
      registration.rollback()
    },
  }
}

test('idle Motion checkpoint is exact frozen JSON DATA and parsing never invokes supplied getters', async t => {
  const f = await fixture(t),
    saved = f.motion.idleCheckpointSnapshot(),
    parsed = api.readOriginalPcMotionIdleCheckpoint(JSON.parse(JSON.stringify(saved)))
  assert.deepEqual(parsed, saved)
  assert.equal(
    Object.isFrozen(parsed) && Object.isFrozen(parsed.location) && Object.isFrozen(parsed.screenOffset),
    true,
  )
  assert.deepEqual(Object.keys(saved), [
    'version',
    'profile',
    'contentIdentity',
    'mapId',
    'sourcePath',
    'revision',
    'location',
    'screenOffset',
  ])
  assert.deepEqual(saved.location, origin)
  assert.equal(saved.contentIdentity, f.content.identity)
  assert.equal(saved.revision, 0)
  let reads = 0
  const field = { ...saved }
  Object.defineProperty(field, 'revision', {
    enumerable: true,
    get() {
      reads++
      throw Error('unreached checkpoint getter')
    },
  })
  const tuple = [...saved.location]
  Object.defineProperty(tuple, '0', {
    enumerable: true,
    get() {
      reads++
      throw Error('unreached tuple getter')
    },
  })
  const foreignPrototype = Object.assign(Object.create({}), saved),
    sparse = new Array(2),
    extraTuple = [...saved.location]
  Reflect.set(extraTuple, 'extra', true)
  for (const invalid of [
    null,
    { ...saved, extra: true },
    field,
    { ...saved, location: tuple },
    foreignPrototype,
    new Proxy(saved, {
      get() {
        reads++
        throw Error('unreached Proxy getter')
      },
    }),
    { ...saved, location: sparse },
    { ...saved, location: extraTuple },
    { ...saved, screenOffset: [1.5, 0] },
    { ...saved, screenOffset: [0, 0x80000000] },
    { ...saved, screenOffset: [-0x80000001, 0] },
    { ...saved, screenOffset: tuple },
    { ...saved, version: 1 },
    { ...saved, revision: NaN },
    { ...saved, revision: -1 },
    { ...saved, location: [Infinity, 0] },
    { ...saved, sourcePath: 'foreign.json' },
    { ...saved, profile: 'foreign' },
    { ...saved, contentIdentity: 'unverified' },
  ]) {
    assert.throws(
      () => api.readOriginalPcMotionIdleCheckpoint(invalid),
      (error: any) => error.code === 'UNSUPPORTED_ORIGINAL_PC_MOTION',
    )
  }
  assert.equal(reads, 0)
  assert.deepEqual(f.motion.idleCheckpointSnapshot(), saved)
  assert.equal(aid(f), 0x28002000, 'direction remains a genuine separate CurrentAid image')
})

test('idle capture refuses active work and preserves the genuine interrupted offset', async t => {
  const f = await fixture(t),
    saved = f.motion.idleCheckpointSnapshot(),
    target = [origin[0] + 1, origin[1] + 1],
    pending = f.prepare((draft: any) => {
      assert.equal(f.motion.stageBeginSegment(target, draft, true), true)
    })
  assert.throws(() => f.motion.idleCheckpointSnapshot(), /completed common commit/)
  pending.rollback()
  assert.deepEqual(f.motion.idleCheckpointSnapshot(), saved)
  f.begin(target, true)
  assert.equal(f.motion.snapshot().locomotion.mode, 'run')
  assert.throws(() => f.motion.idleCheckpointSnapshot(), /stopped idle/)
  assert.equal(f.frame(0).status, 'advanced')
  const offset = [...f.motion.sourceOffset(f.player)]
  assert.notDeepEqual(offset, [0, 0])
  f.interrupt()
  assert.equal(f.motion.snapshot().locomotion.mode, null)
  assert.deepEqual(f.motion.sourceOffset(f.player), offset)
  const retained = f.motion.snapshot()
  assert.deepEqual(f.motion.idleCheckpointSnapshot().screenOffset, offset)
  assert.deepEqual(f.motion.snapshot(), retained)
  assert.deepEqual(f.motion.sourceOffset(f.player), offset, 'checkpoint refusal never snaps accepted geometry')
})

test('idle restore admits only a genuine NEW generation and reserves ordinary readers until explicit discard', async t => {
  const f = await fixture(t),
    saved = f.motion.idleCheckpointSnapshot(),
    pcAid = f.aid.pcCurrentAidSnapshot(),
    before = f.motion.snapshot(),
    epoch = api.readAuthorityResourceRevision(f.resources),
    sameEpoch = generation(f, 'registration')
  try {
    assert.throws(() => f.motion.prepareRestoreBinding(sameEpoch.proof, f.npc, saved, pcAid), /NEW Resource epoch/)
  } finally {
    sameEpoch.close()
  }
  assert.deepEqual(f.motion.snapshot(), before)
  const prepared = generation(f)
  try {
    for (const proof of [{}, Object.assign({}, prepared.proof)]) {
      assert.throws(
        () => f.motion.prepareRestoreBinding(proof, f.npc, saved, pcAid),
        /genuine source restore generation/,
      )
      assert.deepEqual(f.motion.snapshot(), before)
    }
    assert.throws(
      () => f.motion.prepareRestoreBinding(prepared.proof, f.player, saved, pcAid),
      /another source composition/,
    )
    for (const image of [
      { ...saved, contentIdentity: '0'.repeat(64) },
      { ...saved, mapId: 'other-map' },
    ]) {
      assert.throws(
        () => f.motion.prepareRestoreBinding(prepared.proof, f.npc, image, pcAid),
        /content\/map\/location differs/,
      )
      assert.deepEqual(f.motion.snapshot(), before)
    }
    const receipt = f.motion.prepareRestoreBinding(prepared.proof, f.npc, saved, pcAid)
    receipt.preflightApply()
    assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
    for (const read of [
      () => f.motion.snapshot(),
      () => f.motion.idleCheckpointSnapshot(),
      () => f.motion.sourcePose(),
      () => f.motion.sourceCurrentAid(f.player),
    ]) {
      assert.throws(read, /reserves ordinary reads/)
    }
    assert.throws(() => f.motion.dispose(), /finish motion transaction before disposal/)
    assert.throws(() => receipt.apply(), /generation phase differs/)
    assert.deepEqual(
      f.motion.sourceOffset(f.player),
      [0, 0],
      'failed premature install leaves the genuine prepared offset phase',
    )
    receipt.discard()
    receipt.discard()
    assert.throws(() => receipt.preflightApply(), /expired/)
    assert.deepEqual(f.motion.snapshot(), before)
    assert.deepEqual(f.motion.idleCheckpointSnapshot(), saved)
    assert.equal(
      api.readAuthorityResourceRevision(f.resources),
      epoch,
      'prepared-only admission grants no Resource epoch installation',
    )
  } finally {
    prepared.close()
  }
  assert.deepEqual(f.motion.idleCheckpointSnapshot(), saved)
})

test('selected zero-damage source admits a genuine positive Resource candidate and refuses invented damage upstream', async t => {
  const f = await fixture(t),
    saved = f.motion.idleCheckpointSnapshot(),
    pcAid = f.aid.pcCurrentAidSnapshot(),
    before = f.motion.snapshot(),
    current = api.readAuthorityResourceActor(f.resources, f.player),
    image = f.resources.snapshot(),
    character = JSON.parse(JSON.stringify(f.progression.combatStats()))
  assert.equal(current.profile, 'original-pc64')
  assert.equal(current.life, 'conscious')
  assert.ok(current.fatiguePoints > 0)
  // This selected Social/Resource source requires initial PC damage0. The
  // authentic Resource restore owner refuses invented damage before a Source
  // generation/Motion receipt can exist; no unreachable life case is claimed.
  for (const field of ['healthDamage', 'fatigueDamage']) {
    const changed = JSON.parse(JSON.stringify(image)),
      player = changed.actors.find((row: any) => row.id === f.player.id)
    assert.ok(player)
    player[field] = 7
    assert.throws(
      () => f.resources.prepareRestore(changed, changed.clockMs),
      /source healing-only snapshot invents damage/,
    )
    assert.deepEqual(f.resources.snapshot(), image)
    assert.deepEqual(f.motion.snapshot(), before)
  }
  // A supplied character candidate can lower genuine maxima, but the native
  // stat floors still leave zero-damage selected PC HP/FT strictly positive.
  character.level = 0
  for (const key of ['strength', 'constitution', 'willpower']) character.attributes[key] = 1
  const positive = generation(f, 'restore', character)
  try {
    const reading = api.readAuthorityResourceActor(f.resources, f.player, undefined, positive.resources)
    assert.equal(reading.profile, 'original-pc64')
    assert.equal(reading.life, 'conscious')
    assert.equal(reading.hitPoints, 7)
    assert.equal(reading.fatiguePoints, 7)
    const binding = f.motion.prepareRestoreBinding(positive.proof, f.npc, saved, pcAid)
    binding.preflightApply()
    assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
    binding.discard()
  } finally {
    positive.close()
  }
  assert.deepEqual(f.motion.idleCheckpointSnapshot(), saved)
  assert.deepEqual(f.motion.snapshot(), before)
  assert.deepEqual(
    f.resources.snapshot(),
    image,
    'prepared Resource admission never applies a candidate character or damage',
  )
})

export type {}
