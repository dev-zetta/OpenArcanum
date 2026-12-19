// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine PRO/MOB/SEC, current references/ground/light, real AssetLoader and
// converter-derived eight-direction clips. Selected ordinary Run admission
// from genuine same-world Inputs/carrying; no Server/native gameplay claim.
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
        "export {default as PcMotion,assertAuthorityOriginalPcMotionBindings,selectOriginalPcOrdinaryRun} from './server/authority/AuthorityOriginalPcMotion'",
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
      sourcefile: 'source-pc-original-run-motion-tests.ts',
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
const point = (f: any) => [f.player.base.location.x, f.player.base.location.y]
const aid = (f: any) => api.peekAuthorityOriginalCurrentAid(f.aid, f.player)
const native = (direction: number, frame: number, gait = 6) =>
  (0x28000000 | (gait << 6) | (direction << 11) | (frame << 14)) >>> 0
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0, 'genuine Run common publication remains healthy')
}
async function fixture(
  t: import('node:test').TestContext,
  runInputs = true,
  options: { npcBlocksCorner?: boolean } = {},
) {
  let owner: any = null
  const f = await createOriginalPcMotionContentWorld(t, api, {
      pcCurrentAid: true,
      motionOccupancy: true,
      motionRunCarrying: true,
      // Author the success fixture's MOB away from the diagonal corner BEFORE
      // projection/admission. The shared default deliberately occupies that cell.
      motionNpcLocation: options.npcBlocksCorner ? undefined : [origin[0] + 8, origin[1] + 8],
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
  let lateFault = false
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
    if (lateFault)
      participants.push({
        preflightApply() {},
        apply() {
          throw Error('late ordinary Run common fault')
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
    continue(target: number[]) {
      commit(
        f.prepare((draft: any) => {
          assert.equal(motion.stageContinueSegment(target, draft), true)
        }),
      )
    },
    finish() {
      commit(
        f.prepare((draft: any) => {
          assert.equal(motion.stageFinishSegment(draft), true)
        }),
      )
    },
    interrupt() {
      commit(
        f.prepare((draft: any) => {
          assert.equal(motion.stageInterrupt(draft), true)
        }),
      )
    },
    fault(value = true) {
      lateFault = value
    },
  }
}
function image(f: any) {
  const handle = f.references.handleFor(f.player),
    ground = f.order.read(handle),
    resources = api.readAuthorityResourceActor(f.resources, f.player)
  return {
    motion: f.motion.snapshot(),
    word: aid(f),
    point: point(f),
    offset: [...f.motion.sourceOffset(f.player)],
    clock: f.engine.clockMs,
    handle: [handle.low, handle.high],
    ground: { pose: ground.pose, offset: ground.facts.screenOffset },
    render: f.lights.renderState.read(f.player),
    hp: resources.hitPoints,
    ft: resources.fatiguePoints,
    life: resources.life,
    refs: JSON.stringify(f.references.snapshot()),
    lights: JSON.stringify(f.lights.snapshot()),
  }
}
function reachCenter(f: any, elapsed = 50) {
  for (let n = 0; n < 24 && !f.motion.snapshot().segmentCompleted; n++)
    assert.equal(f.frame(elapsed).status, 'advanced')
  assert.equal(
    f.motion.snapshot().segmentCompleted,
    true,
    'bounded real source-frame progression reaches its accepted center',
  )
}

test('pure selected native Run request gate distinguishes encumbrance3 from4 and exhaustion without granting a live actor', () => {
  for (let encumbrance = 0; encumbrance <= 6; encumbrance++) {
    assert.deepEqual(api.selectOriginalPcOrdinaryRun(true, 1, encumbrance), {
      runRequested: encumbrance < 4,
      gait: encumbrance < 4 ? 'run' : 'walk',
    })
    assert.deepEqual(api.selectOriginalPcOrdinaryRun(false, 1, encumbrance), { runRequested: false, gait: 'walk' })
  }
  assert.deepEqual(api.selectOriginalPcOrdinaryRun(true, 0, 0), { runRequested: false, gait: 'walk' })
  assert.deepEqual(api.selectOriginalPcOrdinaryRun(true, -1, 0), { runRequested: false, gait: 'walk' })
  for (const args of [
    ['run', 1, 0],
    [true, 1, 7],
    [true, 1, -1],
    [true, 1, 0.5],
    [true, 0x80000000, 0],
    [true, NaN, 0],
  ])
    assert.throws(() => api.selectOriginalPcOrdinaryRun(...args), /ordinary Run request/)
})

test('Run request requires its genuine optional carrying capability and omitted request retains ordinary Walk', async t => {
  const f = await fixture(t, false),
    before = image(f)
  assert.equal(api.readAuthorityOriginalPcMotionInputs(f.inputs).run, undefined)
  assert.throws(() => f.begin([origin[0] + 1, origin[1] + 1], true), /Run request requires genuine source carrying/)
  assert.deepEqual(image(f), before)
  f.begin([origin[0] + 1, origin[1] + 1])
  assert.equal(f.motion.snapshot().runRequested, false)
  assert.equal(f.motion.snapshot().locomotion.mode, 'walk')
  assert.equal(aid(f), native(4, 0, 1))
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.motion.snapshot().locomotion.dueGameMs, 464)
})

test('Walk carrying reads leave no new ownership candidate and recheck live inventory before commit', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  const before = image(f)
  const prepared = f.engine.prepareAdvance(0, (draft: any) => {
    assert.equal(f.motion.stageFrame(draft).status, 'advanced')
    assert.equal(f.ownership.candidates.has(draft), false)
  })
  const change = api.prepareOwnWrites([[f.player.critter, 'inventoryIndex', 1]])
  change.apply()
  try {
    assert.throws(() => prepared.commit(), /complete genuine current carrying profile/)
  } finally {
    prepared.rollback()
    change.rollback()
  }
  assert.deepEqual(image(f), before)
  commit(
    f.engine.prepareAdvance(0, (draft: any) => {
      f.ownership.beginItemLifecycle(draft)
      const owned = f.ownership.candidates.get(draft)
      assert.ok(owned)
      let reviews = 0
      const checkBaseline = owned.checkBaseline
      owned.checkBaseline = () => {
        reviews++
        checkBaseline()
      }
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
      assert.ok(reviews > 0, 'the frame reads through an existing ownership candidate')
    }),
  )
  assert.equal(f.motion.snapshot().locomotion.frame, 1)
})

test('Walk route controls avoid new ownership drafts and refuse stale carrying inputs', async t => {
  const f = await fixture(t),
    first = [origin[0] + 1, origin[1] + 1],
    second = [origin[0] + 2, origin[1] + 2]
  const prepare = (stage: (draft: any) => boolean) =>
    f.prepare((draft: any) => {
      assert.equal(stage(draft), true)
      assert.equal(f.ownership.candidates.has(draft), false)
    })
  commit(prepare(draft => f.motion.stageBeginSegment(first, draft)))
  reachCenter(f, 58)

  const before = image(f)
  const prepared = prepare(draft => f.motion.stageContinueSegment(second, draft))
  const change = api.prepareOwnWrites([[f.player.critter, 'inventoryIndex', 1]])
  change.apply()
  try {
    assert.throws(() => prepared.commit(), /complete genuine current carrying profile/)
  } finally {
    prepared.rollback()
    change.rollback()
  }
  assert.deepEqual(image(f), before)

  commit(prepare(draft => f.motion.stageContinueSegment(second, draft)))
  reachCenter(f, 58)
  commit(prepare(draft => f.motion.stageFinishSegment(draft)))
  assert.deepEqual(point(f), second)
  assert.equal(f.motion.snapshot().locomotion.mode, null)
})

test('genuine ordinary Run uses exact bound Run6 frames and50elapsed400game cadence while retaining immutable source and current fatigue', async t => {
  const f = await fixture(t),
    reading = api.readAuthorityOriginalPcMotionInputs(f.inputs),
    ft = api.readAuthorityResourceActor(f.resources, f.player).fatiguePoints
  assert.equal(reading.run.encumbrance, 0)
  assert.equal(reading.run.weight, 0)
  assert.equal(reading.run.capacity, 4000)
  assert.equal(reading.run.life, 'conscious')
  f.begin([origin[0] + 1, origin[1] + 1], true)
  assert.equal(f.motion.snapshot().runRequested, true)
  assert.equal(f.motion.snapshot().locomotion.mode, 'run')
  assert.equal(aid(f), native(4, 0))
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.motion.snapshot().locomotion.frame, 1)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.equal(f.motion.snapshot().locomotion.dueGameMs, 400)
  assert.equal(aid(f), native(4, 1))
  assert.equal(f.frame(49).status, 'not-due')
  assert.equal(f.motion.snapshot().locomotion.frame, 1)
  assert.equal(f.frame(1).status, 'advanced')
  assert.equal(f.motion.snapshot().locomotion.frame, 2)
  assert.equal(f.motion.snapshot().locomotion.dueGameMs, 800)
  const pose = f.motion.sourcePose()
  assert.equal(pose.animation.mode, 'run')
  assert.equal(pose.animation.frame, 2)
  assert.equal(pose.animation.frameDurationMs, 50)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  assert.equal(f.player.base.offset.x, 0)
  assert.equal(f.player.base.offset.y, 0)
  assert.equal(
    api.readAuthorityResourceActor(f.resources, f.player).fatiguePoints,
    ft,
    'only the authenticated empty-flag native counter-bypass branch is enabled',
  )
})

test('genuine Run continues phase deadline and overshoot at center and retires request only with finish or conscious interruption', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1], true)
  f.frame(0)
  reachCenter(f)
  const before = f.motion.snapshot().locomotion
  f.continue([origin[0] + 2, origin[1] + 2])
  const after = f.motion.snapshot()
  assert.equal(after.runRequested, true)
  assert.equal(after.locomotion.mode, 'run')
  assert.equal(after.locomotion.frame, before.frame)
  assert.equal(after.locomotion.dueGameMs, before.dueGameMs)
  assert.deepEqual(after.locomotion.screenOffset, before.screenOffset)
  reachCenter(f)
  const hereBeforeTurn = point(f),
    prior = f.motion.snapshot().locomotion
  f.continue([hereBeforeTurn[0] + 1, hereBeforeTurn[1]])
  const turn = f.motion.snapshot().locomotion
  assert.equal(turn.mode, 'run')
  assert.equal(turn.frame, prior.frame)
  assert.equal(turn.dueGameMs, prior.dueGameMs)
  assert.notEqual(turn.direction, prior.direction)
  assert.deepEqual(turn.screenOffset, [0, 0])
  reachCenter(f)
  f.finish()
  const finished = f.motion.snapshot()
  assert.equal(finished.runRequested, false)
  assert.equal(finished.locomotion.mode, null)
  assert.equal(finished.locomotion.frame, 0)
  assert.equal(finished.locomotion.dueGameMs, null)
  assert.deepEqual(finished.locomotion.screenOffset, [0, 0])
  assert.equal(aid(f), native(turn.direction, 0, 0))
  const here = point(f)
  f.begin([here[0] + 1, here[1] + 1], true)
  f.frame(0)
  const accepted = [...f.motion.sourceOffset(f.player)]
  f.interrupt()
  assert.equal(f.motion.snapshot().runRequested, false)
  assert.equal(f.motion.snapshot().locomotion.mode, null)
  assert.deepEqual(f.motion.sourceOffset(f.player), accepted)
  assert.equal(aid(f), native(4, 0, 0))
  assert.equal(f.frame(100).status, 'idle')
})

test('genuine Run refuses an occupied diagonal corner without advancing the accepted pose or frame', async t => {
  const f = await fixture(t, true, { npcBlocksCorner: true })
  assert.deepEqual([f.npc.base.location.x, f.npc.base.location.y], [origin[0] + 1, origin[1]])
  f.begin([origin[0] + 1, origin[1] + 1], true)
  let blocked = false
  for (let n = 0; n < 12; n++) {
    const before = {
        point: point(f),
        offset: [...f.motion.sourceOffset(f.player)],
        word: aid(f),
        frame: f.motion.snapshot().locomotion.frame,
      },
      result = f.frame(n === 0 ? 0 : 50)
    if (result.status === 'blocked') {
      assert.deepEqual(
        {
          point: point(f),
          offset: [...f.motion.sourceOffset(f.player)],
          word: aid(f),
          frame: f.motion.snapshot().locomotion.frame,
        },
        before,
      )
      assert.equal(f.motion.snapshot().segmentCompleted, false)
      blocked = true
      break
    }
    assert.equal(result.status, 'advanced')
  }
  assert.equal(blocked, true, 'actual source NPC occupancy must block this diagonal corner')
})

test('genuine Run even West validates both partial crossings and completes only at its target center', async t => {
  const f = await fixture(t),
    target = [origin[0] - 1, origin[1] + 1]
  f.begin(target, true)
  const crossings: { frame: number; point: number[]; offset: number[] }[] = []
  for (let frame = 1; frame <= 8; frame++) {
    const result = f.frame(frame === 1 ? 0 : 50),
      state = f.motion.snapshot()
    if (result.crossings) crossings.push({ frame, point: point(f), offset: [...state.locomotion.screenOffset] })
    assert.equal(state.runRequested, true)
    assert.equal(state.locomotion.mode, 'run')
    assert.equal(result.segmentCompleted, frame === 8)
  }
  assert.deepEqual(crossings, [
    { frame: 4, point: [origin[0] - 1, origin[1]], offset: [0, 16] },
    { frame: 6, point: target, offset: [20, -6] },
  ])
  assert.deepEqual(point(f), target)
  assert.equal(f.motion.snapshot().segmentCompleted, true)
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).pose.location, target)
  assert.equal(f.map.getTile(...target).Pc['0'] === f.player, true)
})

test('late genuine Run common failure restores accepted request word offset clock and whole derived image before exact retry', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1], true)
  f.frame(0)
  const before = image(f)
  f.fault()
  const tx = f.engine.prepareAdvance(50, (draft: any) => {
    assert.equal(f.motion.stageFrame(draft).status, 'advanced')
  })
  assert.throws(() => tx.commit(), /late ordinary Run common fault/)
  tx.rollback()
  assert.deepEqual(image(f), before)
  f.fault(false)
  assert.equal(f.frame().status, 'advanced')
  assert.equal(f.motion.snapshot().runRequested, true)
  assert.equal(f.motion.snapshot().locomotion.mode, 'run')
  assert.equal(f.motion.snapshot().locomotion.frame, 2)
  assert.equal(aid(f), native(4, 2))
})

test('live unsupported critter flag changes cannot turn the narrow ordinary Run branch into Combat or fatigue writer authority', async t => {
  const f = await fixture(t),
    before = image(f)
  f.player.critter.flags.add('CombatModeActive')
  assert.throws(() => f.begin([origin[0] + 1, origin[1] + 1], true), /flags|source|resource|superseded/i)
  f.player.critter.flags.remove('CombatModeActive')
  assert.deepEqual(image(f), before)
  f.begin([origin[0] + 1, origin[1] + 1], true)
  assert.equal(f.motion.snapshot().locomotion.mode, 'run')
})
export type {}
