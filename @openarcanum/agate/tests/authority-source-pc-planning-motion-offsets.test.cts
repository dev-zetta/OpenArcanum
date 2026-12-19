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
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/AuthorityOriginalPcMotion'",
        "export * from './server/authority/AuthorityOriginalCurrentAid'",
        "export * from './server/authority/OriginalPcMotionContent'",
        "export {default as PcMotion,assertAuthorityOriginalPcMotionBindings} from './server/authority/AuthorityOriginalPcMotion'",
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
async function fixture(t: import('node:test').TestContext, options: { sourceBlitScale?: number } = {}) {
  let owner: any = null
  const f = await createOriginalPcMotionContentWorld(t, api, {
      ...options,
      pcCurrentAid: true,
      motionOccupancy: true,
      sourceOffset: actor => (owner ? api.PcMotion.prototype.sourceOffset.call(owner, actor) : null),
    }),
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
    frame(elapsed = 58) {
      let result: any
      commit(
        f.engine.prepareAdvance(elapsed, (d: any) => {
          result = motion.stageFrame(d)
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

const adjacent = (f: any): [number, number] => [f.player.base.location.x + 1, f.player.base.location.y + 1]
const expected = (f: any) => ({
  manager: f.manager,
  map: f.map,
  player: f.player,
  scripts: f.scripts,
  resources: f.resources,
  references: f.references,
  currentAid: f.aid,
  inputs: f.inputs,
})
const aidExpected = (f: any) => ({
  manager: f.manager,
  map: f.map,
  player: f.player,
  scripts: f.scripts,
  resources: f.resources,
  content: f.lightContent,
})
test('PC private offset and actual CurrentAid word are independently captured after a genuine accepted Walk frame', async t => {
  const f = await fixture(t)
  f.begin(adjacent(f))
  f.frame()
  const offset = [...f.motion.sourceOffset(f.player)],
    current = aid(f)
  assert.notEqual(current, 0x28002000)
  let motion: any, word: any, retained: any
  try {
    const tx = f.prepare((draft: any) => {
      retained = draft
      motion = api.captureAuthorityOriginalPcMotionPlanningState(f.motion, expected(f), draft)
      word = api.captureAuthorityOriginalCurrentAidPlanningState(f.aid, aidExpected(f), draft)
      assert.deepEqual(motion.row.offset, offset)
      assert.equal(motion.row.currentAid, null)
      const selected = word.rows.find((row: any) => row.actor.deref() === f.player)
      assert.equal(selected.currentAid, current)
      assert.equal(selected.offset, null)
      api.assertAuthorityOriginalPcMotionPlanningState(motion, f.motion, draft, 'pre-motion')
      api.assertAuthorityOriginalCurrentAidPlanningState(word, f.aid, draft, 'pre-motion')
      assert.throws(
        () => api.captureAuthorityOriginalPcMotionPlanningState(f.motion, { ...expected(f), inputs: {} }, draft),
        /another supplier tuple/,
      )
    })
    tx.rollback()
    api.assertAuthorityOriginalPcMotionPlanningState(motion, f.motion, retained, 'outer-undo')
    api.assertAuthorityOriginalCurrentAidPlanningState(word, f.aid, retained, 'outer-undo')
  } finally {
    motion?.dispose()
    word?.dispose()
  }
})
test('PC and CurrentAid private before images survive revoked preparation and real common late undo without accepting installed state', async t => {
  const f = await fixture(t),
    before = scalar(f)
  let motion: any,
    word: any,
    retained: any,
    observed = false
  const original = f.engine.host.prepareFinalizedWorld
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    const common = original(draft)
    return api.prepareAuthorityWorldCommit([
      common,
      {
        preflightApply() {
          api.assertAuthorityOriginalPcMotionPlanningState(motion, f.motion, draft, 'pre-motion')
          api.assertAuthorityOriginalCurrentAidPlanningState(word, f.aid, draft, 'pre-motion')
        },
        apply() {
          observed = true
          assert.throws(
            () => api.assertAuthorityOriginalPcMotionPlanningState(motion, f.motion, draft, 'pre-motion'),
            /private prefix changed/,
          )
          assert.throws(
            () => api.assertAuthorityOriginalCurrentAidPlanningState(word, f.aid, draft, 'outer-undo'),
            /private prefix changed|not fully rewound/,
          )
          throw Error('late genuine PC planning undo')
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
      motion = api.captureAuthorityOriginalPcMotionPlanningState(f.motion, expected(f), draft)
      word = api.captureAuthorityOriginalCurrentAidPlanningState(f.aid, aidExpected(f), draft)
      f.motion.stageBeginSegment(adjacent(f), draft)
      api.assertAuthorityOriginalPcMotionPlanningState(motion, f.motion, draft, 'pre-motion')
      api.assertAuthorityOriginalCurrentAidPlanningState(word, f.aid, draft, 'pre-motion')
    })
    assert.throws(() => tx.commit(), /late genuine PC planning undo/)
    assert.equal(observed, true)
    api.assertAuthorityOriginalPcMotionPlanningState(motion, f.motion, retained, 'outer-undo')
    api.assertAuthorityOriginalCurrentAidPlanningState(word, f.aid, retained, 'outer-undo')
    assert.deepEqual(scalar(f), before)
    motion.dispose()
    word.dispose()
    f.engine.host.prepareFinalizedWorld = original
    f.begin(adjacent(f))
  } finally {
    motion?.dispose()
    word?.dispose()
    f.engine.host.prepareFinalizedWorld = original
  }
})
