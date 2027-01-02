// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine PRO/MOB/SEC, current references/ground/light, real AssetLoader and
// converter-derived eight-direction clips. Private WALK only; no Server route,
// Run choice, moving checkpoint or native/public gameplay acceptance.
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
  const walkStore = process.env.OPENARCANUM_TEST_WALK_STORE
  assert.ok(walkStore === undefined || walkStore === 'registry' || walkStore === 'txref')
  const store = walkStore === 'registry' ? 'createRegistryWalkState' : 'createTxRefWalkState'
  const built = await build({
    stdin: {
      contents: [
        ...(walkStore
          ? [
              "import {installPcMotionBenchmarkStore} from './server/authority/AuthorityPcMotionState'",
              `import {${store} as createWalkState} from '../../../scripts/verify/alpha-walk-state.mts'`,
              'installPcMotionBenchmarkStore(createWalkState)',
            ]
          : []),
        "export * from './server/authority/OriginalPcMotionContent'",
        "export {default as PcMotion,assertAuthorityOriginalPcMotionBindings,assertAuthorityOriginalPcMotionTargetInputMetadata} from './server/authority/AuthorityOriginalPcMotion'",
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
      sourcefile: 'source-pc-private-motion-tests.ts',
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
const native = (direction: number, frame: number, gait = 1) =>
  (0x28000000 | (gait << 6) | (direction << 11) | (frame << 14)) >>> 0
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0, 'common publication remains healthy')
}
async function fixture(
  t: import('node:test').TestContext,
  options: { sourceBlitScale?: number; motionBlockerAdjacent?: boolean } = {},
  authoredMotions?: readonly (readonly (readonly [number, number])[])[],
) {
  let owner: any = null
  const { motionBlockerAdjacent = false, ...worldOptions } = options
  const f = await createOriginalPcMotionContentWorld(
      t,
      api,
      {
        ...worldOptions,
        motionNpcLocation: [origin[0] + (motionBlockerAdjacent ? 1 : 2), origin[1]],
        pcCurrentAid: true,
        motionOccupancy: true,
        sourceOffset: actor => (owner ? api.PcMotion.prototype.sourceOffset.call(owner, actor) : null),
      },
      authoredMotions,
    ),
    content = await f.load()
  t.after(() => content.dispose())
  f.capture.finish(f.map.id)
  const motion = new api.PcMotion({
    manager: f.manager,
    maps: f.maps,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    resources: f.resources,
    references: f.references,
    currentAid: f.aid,
    inputs: f.inputs,
    content,
  })
  owner = motion
  t.after(() => {
    owner = null
    motion.dispose()
  })
  const journal = new api.SpatialJournal({ manager: f.manager, maps: f.maps, references: f.references, order: f.order })
  let lateFault = false,
    join = true,
    lastDraft: any,
    trace: any[] = []
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    lastDraft = draft
    if (!join) return undefined
    const spatial = motion.hasDraftOperations(draft) ? motion.prepareFinalizedWorld(draft) : undefined,
      moves = spatial?.movementOperations ?? [],
      lightOperations = spatial?.lightOperations ?? [],
      needs =
        !!spatial ||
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
        ...(spatial ? [spatial] : []),
        reference,
        links,
        light,
        ...(word ? [word] : []),
        ...(overlays ? [overlays] : []),
      ]
    trace.push({
      moves: moves.map((row: any) => ({
        from: [...row.from.location],
        to: [...row.to.location],
        before: [...row.from.offset],
        after: [...row.to.offset],
      })),
      lights: lightOperations.map((row: any) => row.kind),
    })
    if (lateFault)
      participants.push({
        preflightApply() {},
        apply() {
          throw Error('late private motion world fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    return api.prepareAuthorityWorldCommit(participants)
  }
  const q = {
    ...f,
    content,
    motion,
    trace,
    begin(target: number[]) {
      commit(
        f.prepare((d: any) => {
          assert.equal(motion.stageBeginSegment(target, d), true)
        }),
      )
    },
    frame(elapsed = 58, isReserved?: (point: readonly [number, number]) => boolean) {
      let result: any
      commit(
        f.engine.prepareAdvance(elapsed, (d: any) => {
          result = motion.stageFrame(d, isReserved)
        }),
      )
      return result
    },
    finish() {
      commit(
        f.prepare((d: any) => {
          assert.equal(motion.stageFinishSegment(d), true)
        }),
      )
    },
    continue(target: number[]) {
      commit(
        f.prepare((d: any) => {
          assert.equal(motion.stageContinueSegment(target, d), true)
        }),
      )
    },
    fault(value = true) {
      lateFault = value
    },
    join(value: boolean) {
      join = value
    },
    lastDraft: () => lastDraft,
  }
  return q
}
function views(f: any) {
  const state = f.motion.snapshot(),
    handle = f.references.handleFor(f.player),
    ground = f.order.read(handle)
  return {
    motion: state,
    aid: aid(f),
    clock: f.engine.clockMs,
    point: point(f),
    offset: [...f.motion.sourceOffset(f.player)],
    render: f.lights.renderState.read(f.player),
    ground: { pose: ground.pose, offset: ground.facts.screenOffset },
    lights: JSON.stringify(f.lights.snapshot()),
    refs: JSON.stringify(f.references.snapshot()),
  }
}
function scalar(f: any) {
  const s = f.motion.snapshot()
  return {
    point: point(f),
    frame: s.locomotion.frame,
    offset: [...s.locomotion.screenOffset],
    awaiting: s.locomotion.awaitingCenter,
    completed: s.segmentCompleted,
    aid: aid(f),
  }
}

test('private PC motion binds genuine clip/input/source owners and never changes supplier Visual or Base offset', async t => {
  const f = await fixture(t),
    s = f.motion.snapshot()
  const expected = {
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    resources: f.resources,
    references: f.references,
  }
  api.assertAuthorityOriginalPcMotionBindings(f.motion, expected)
  assert.throws(
    () => api.assertAuthorityOriginalPcMotionBindings(f.motion, { ...expected, references: { ...f.references } }),
    /another source world\/service tuple/,
  )
  assert.equal(s.profile, 'selected-source-pc16086-private-walk-v1')
  assert.deepEqual(s.location, origin)
  assert.equal(s.locomotion.mode, null)
  assert.equal(f.motion.sourceCurrentAid(f.player), aid(f))
  assert.equal(f.motion.sourceCurrentAid(f.npc), null)
  assert.equal(f.motion.sourceOffset(f.npc), null)
  assert.equal(f.player.base.offset.x, 0)
  assert.equal(f.player.base.offset.y, 0)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.equal(f.manager.prototypes.get('16086').visual.classes.current.rawId, 0x28002000)
  assert.throws(
    () =>
      new api.PcMotion({
        ...f.options,
        maps: f.maps,
        scripts: f.scripts,
        resources: f.resources,
        references: f.references,
        content: { ...f.content },
      }),
    /content|genuine/,
  )
  assert.equal(api.readAuthorityOriginalPcMotionInputs(f.inputs).currentAid, 0x28002000)
})

test('prepared begin and first due frame are private until one real common word offset reference and light commit', async t => {
  const f = await fixture(t),
    render = f.lights.renderState
  render.write(f.player, 0x08000123)
  let draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    assert.equal(f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], d), true)
    assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.player, d), native(4, 0))
  })
  assert.equal(aid(f), 0x28002000)
  assert.deepEqual(point(f), origin)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
  assert.equal(render.read(f.player), 0x08000123)
  assert.throws(() => f.motion.sourceCurrentAid(f.player), /completed common commit/)
  assert.throws(() => f.motion.snapshot(), /completed common commit/)
  assert.throws(() => f.motion.stageFrame(draft), /draft|active|capability|invocation/i)
  commit(tx)
  assert.equal(aid(f), native(4, 0))
  assert.equal(render.read(f.player), 0x123)
  render.write(f.player, 0x08000123)
  assert.deepEqual(f.frame(0), { status: 'advanced', crossings: 0, segmentCompleted: false })
  assert.deepEqual(scalar(f), {
    point: origin,
    frame: 1,
    offset: [0, 6],
    awaiting: false,
    completed: false,
    aid: native(4, 1),
  })
  assert.equal(
    f.motion.sourceCurrentAid(f.player),
    aid(f),
    'source admission receives the genuine committed moving word',
  )
  assert.equal(render.read(f.player), 0x123)
  assert.deepEqual(f.trace.at(-1).lights, ['offset'])
  const handle = f.references.handleFor(f.player)
  assert.equal(f.references.resolve(handle).entity === f.player, true)
  assert.deepEqual(f.order.read(handle).facts.screenOffset, [0, 6])
  assert.equal(f.player.base.offset.y, 0)
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  const pose = f.motion.sourcePose()
  assert.deepEqual(pose.screenOffset, [0, 6])
  assert.equal(pose.animation.frame, 1)
  assert.equal(pose.animation.frameDurationMs, 58)
})

test('native logical crossing moves real tile and sector membership before later target center and Stand reset', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  f.frame()
  f.frame()
  assert.deepEqual(point(f), origin)
  assert.equal(f.motion.snapshot().locomotion.awaitingCenter, false)
  assert.deepEqual(f.frame(), { status: 'advanced', crossings: 1, segmentCompleted: false })
  const target = [origin[0] + 1, origin[1] + 1],
    state = f.motion.snapshot()
  assert.deepEqual(point(f), target)
  assert.deepEqual(state.locomotion.screenOffset, [0, -16])
  assert.equal(state.locomotion.awaitingCenter, true)
  assert.equal(state.segmentCompleted, false)
  assert.equal(f.map.getTile(...origin).Pc?.['0'] === f.player, false)
  assert.equal(f.map.getTile(...target).Pc['0'] === f.player, true)
  const sector = f.map.getSectorFromLocation(f.player.base.location)
  assert.equal(sector.entities.get('0') === f.player, true)
  assert.deepEqual(f.trace.at(-1).lights, ['move'])
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).pose.location, target)
  f.frame()
  f.frame()
  assert.deepEqual(f.frame(), { status: 'advanced', crossings: 0, segmentCompleted: true })
  assert.equal(f.motion.snapshot().locomotion.awaitingCenter, false)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 2])
  f.finish()
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
  assert.equal(aid(f), native(4, 0, 0))
  assert.equal(f.motion.sourcePose().animation, null)
})

test('synthetic even West direction validates both partial crossings and completes only at the full target center', async t => {
  const f = await fixture(t),
    target = [origin[0] - 1, origin[1] + 1]
  f.begin(target)
  const crossings: any[] = []
  for (let frame = 1; frame <= 8; frame++) {
    const result = f.frame(frame === 1 ? 0 : 58),
      s = f.motion.snapshot()
    if (result.crossings) crossings.push({ frame, point: point(f), offset: [...s.locomotion.screenOffset] })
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

test('straight continuation retains genuine frame deadline and overshoot while a completed-center turn recenters', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  for (let n = 0; n < 7; n++) f.frame(n ? 58 : 0)
  const before = f.motion.snapshot().locomotion
  f.continue([origin[0] + 2, origin[1] + 2])
  const straight = f.motion.snapshot().locomotion
  assert.equal(straight.frame, before.frame)
  assert.equal(straight.dueGameMs, before.dueGameMs)
  assert.deepEqual(straight.screenOffset, before.screenOffset)
  assert.equal(straight.direction, 4)
  assert.equal(f.frame(0).status, 'not-due')
  for (let n = 0; n < 7; n++) {
    const result = f.frame()
    if (result.segmentCompleted) break
  }
  assert.equal(f.motion.snapshot().segmentCompleted, true)
  const second = f.motion.snapshot().locomotion,
    current = point(f)
  f.continue([current[0] + 1, current[1]])
  const turn = f.motion.snapshot().locomotion
  assert.equal(turn.direction, 3)
  assert.equal(turn.frame, second.frame)
  assert.equal(turn.dueGameMs, second.dueGameMs)
  assert.deepEqual(turn.screenOffset, [0, 0])
})

test('not-due idle and blocked crossing outcomes are distinct and accept no rejected frame word or offset', async t => {
  const f = await fixture(t)
  assert.deepEqual(f.frame(0), { status: 'idle', crossings: 0, segmentCompleted: false })
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  const before = scalar(f),
    preparedWorlds = f.trace.length
  f.lights.renderState.write(f.player, 0x08000123)
  assert.deepEqual(f.frame(0), { status: 'not-due', crossings: 0, segmentCompleted: false })
  assert.deepEqual(scalar(f), before)
  assert.equal(f.lights.renderState.read(f.player), 0x08000123)
  assert.equal(f.trace.length, preparedWorlds, 'not-due clock performs no reference/ground/light world preparation')
  f.frame()
  f.frame()
  const accepted = scalar(f),
    tile = f.map.getTile(origin[0] + 1, origin[1] + 1)
  tile.blocked = true
  assert.deepEqual(f.frame(), { status: 'blocked', crossings: 0, segmentCompleted: false })
  assert.deepEqual(scalar(f), accepted)
  tile.blocked = false
  assert.equal(f.frame(0).status, 'advanced')
  assert.deepEqual(point(f), [origin[0] + 1, origin[1] + 1])
})

test('a genuine solid NPC on an intermediate tile blocks even-direction motion without target-only shortcuts', async t => {
  const f = await fixture(t, { motionBlockerAdjacent: true })
  f.begin([origin[0] + 1, origin[1] - 1])
  f.frame(0)
  f.frame()
  f.frame()
  const before = scalar(f)
  assert.equal(f.npc.base.location.x, origin[0] + 1)
  assert.equal(f.npc.base.location.y, origin[1])
  assert.deepEqual(f.frame(), { status: 'blocked', crossings: 0, segmentCompleted: false })
  assert.deepEqual(scalar(f), before)
  assert.deepEqual(point(f), origin)
  assert.equal(f.map.getTile(...origin).Pc['0'] === f.player, true)
})

test('late common failure restores word offset physical buckets clock reference ground and render and retries cleanly', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  f.frame()
  f.frame()
  f.lights.renderState.write(f.player, 0x08000123)
  const before = views(f),
    bucket = f.map.getTile(...origin).Pc,
    sector = f.map.getSectorFromLocation(f.player.base.location),
    sectorEntities = sector.entities
  f.fault()
  const tx = f.engine.prepareAdvance(58, (d: any) => {
    assert.equal(f.motion.stageFrame(d).crossings, 1)
  })
  assert.throws(() => tx.commit(), /late private motion world fault/)
  tx.rollback()
  assert.deepEqual(views(f), before)
  assert.equal(f.map.getTile(...origin).Pc === bucket, true)
  assert.equal(sector.entities === sectorEntities, true)
  f.fault(false)
  assert.equal(f.frame().crossings, 1)
  assert.deepEqual(point(f), [origin[0] + 1, origin[1] + 1])
})

test('missing finalizer and copied or revoked drafts cannot leave an accepted motion prefix', async t => {
  const f = await fixture(t),
    before = views(f)
  f.join(false)
  const tx = f.prepare((d: any) => {
    f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], d)
  })
  assert.throws(() => tx.commit(), /prefix|superseded|sealed/)
  tx.rollback()
  assert.deepEqual(views(f), before)
  f.join(true)
  let draft: any
  const good = f.prepare((d: any) => {
    draft = d
    f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], d)
  })
  good.rollback()
  assert.throws(() => f.motion.stageFrame(draft), /draft|active|capability|invocation/i)
  assert.throws(() => f.motion.stageFrame({ ...draft }), /draft|active|capability|invocation/i)
  f.begin([origin[0] + 1, origin[1] + 1])
  assert.equal(f.frame(0).status, 'advanced')
})

test('semantic gait frame writer requires exact bound genuine clips and source Inputs observes its admitted live frame', async t => {
  const f = await fixture(t)
  assert.throws(
    () =>
      f.prepare((d: any) => {
        f.aid.stagePcMotionFrame({ ...f.content }, 'walk', 4, 0, d)
      }),
    /bound|content/,
  )
  assert.throws(
    () =>
      f.prepare((d: any) => {
        f.aid.stagePcMotionFrame(f.content, 'walk', 4, 3, d)
      }),
    /frame exceeds/,
  )
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  assert.equal(api.readAuthorityOriginalPcMotionInputs(f.inputs).currentAid, native(4, 1))
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.throws(
    () => f.aid.pcCurrentAidSnapshot(),
    /standing PC current AID/,
    'active motion is explicitly outside the old standing checkpoint image',
  )
  f.content.dispose()
  assert.throws(() => f.motion.snapshot(), /disposed|content/)
})

// Keep the disposed owner itself alive while checking that it releases the
// source world. Explicit hook disposal avoids the outer TestContext retaining
// a still-registered cleanup closure, and no forced private field write occurs.
async function retiredOwner() {
  const hooks: (() => unknown)[] = [],
    t = {
      after(fn: () => unknown) {
        hooks.push(fn)
      },
    } as unknown as import('node:test').TestContext,
    f = await fixture(t),
    owner = f.motion,
    manager = new WeakRef(f.manager),
    maps = new WeakRef(f.maps),
    resources = new WeakRef(f.resources)
  for (const close of hooks.splice(0).reverse()) await close()
  return { owner, manager, maps, resources }
}
test('retaining a disposed private motion owner releases Manager maps Resources and source allocations', {
  skip: typeof global.gc !== 'function',
}, async () => {
  const retired = await retiredOwner()
  for (let n = 0; n < 4; n++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    global.gc!()
  }
  assert.deepEqual(
    {
      manager: retired.manager.deref() === undefined,
      maps: retired.maps.deref() === undefined,
      resources: retired.resources.deref() === undefined,
    },
    { manager: true, maps: true, resources: true },
  )
  assert.throws(() => retired.owner.snapshot(), /disposed/)
})

test('prepared interrupt retains accepted offset atomically retires the old deadline and restarts in a new valid direction', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  const before = f.motion.snapshot(),
    current = aid(f),
    clock = f.engine.clockMs
  f.lights.renderState.write(f.player, 0x08000123)
  const tx = f.prepare((d: any) => {
    assert.equal(f.motion.stageInterrupt(d), true)
    assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.player, d), native(4, 0, 0))
  })
  assert.equal(aid(f), current)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.equal(f.lights.renderState.read(f.player), 0x08000123)
  commit(tx)
  const stopped = f.motion.snapshot()
  assert.equal(stopped.revision, before.revision + 1)
  assert.deepEqual(point(f), origin)
  assert.deepEqual(stopped.locomotion, {
    version: 1,
    mode: null,
    direction: 4,
    frame: 0,
    dueGameMs: null,
    screenOffset: [0, 6],
    awaitingCenter: false,
    segmentTarget: null,
  })
  assert.equal(stopped.segmentCompleted, false)
  assert.equal(aid(f), native(4, 0, 0))
  assert.equal(f.lights.renderState.read(f.player), 0x123)
  assert.deepEqual(f.motion.sourcePose(), { screenOffset: [0, 6], direction: 4, animation: null })
  const captures = f.trace.length
  assert.deepEqual(f.frame(250), { status: 'idle', crossings: 0, segmentCompleted: false })
  assert.equal(f.engine.clockMs, clock + 2000)
  assert.deepEqual(f.motion.snapshot(), stopped)
  assert.equal(f.trace.length, captures, 'retired deadline cannot prepare another old frame')
  assert.equal(aid(f), native(4, 0, 0))
  // A fresh genuine segment reads the retained private offset. Gait switches
  // Stand -> Walk so frame0 is due NOW; turning does not fabricate a center.
  f.begin([origin[0] - 1, origin[1] - 1])
  const restarted = f.motion.snapshot()
  assert.equal(restarted.locomotion.direction, 0)
  assert.equal(restarted.locomotion.frame, 0)
  assert.equal(restarted.locomotion.dueGameMs, f.engine.clockMs)
  assert.deepEqual(restarted.locomotion.screenOffset, [0, 6])
  assert.equal(aid(f), native(0, 0))
  assert.deepEqual(f.frame(0), { status: 'advanced', crossings: 0, segmentCompleted: false })
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
  assert.equal(aid(f), native(0, 1))
  assert.equal(f.player.base.offset.y, 0)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
})

test('blocked route interrupt stops without a forced center and its retained frame cannot resume on clock advance', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  f.frame()
  f.frame()
  const tile = f.map.getTile(origin[0] + 1, origin[1] + 1)
  tile.blocked = true
  assert.deepEqual(f.frame(), { status: 'blocked', crossings: 0, segmentCompleted: false })
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 18])
  commit(
    f.prepare((d: any) => {
      assert.equal(f.motion.stageInterrupt(d), true)
    }),
  )
  assert.equal(f.motion.snapshot().locomotion.mode, null)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 18])
  assert.deepEqual(point(f), origin)
  assert.equal(aid(f), native(4, 0, 0))
  tile.blocked = false
  assert.equal(f.frame(250).status, 'idle')
  assert.deepEqual(point(f), origin)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 18])
  f.begin([origin[0] - 1, origin[1] - 1])
  assert.equal(f.motion.snapshot().locomotion.direction, 0)
  assert.equal(f.frame(0).status, 'advanced')
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 12])
})

test('late interrupt failure restores accepted Walk frame deadline offset and word before a clean cancellation retry', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  f.lights.renderState.write(f.player, 0x08000123)
  const before = views(f)
  f.fault()
  const tx = f.prepare((d: any) => {
    assert.equal(f.motion.stageInterrupt(d), true)
  })
  assert.throws(() => tx.commit(), /late private motion world fault/)
  tx.rollback()
  assert.deepEqual(views(f), before)
  f.fault(false)
  commit(
    f.prepare((d: any) => {
      assert.equal(f.motion.stageInterrupt(d), true)
    }),
  )
  assert.equal(f.motion.snapshot().locomotion.mode, null)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.equal(aid(f), native(4, 0, 0))
  assert.equal(f.lights.renderState.read(f.player), 0x123)
})

test('bound genuine PC Walk admits transactional PC effects while preserving NPC lanes and rejecting standing save images', async t => {
  const f = await fixture(t, { sourceBlitScale: 100 }),
    backend = new api.Backend(f.backendOptions)
  t.after(() => backend.dispose())
  const context = { epoch: 1, revision: 1, mapId: f.map.id },
    target = f.npc.sourcePath
  commit(
    f.prepare((draft: any) => {
      f.pool.playSpellComponent(target, 150, 2, draft)
    }),
  )
  const initial = f.pool.currentWordPresentation(context),
    words = f.pool.currentWords(target)
  assert.equal(initial.lanes.length, 2)
  assert.deepEqual(
    initial.lanes.map((row: any) => [row.actorId, row.kind, row.frame]),
    [
      [target, 'fore', 0],
      [target, 'back', 0],
    ],
  )
  assert.equal(initial.sequence, 1)
  assert.equal(initial.animationMs, 0)
  f.begin([origin[0] + 1, origin[1] + 1])
  assert.equal(f.motion.sourcePose().animation.mode, 'walk')
  assert.doesNotThrow(() => backend.validate())
  f.pool.assertBindings(f.map, [
    { id: '0', entity: f.player },
    { id: target, entity: f.npc },
  ])
  assert.deepEqual(
    f.pool.currentWordPresentation(context),
    initial,
    'same genuine bound Walk does not reset retained NPC lanes',
  )
  f.frame(0)
  assert.equal(aid(f), native(4, 1))
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.doesNotThrow(() => backend.validate())
  assert.deepEqual(f.pool.currentWordPresentation(context), initial)
  assert.deepEqual(f.pool.currentWords(target), words, 'PC frames do not reseed native overlay words or their clock')
  const pose = f.motion.sourcePose(),
    wordBefore = aid(f),
    effect = f.prepare((draft: any) => {
      f.pool.playSpellComponent('0', 150, 2, draft)
    })
  effect.commit()
  assert.equal(f.pool.currentWordPresentation(context).lanes.filter((row: any) => row.actorId === '0').length, 2)
  assert.deepEqual(f.motion.sourcePose(), pose)
  assert.equal(aid(f), wordBefore)
  const npcWords = f.pool.currentWords(target)
  for (const key of ['fore', 'back', 'underlay', 'animationMs']) assert.deepEqual(npcWords[key], words[key])
  effect.preflightRollback()
  effect.rollback()
  assert.deepEqual(f.pool.currentWordPresentation(context), initial)
  assert.throws(
    () => f.aid.pcCurrentAidSnapshot(),
    /standing PC current AID/,
    'the old standing image cannot save active motion',
  )
  assert.doesNotThrow(() => backend.validate())
  assert.deepEqual(f.pool.currentWordPresentation(context), initial)
  f.content.dispose()
  assert.throws(() => backend.validate(), /disposed|content/)
  assert.throws(() => f.pool.currentWordPresentation(context), /disposed|content/)
})

// Independently authored ten-frame native ART, converted and captured by the
// real content fixture. The odd42:22 sums exercise residual continuation;
// these vectors are not copied from an original game clip.
function authoredOddDriftMotions(): readonly (readonly (readonly [number, number])[])[] {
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
test('authored odd native clip continues thirty two genuine segments through actual off axis crossings', async t => {
  const f = await fixture(t, {}, authoredOddDriftMotions()),
    handle = f.references.handleFor(f.player)
  let completed = 0,
    frames = 0,
    offAxis = false
  f.begin([origin[0], origin[1] - 1])
  while (completed < 32) {
    let done = false
    for (let update = 0; update < 20; update++) {
      const previous = point(f),
        result = f.frame(frames === 0 ? 0 : 58),
        current = point(f)
      frames++
      assert.equal(result.status, 'advanced', 'genuine due native frame advances')
      assert.equal(current[1] <= previous[1], true, 'north progression never reverses')
      if (current[0] !== previous[0]) offAxis = true
      assert.equal(f.references.resolve(handle).entity === f.player, true, 'same live player allocation')
      assert.deepEqual(f.order.read(handle).pose.location, current, 'Ground follows actual kernel tile')
      assert.deepEqual(
        f.order.read(handle).facts.screenOffset,
        f.motion.sourceOffset(f.player),
        'Ground follows accepted residual',
      )
      assert.equal(f.map.getTile(...current).Pc?.['0'] === f.player, true, 'actual physical bucket owns player')
      assert.equal(
        f.player.base.offset.x === 0 && f.player.base.offset.y === 0,
        true,
        'supplier Base offset stays unchanged',
      )
      await new Promise<void>(resolve => setImmediate(resolve))
      if (result.segmentCompleted) {
        done = true
        break
      }
    }
    assert.equal(done, true, 'bounded clip reaches its genuine directional center')
    completed++
    if (completed < 32) {
      const current = point(f)
      f.continue([current[0], current[1] - 1])
    }
  }
  assert.equal(offAxis, true, 'native residual produced a genuine off-axis tile crossing')
  assert.equal(completed, 32)
  assert.equal(frames <= 640, true)
  assert.equal(f.motion.snapshot().segmentCompleted, true)
  const accepted = f.motion.sourceOffset(f.player)
  f.finish()
  assert.equal(f.motion.snapshot().locomotion.mode, null)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
  assert.equal(accepted.every(Number.isSafeInteger), true, 'pre-finish residual is the kernel result')
})

test('actual diagonal corners and reserved crossing points block before commit then retry through the same genuine frame', async t => {
  const f = await fixture(t),
    target = [origin[0] + 1, origin[1] + 1]
  assert.deepEqual(
    [f.npc.base.location.x, f.npc.base.location.y],
    [origin[0] + 2, origin[1]],
    'positive fixture source MOB is outside the real diagonal corners',
  )
  f.begin(target)
  f.frame(0)
  f.frame()
  f.frame()
  const before = scalar(f),
    bucket = f.map.getTile(...origin).Pc,
    reserved: number[][] = []
  assert.deepEqual(
    f.frame(58, (point: readonly [number, number]) => {
      reserved.push([...point])
      return true
    }),
    { status: 'blocked', crossings: 0, segmentCompleted: false },
  )
  assert.deepEqual(reserved, [[origin[0], origin[1] + 1]], 'first actual corner is the reservation operand')
  assert.deepEqual(scalar(f), before)
  assert.equal(f.map.getTile(...origin).Pc === bucket, true, 'blocked frame retains original physical bucket')
  const corner = f.map.getTile(origin[0] + 1, origin[1])
  corner.blocked = true
  let queries = 0
  try {
    assert.equal(
      f.frame(0, () => {
        queries++
        return false
      }).status,
      'blocked',
    )
  } finally {
    corner.blocked = false
  }
  assert.equal(queries, 0, 'fresh actual corner collision precedes unknown reservation callback')
  assert.deepEqual(scalar(f), before)
  const accepted: number[][] = [],
    result = f.frame(0, (point: readonly [number, number]) => {
      assert.equal(Object.isFrozen(point), true)
      accepted.push([...point])
      return false
    })
  assert.equal(result.crossings, 1)
  assert.deepEqual(point(f), target)
  assert.deepEqual(
    accepted.slice(0, 3),
    [[origin[0], origin[1] + 1], [origin[0] + 1, origin[1]], target],
    'both actual corners and actual destination are reviewed in order',
  )
  assert.equal(
    accepted.every(row => row.length === 2 && row.every(Number.isSafeInteger)),
    true,
  )
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).pose.location, target)
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('unknown reservation results source mutation and late reservation changes cannot escape full frame rollback and retry', async t => {
  const f = await fixture(t)
  f.begin([origin[0], origin[1] - 1])
  f.frame(0)
  f.frame()
  const before = views(f),
    offset = f.player.base.offset
  for (const observe of [
    () => undefined,
    () => Promise.resolve(false),
    () => {
      throw Error('owned reservation fault')
    },
  ]) {
    assert.throws(() => f.frame(58, observe as unknown as () => boolean), /reservation|owned reservation fault/)
    assert.deepEqual(views(f), before, 'failed unknown provider leaves full common preimage')
    await new Promise<void>(resolve => setImmediate(resolve))
  }
  let calls = 0
  try {
    assert.throws(
      () =>
        f.frame(58, () => {
          calls++
          offset.x = 1
          return false
        }),
      /immutable supplier offset changed/,
    )
  } finally {
    offset.x = 0
  }
  assert.equal(calls, 1, 'full post-close rejects before another callback can repair the source')
  assert.deepEqual(views(f), before)
  let reserved = false
  const stale = f.engine.prepareAdvance(58, (draft: any) => {
    assert.equal(f.motion.stageFrame(draft, () => reserved).crossings, 1)
  })
  reserved = true
  assert.throws(() => stale.commit(), /current crossing became blocked/)
  stale.rollback()
  reserved = false
  assert.deepEqual(views(f), before, 'reservation is reobserved at sealed commit')
  const destination = f.map.getTile(origin[0], origin[1] - 1),
    wasBlocked = destination.blocked
  const blocked = f.engine.prepareAdvance(58, (draft: any) => {
    assert.equal(f.motion.stageFrame(draft, () => false).crossings, 1)
  })
  destination.blocked = true
  try {
    assert.throws(() => blocked.commit(), /current crossing became blocked/)
    blocked.rollback()
  } finally {
    destination.blocked = wasBlocked
  }
  assert.deepEqual(views(f), before, 'a changed destination leaves the prepared frame unapplied')
  f.fault()
  const late = f.engine.prepareAdvance(58, (draft: any) => {
    assert.equal(f.motion.stageFrame(draft, () => false).crossings, 1)
  })
  assert.throws(() => late.commit(), /late private motion world fault/)
  late.rollback()
  f.fault(false)
  assert.deepEqual(
    views(f),
    before,
    'real common failure restores word residual physical pose clock and derived owners',
  )
  assert.equal(f.frame(58, () => false).crossings, 1)
  assert.deepEqual(point(f), [origin[0], origin[1] - 1])
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).pose.location, point(f))
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('stationary attack target metadata authenticates actual PC motion and refuses its independent pending pose', async t => {
  const f = await fixture(t),
    expected = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      references: f.references,
    },
    before = scalar(f)
  api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, expected)
  let getters = 0
  const proxy = new Proxy(
      {},
      {
        get() {
          getters++
          throw Error('metadata getter must not run')
        },
      },
    ),
    fake = Object.create(api.PcMotion.prototype)
  assert.throws(
    () => api.assertAuthorityOriginalPcMotionTargetInputMetadata(fake, proxy),
    /private|instance|scope|world owner/i,
  )
  assert.throws(() => api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, proxy), /tuple|metadata/i)
  assert.equal(getters, 0)
  assert.throws(
    () => api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, { ...expected, references: {} }),
    /tuple/i,
  )
  const pending = f.prepare((draft: any) => {
    assert.equal(f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft), true)
    assert.throws(() => api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, expected), /pending PC pose/)
    assert.throws(
      () => api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, expected, f.world, draft),
      /pending PC pose/,
      'same draft cannot enroll ordinary walking as a stationary turn',
    )
    assert.throws(
      () => api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, expected, proxy, draft),
      /pending PC pose/,
    )
    assert.throws(
      () => api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, expected, proxy, proxy),
      /pending PC pose/,
    )
    assert.equal(getters, 0)
  })
  assert.throws(() => api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, expected), /pending PC pose/)
  pending.rollback()
  api.assertAuthorityOriginalPcMotionTargetInputMetadata(f.motion, expected)
  assert.deepEqual(scalar(f), before)
})
