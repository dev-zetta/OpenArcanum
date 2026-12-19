// SPDX-License-Identifier: GPL-3.0-or-later
// Fixed published source roster, actual native-byte source/ART and one
// ordinary light candidate. No Server fast-path or performance claim.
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
        "export {default as PcMotion,assertAuthorityOriginalPcMotionBindings} from './server/authority/AuthorityOriginalPcMotion'",
        "export {default as SpatialJournal} from './server/authority/AuthoritySpatialJournal'",
        "export {captureAuthorityRosterVersion} from './server/authority/AuthorityRosterVersion'",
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
        "export {OriginalObjectPool} from '@openarcanum/original-formats/maps/OriginalObjectPool'",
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
async function fixture(t: import('node:test').TestContext, completePopulationReviews = false, ownedRegistry = false) {
  let owner: any = null
  let observeOffset: ((actor: any) => void) | undefined
  // Keep the east corner free for the genuine first diagonal crossing (v9).
  // This position enters the source record before capture; no runtime teleport.
  const f = await createOriginalPcMotionContentWorld(t, api, {
      pcCurrentAid: true,
      motionOccupancy: true,
      motionNpcLocation: [origin[0] + 2, origin[1]],
      completePopulationReviews,
      ownedRegistry,
      sourceOffset: actor => {
        observeOffset?.(actor)
        return owner ? api.PcMotion.prototype.sourceOffset.call(owner, actor) : null
      },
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
  const journal = new api.SpatialJournal({
      manager: f.manager,
      maps: f.maps,
      references: f.references,
      order: f.order,
    }),
    counts = { universes: 0, seeds: 0, frames: 0 },
    prepareUniverse = f.references.prepareUniverse,
    captureSeed = f.seeds.capture
  f.references.prepareUniverse = function (...args: any[]) {
    counts.universes++
    return Reflect.apply(prepareUniverse, this, args)
  }
  f.seeds.capture = function (...args: any[]) {
    counts.seeds++
    return Reflect.apply(captureSeed, this, args)
  }
  let lateFault = false,
    join = true,
    lastDraft: any,
    lastLight: any,
    legacy = false,
    commuting = false,
    prefix: any,
    beforeLight: (() => void) | undefined,
    beforePhysical: (() => void) | undefined
  let versioned = false,
    versionedFrames = 0
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    lastDraft = draft
    if (!join) return undefined
    const participants: any[] = []
    try {
      const spatial = motion.hasDraftOperations(draft) ? motion.prepareFinalizedWorld(draft) : undefined,
        moves = spatial?.movementOperations ?? [],
        operations = spatial?.lightOperations ?? [],
        needs =
          !!spatial ||
          f.lights.hasOverlayLightOperations(draft) ||
          f.aid.hasPcCurrentAidOperations(draft) ||
          f.pool.hasCurrentWordOperations(draft)
      if (!needs) return undefined
      if (spatial) {
        if (beforePhysical)
          participants.push({
            preflightApply() {},
            apply() {
              beforePhysical?.()
            },
            preflightRollback() {},
            rollback() {},
            publish() {},
            discard() {},
          })
        participants.push(spatial)
      }
      beforeLight?.()
      if (legacy) {
        const reference = f.references.prepareUniverse(f.manager.entities, f.mint())
        participants.push(
          reference,
          journal.prepare(
            moves.map((movement: any) => ({ kind: 'move', movement })),
            { allocations: reference.allocations, registry: f.manager.entities },
          ),
        )
        lastLight = f.population(reference, draft, operations)
      } else {
        const lightOptions = {
          references: f.references,
          registry: f.manager.entities,
          draft,
          operations: prefix ? operations.map((operation: any) => ({ ...operation, prefix })) : operations,
          ...(commuting ? { commutingActor: f.player } : {}),
        }
        const roster = versioned && spatial && moves.length <= 1 && api.captureAuthorityRosterVersion(f.manager)
        lastLight =
          roster &&
          (moves.length === 0
            ? f.lights.tryPrepareWalkWordFrame(lightOptions, roster)
            : operations[0]?.kind === 'move'
              ? f.lights.tryPrepareWalkTileFrame(lightOptions, roster)
              : f.lights.tryPrepareWalkOffsetFrame(lightOptions, roster))
        if (lastLight) {
          const first = participants.length
          participants.push(lastLight)
          if (moves.length)
            participants.splice(
              first,
              0,
              operations[0]?.kind === 'move'
                ? journal.prepareWalkTile(moves[0], roster)
                : journal.prepareWalkOffset(moves[0], roster),
            )
          versionedFrames++
        } else {
          participants.push(journal.prepare(moves.map((movement: any) => ({ kind: 'move', movement }))))
          lastLight = f.lights.prepareSourceFrame(lightOptions)
          participants.push(lastLight)
        }
        counts.frames++
      }
      if (legacy) participants.push(lastLight)
      const word = f.aid.preparePcCurrentAidFinalizedWorld(draft),
        overlays = f.pool.prepareFinalizedWorld(draft)
      if (word) participants.push(word)
      if (overlays) participants.push(overlays)
      if (lateFault)
        participants.push({
          preflightApply() {},
          apply() {
            throw Error('late fixed-roster source frame fault')
          },
          preflightRollback() {},
          rollback() {},
          publish() {},
          discard() {},
        })
      return api.prepareAuthorityWorldCommit(participants)
    } catch (error) {
      for (const participant of participants.reverse()) participant.discard()
      throw error
    }
  }
  return {
    ...f,
    content,
    motion,
    counts,
    begin(target: number[]) {
      commit(
        f.prepare((draft: any) => {
          assert.equal(motion.stageBeginSegment(target, draft), true)
        }),
      )
    },
    frame(elapsed = 58) {
      let result: any
      commit(
        f.engine.prepareAdvance(elapsed, (draft: any) => {
          result = motion.stageFrame(draft)
        }),
      )
      return result
    },
    finish() {
      commit(
        f.prepare((draft: any) => {
          assert.equal(motion.stageFinishSegment(draft), true)
        }),
      )
    },
    continue(target: number[]) {
      commit(
        f.prepare((draft: any) => {
          assert.equal(motion.stageContinueSegment(target, draft), true)
        }),
      )
    },
    prefix(value: any) {
      prefix = value
    },
    commuting(value = true) {
      commuting = value
    },
    fault(value = true) {
      lateFault = value
    },
    join(value: boolean) {
      join = value
    },
    legacy(value: boolean) {
      legacy = value
    },
    beforeLight(value?: () => void) {
      beforeLight = value
    },
    beforePhysical(value?: () => void) {
      beforePhysical = value
    },
    observeOffset(value?: (actor: any) => void) {
      observeOffset = value
    },
    versioned(value: boolean) {
      versioned = value
    },
    versionedFrames: () => versionedFrames,
    lastDraft: () => lastDraft,
    lastLight: () => lastLight,
  }
}
function projection(f: any) {
  return {
    lights: JSON.stringify(f.lights.snapshot()),
    refs: JSON.stringify(f.references.snapshot()),
    point: point(f),
    offset: [...f.motion.sourceOffset(f.player)],
    render: f.lights.renderState.read(f.player),
  }
}
function view(f: any) {
  const state = f.motion.snapshot(),
    handle = f.references.handleFor(f.player),
    ground = f.order.read(handle)
  return {
    ...projection(f),
    aid: aid(f),
    clock: f.engine.clockMs,
    motion: state,
    ground: { pose: ground.pose, offset: ground.facts.screenOffset },
  }
}

test('fixed-roster source frame commits authentic offsets words and masks without minting references seeds or allocations', async t => {
  const f = await fixture(t),
    revision = f.references.allocationRevision(),
    handle = f.references.handleFor(f.player),
    row = f.references.allocationRow(handle),
    render = f.lights.renderState
  render.write(f.player, 0x08000123)
  const tx = f.prepare((draft: any) => {
    assert.equal(f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft), true)
  })
  assert.equal(f.counts.frames, 1)
  assert.equal(render.read(f.player), 0x08000123)
  assert.equal(aid(f), 0x28002000)
  assert.equal(f.lastLight().rollbackBarrier, true)
  f.lastLight().preflightApply()
  assert.throws(
    () => f.lastLight().apply(),
    /source frame lost its exact overlay prefix/,
    'generic overlay receipt must install before common light apply',
  )
  tx.commit()
  assert.throws(() => f.lastLight().discard(), /undo or publish an installed source frame/)
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(render.read(f.player), 0x123)
  render.write(f.player, 0x08000123)
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(render.read(f.player), 0x123)
  assert.equal(aid(f), native(4, 1))
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.deepEqual(point(f), origin)
  assert.deepEqual(f.order.read(handle).facts.screenOffset, [0, 6])
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.deepEqual(f.references.handleFor(f.player), handle)
  assert.equal(f.references.allocationRow(handle).row.incarnation, row.row.incarnation)
  assert.deepEqual(f.counts, { universes: 0, seeds: 0, frames: 2 })
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  const owner = f.lights.snapshot().owners.find((value: any) => value.sourcePath === f.player.sourcePath)
  assert.equal(
    owner.state.nodes.some((node: any) => !!node),
    true,
  )
  for (const node of owner.state.nodes) if (node) assert.deepEqual(node.offset, [0, 6])
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.deepEqual([f.player.base.offset.x, f.player.base.offset.y], [0, 0])
})

test('fixed-roster source offset and overlay-removal order matches the complete population candidate exactly', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.lights.renderState.write(f.player, 0x88000123)
  const baseline = projection(f),
    action = (draft: any) => {
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
      f.lights.stageOverlayLightRemoval(f.player, 0, draft)
    }
  const tx = f.engine.prepareAdvance(0, action)
  tx.commit()
  const fast = projection(f)
  assert.equal(fast.render >>> 0, 0x80000123)
  assert.equal(fast.render & 0x08000000, 0, 'word setter clears bit27 while synchronization restores bit31')
  assert.equal(
    f.lights.snapshot().owners.find((row: any) => row.sourcePath === f.player.sourcePath).state.fields[1].aid,
    0xffffffff,
  )
  tx.rollback()
  assert.deepEqual(projection(f), baseline)
  f.legacy(true)
  const old = f.engine.prepareAdvance(0, action)
  old.commit()
  assert.deepEqual(projection(f), fast, 'same exact ordered native operations and source prefix')
  old.rollback()
  assert.deepEqual(projection(f), baseline)
  f.legacy(false)
  commit(f.engine.prepareAdvance(0, action))
  assert.deepEqual(projection(f), fast)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('versioned Walk offset matches the full frame and preserves a newer render word on rejection', async t => {
  const f = await fixture(t, true, true),
    render = f.lights.renderState
  f.begin([origin[0] + 1, origin[1] + 1])
  const prepare = () =>
    f.engine.prepareAdvance(0, (draft: any) => {
      const result = f.motion.stageFrame(draft)
      assert.equal(result.status, 'advanced')
      assert.equal(result.crossings, 0)
    })
  const snapshot = () => ({
    world: projection(f),
    clock: f.engine.clockMs,
    aid: aid(f),
    ground: JSON.stringify(f.order.snapshot()),
  })
  const before = snapshot(),
    beforeMotion = f.motion.snapshot()
  f.versioned(true)
  const fast = prepare()
  fast.commit()
  assert.equal(f.versionedFrames(), 1)
  const expected = snapshot()
  fast.rollback()
  assert.deepEqual(snapshot(), before)

  f.versioned(false)
  const full = prepare()
  full.commit()
  assert.deepEqual(snapshot(), expected)
  full.rollback()
  assert.deepEqual(snapshot(), before)

  f.versioned(true)
  const word = (render.read(f.npc) ^ 1) >>> 0
  f.beforePhysical(() => render.write(f.npc, word))
  const stale = prepare()
  assert.throws(() => stale.commit(), /expired prepared state|prepared state was superseded/)
  stale.rollback()
  f.beforePhysical()
  assert.equal(render.read(f.npc), word)
  assert.deepEqual(f.motion.snapshot(), beforeMotion)
  assert.equal(JSON.stringify(f.order.snapshot()), before.ground)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  commit(prepare())
  assert.equal(f.versionedFrames(), 3)
  assert.equal(render.read(f.npc), word)
  assert.deepEqual(f.motion.sourceOffset(f.player), expected.world.offset)
})

test('versioned word-only Walk continuation keeps the accepted pose and rejects late render changes', async t => {
  const f = await fixture(t, true, true),
    target = [origin[0] + 1, origin[1] + 1]
  f.begin(target)
  for (let i = 0; i < 7; i++) f.frame(i ? 58 : 0)
  const next = [target[0] + 1, target[1] + 1],
    before = view(f),
    prepare = () =>
      f.prepare((draft: any) => {
        assert.equal(f.motion.stageContinueSegment(next, draft), true)
      })
  f.versioned(true)
  const stale = prepare(),
    render = f.lights.renderState,
    word = (render.read(f.npc) ^ 1) >>> 0
  render.write(f.npc, word)
  assert.throws(
    () => stale.commit(),
    /canonical render words changed|expired prepared state|prepared state was superseded/,
  )
  stale.rollback()
  assert.deepEqual(f.motion.snapshot(), before.motion)
  assert.equal(render.read(f.npc), word)
  commit(prepare())
  assert.equal(f.versionedFrames(), 2)
  const after = view(f)
  assert.deepEqual(after.offset, before.offset)
  assert.equal(after.aid, before.aid)
  assert.equal(after.motion.locomotion.frame, before.motion.locomotion.frame)
  assert.equal(after.motion.locomotion.dueGameMs, before.motion.locomotion.dueGameMs)
  assert.equal(f.counts.universes, 0)
  assert.equal(f.counts.seeds, 0)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('source frames refresh independently written words and reject a write during reused image preparation', async t => {
  const f = await fixture(t, true, true),
    render = f.lights.renderState
  f.begin([origin[0] + 1, origin[1] + 1])
  const prepare = f.lights.prepareSourceFrame
  let preparing = false,
    wrote = false
  f.lights.prepareSourceFrame = function (...args: any[]) {
    preparing = true
    try {
      return Reflect.apply(prepare, this, args)
    } finally {
      preparing = false
    }
  }
  let mapReads = 0
  const getMap = f.maps.get
  f.maps.get = function (id: string) {
    if (preparing) mapReads++
    return getMap.call(this, id)
  }
  const countPreparationReads = () => {
    mapReads = 0
    const tx = f.engine.prepareAdvance(0, (draft: any) => {
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
    })
    tx.rollback()
    return mapReads
  }
  try {
    const cached = countPreparationReads(),
      word = render.read(f.npc)
    render.write(f.npc, (word ^ 1) >>> 0)
    render.write(f.npc, word)
    const refreshed = countPreparationReads()
    assert.ok(cached < refreshed, `unchanged image avoids live map reads (${cached} vs ${refreshed})`)
  } finally {
    delete f.maps.get
  }
  render.write(f.npc, 0x123)
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(render.read(f.npc), 0x123)

  f.observeOffset(actor => {
    if (preparing && actor === f.npc && !wrote) {
      wrote = true
      render.write(f.npc, 0x456)
    }
  })
  const before = f.motion.snapshot()
  try {
    assert.throws(() => f.frame(), /canonical render words changed while preparing source frame/)
  } finally {
    f.observeOffset()
    delete f.lights.prepareSourceFrame
  }
  assert.equal(wrote, true)
  assert.equal(render.read(f.npc), 0x456)
  assert.deepEqual(f.motion.snapshot(), before)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.equal(f.frame().status, 'advanced')
  assert.equal(render.read(f.npc), 0x456)
})

test('fixed-roster source crossing and late failure rewind physical buckets ground word clock render and deadline before retry', async t => {
  const f = await fixture(t),
    revision = f.references.allocationRevision()
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  f.frame()
  f.frame()
  f.lights.renderState.write(f.player, 0x08000123)
  const before = view(f),
    bucket = f.map.getTile(...origin).Pc,
    sector = f.map.getSectorFromLocation(f.player.base.location),
    entities = sector.entities
  f.fault()
  const tx = f.engine.prepareAdvance(58, (draft: any) => {
    assert.equal(f.motion.stageFrame(draft).crossings, 1)
  })
  assert.throws(() => tx.commit(), /late fixed-roster source frame fault/)
  tx.rollback()
  assert.deepEqual(view(f), before)
  assert.equal(f.map.getTile(...origin).Pc === bucket, true)
  assert.equal(sector.entities === entities, true)
  assert.equal(f.references.allocationRevision() === revision, true)
  f.fault(false)
  assert.equal(f.frame().crossings, 1)
  assert.deepEqual(point(f), [origin[0] + 1, origin[1] + 1])
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).pose.location, point(f))
  assert.deepEqual(f.counts.universes, 0)
  assert.equal(f.counts.seeds, 0)
})

test('versioned same-sector Walk crossing matches the full frame and rewinds its Ground and Light state', async t => {
  const f = await fixture(t, true, true)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.frame(0)
  f.frame()
  f.frame()
  const snapshot = () => ({
    ...projection(f),
    ground: JSON.stringify(f.order.snapshot()),
    aid: aid(f),
    clock: f.engine.clockMs,
  })
  const before = snapshot(),
    beforeMotion = f.motion.snapshot(),
    prepare = () =>
      f.engine.prepareAdvance(58, (draft: any) => {
        assert.equal(f.motion.stageFrame(draft).crossings, 1)
      })
  f.versioned(true)
  const fast = prepare()
  fast.commit()
  assert.equal(f.versionedFrames(), 1)
  const expected = snapshot()
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).pose.location, [origin[0] + 1, origin[1] + 1])
  fast.rollback()
  assert.deepEqual(snapshot(), before)

  f.versioned(false)
  const full = prepare()
  full.commit()
  assert.deepEqual(snapshot(), expected)
  full.rollback()
  assert.deepEqual(snapshot(), before)

  f.versioned(true)
  const stale = prepare(),
    render = f.lights.renderState,
    word = (render.read(f.npc) ^ 1) >>> 0
  render.write(f.npc, word)
  assert.throws(
    () => stale.commit(),
    /canonical render words changed|expired prepared state|prepared state was superseded/,
  )
  stale.rollback()
  assert.deepEqual(f.motion.snapshot(), beforeMotion)
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).pose.location, origin)
  commit(prepare())
  assert.equal(f.versionedFrames(), 3)
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).pose.location, [origin[0] + 1, origin[1] + 1])
  assert.equal(render.read(f.npc), word)
  assert.equal(f.counts.universes, 0)
  assert.equal(f.counts.seeds, 0)
})

test('straight continuation consumes a real equal-word invalidation without rebuilding its published roster', async t => {
  const f = await fixture(t)
  f.begin([origin[0] + 1, origin[1] + 1])
  for (let i = 0; i < 7; i++) f.frame(i ? 58 : 0)
  const before = f.motion.snapshot().locomotion,
    word = aid(f),
    revision = f.references.allocationRevision()
  f.lights.renderState.write(f.player, 0x08000123)
  f.continue([origin[0] + 2, origin[1] + 2])
  const after = f.motion.snapshot().locomotion
  assert.equal(aid(f), word)
  assert.equal(after.frame, before.frame)
  assert.equal(after.dueGameMs, before.dueGameMs)
  assert.deepEqual(after.screenOffset, before.screenOffset)
  assert.equal(f.lights.renderState.read(f.player), 0x123)
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.equal(f.counts.universes, 0)
  assert.equal(f.counts.seeds, 0)
})

test('source frame requires one genuine private prefix and rejects copied revoked duplicated and non-motion operation grants', async t => {
  const f = await fixture(t),
    make = (draft: any, operations: any[] = []) => ({
      references: f.references,
      registry: f.manager.entities,
      draft,
      operations,
    }),
    foreign = new api.References({
      manager: f.manager,
      maps: f.maps,
      universe: f.mint(),
      initialRows: f.initialRows,
      sourceHistory: f.history,
      namespace: '8'.repeat(32),
      contentIdentity: 'a'.repeat(64),
      currentMap: () => ({ mapId: f.map.id, nativeMapId: 1 }),
    })
  t.after(() => foreign.dispose())
  assert.throws(() => f.lights.prepareSourceFrame(make({})), /genuine unsealed overlay prefix/)
  const tx = f.prepare((draft: any) => {
      assert.equal(f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft), true)
    }),
    draft = f.lastDraft()
  assert.throws(() => f.lights.prepareSourceFrame(make(draft)), /genuine unsealed overlay prefix/)
  assert.throws(() => f.lights.prepareSourceFrame(make({ ...draft })), /genuine unsealed overlay prefix/)
  assert.throws(
    () =>
      f.lights.prepareSourceFrame(
        make(
          new Proxy(draft, {
            get() {
              throw Error('public draft read')
            },
          }),
        ),
      ),
    /genuine unsealed overlay prefix/,
  )
  tx.rollback()
  assert.throws(() => f.lights.prepareSourceFrame(make(draft)), /genuine unsealed overlay prefix/)
  f.beforeLight(() => {
    assert.throws(
      () => f.lights.prepareSourceFrame(make(f.lastDraft(), [{ kind: 'admit', actor: f.player }])),
      /only native move\/offset/,
    )
    assert.throws(
      () => f.lights.prepareSourceFrame({ ...make(f.lastDraft()), registry: new Map(f.manager.entities) }),
      /actual registry/,
    )
    assert.throws(
      () => f.lights.prepareSourceFrame({ ...make(f.lastDraft()), references: { ...f.references } }),
      /published reference population/,
    )
    assert.throws(
      () => f.lights.prepareSourceFrame({ ...make(f.lastDraft()), references: foreign }),
      /source frame population/,
    )
  })
  f.begin([origin[0] + 1, origin[1] + 1])
  f.beforeLight()
  assert.equal(f.counts.frames, 2)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('source frame rechecks complete ordered live membership despite shadow methods and rejects unrelated added or reordered registry entries', async t => {
  const f = await fixture(t),
    registry = f.manager.entities,
    rows = [...registry],
    snapshot = Object.getOwnPropertyDescriptor(f.references, 'snapshot'),
    readSnapshot = api.References.prototype.snapshot,
    population = Object.getOwnPropertyDescriptor(f.references, 'assertCurrentPopulation')
  let shadowCalls = 0,
    populationShadowCalls = 0
  f.references.snapshot = function () {
    shadowCalls++
    return readSnapshot.call(this)
  }
  f.references.assertCurrentPopulation = function () {
    populationShadowCalls++
  }
  const repair = () => {
      registry.clear()
      for (const row of rows) registry.set(...row)
    },
    mutations = [
      () => registry.set('unadmitted-extra-entry', f.sogg),
      () => {
        registry.delete(f.sogg.id)
        registry.set(f.sogg.id, f.sogg)
      },
    ]
  try {
    for (const mutate of mutations) {
      f.beforeLight(mutate)
      try {
        assert.throws(
          () =>
            f.prepare((draft: any) => {
              f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft)
            }),
          /registry membership changed/,
        )
      } finally {
        repair()
        f.beforeLight()
      }
      assert.equal(f.lights.diagnostics().pendingParticipants, 0)
      assert.equal(f.motion.snapshot().locomotion.mode, null)
    }
    assert.equal(
      shadowCalls,
      0,
      'captured Light membership review bypasses the own method in both rejected preparations',
    )
    const good = f.prepare((draft: any) => {
        f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft)
      }),
      beforeReview = shadowCalls
    f.lastLight().preflightApply()
    assert.equal(shadowCalls, beforeReview, 'the actual Light receipt also uses its captured genuine membership reader')
    for (const mutate of mutations) {
      mutate()
      try {
        assert.throws(() => f.lastLight().preflightApply(), /registry membership changed/)
      } finally {
        repair()
      }
    }
    assert.equal(
      populationShadowCalls,
      0,
      'preparation and the actual receipt bypass the own void assertion that grants no membership review',
    )
    commit(good)
    assert.equal(f.frame(0).status, 'advanced')
    assert.equal(shadowCalls, beforeReview, 'Ground and Light publication bypass the own snapshot method')
    assert.equal(populationShadowCalls, 0, 'publication bypasses the own population assertion')
    const ground = f.order.read(f.references.handleFor(f.player))
    assert.deepEqual(ground.pose.location, origin)
    assert.deepEqual(ground.facts.screenOffset, [0, 6])
  } finally {
    repair()
    if (snapshot) Object.defineProperty(f.references, 'snapshot', snapshot)
    else delete f.references.snapshot
    if (population) Object.defineProperty(f.references, 'assertCurrentPopulation', population)
    else delete f.references.assertCurrentPopulation
  }
})

test('a superseding genuine reference population and an independent canonical write refuse stale source frame receipts', async t => {
  const f = await fixture(t),
    tx = f.prepare((draft: any) => {
      f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft)
    }),
    light = f.lastLight(),
    reference = f.references.prepareUniverse(f.manager.entities, f.mint())
  reference.preflightApply()
  reference.apply()
  try {
    assert.throws(() => light.preflightApply(), /reference population changed|source frame population/)
  } finally {
    reference.preflightRollback()
    reference.rollback()
    reference.discard()
  }
  commit(tx)
  assert.equal(f.motion.snapshot().locomotion.mode, 'walk')
  const next = f.engine.prepareAdvance(0, (draft: any) => {
      f.motion.stageFrame(draft)
    }),
    before = point(f)
  f.lights.renderState.write(f.player, 0x08000456)
  assert.throws(() => next.commit(), /superseded|prepared state|prepared.*changed|canonical|render/)
  next.rollback()
  assert.deepEqual(point(f), before)
  assert.equal(f.lights.renderState.read(f.player), 0x08000456)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.lights.renderState.read(f.player), 0x456)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('all-owner physical before-pose guards remain even when the source frame moves only the controlled actor', async t => {
  const f = await fixture(t),
    tx = f.prepare((draft: any) => {
      f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft)
    }),
    old = f.sogg.base.location.y
  f.sogg.base.location.y = old + 1
  try {
    assert.throws(() => tx.commit(), /pose was superseded|allocation|source|pose/)
  } finally {
    f.sogg.base.location.y = old
    tx.rollback()
  }
  assert.equal(f.motion.snapshot().locomotion.mode, null)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  f.begin([origin[0] + 1, origin[1] + 1])
  assert.equal(f.frame(0).status, 'advanced')
})

test('source frame receipt dispatch refuses nested lifecycle operations during a real delegated ordered-roster review', async t => {
  const f = await fixture(t),
    tx = f.prepare((draft: any) => {
      f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft)
    }),
    light = f.lastLight(),
    registry = f.manager.entities,
    descriptor = Object.getOwnPropertyDescriptor(registry, Symbol.iterator),
    iterator = Map.prototype[Symbol.iterator]
  let armed = true,
    reviews = 0
  // A diagnostic wrapper delegates every actual Map row unchanged. It supplies
  // no membership approval and the genuine captured snapshot still validates all rows.
  registry[Symbol.iterator] = function () {
    if (armed) {
      armed = false
      reviews++
      for (const name of [
        'preflight',
        'preflightApply',
        'apply',
        'preflightRollback',
        'rollback',
        'publish',
        'discard',
      ])
        assert.throws(() => light[name](), /source frame receipt operation is nonreentrant/)
    }
    return Reflect.apply(iterator, this, [])
  }
  try {
    light.preflightApply()
    assert.equal(reviews, 1)
  } finally {
    if (descriptor) Object.defineProperty(registry, Symbol.iterator, descriptor)
    else delete registry[Symbol.iterator]
  }
  commit(tx)
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('source frame publication failure remains observable and terminally releases its joined Light and canonical candidates', async t => {
  const f = await fixture(t),
    registry = f.manager.entities,
    descriptor = Object.getOwnPropertyDescriptor(registry, Symbol.iterator),
    failures: any[] = []
  f.engine.host.reportPublicationError = (error: any) => {
    failures.push({ code: error.code, message: error.message })
  }
  const tx = f.prepare((draft: any) => {
    f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft)
    draft.enlist({
      apply() {},
      rollback() {},
      publish() {
        registry[Symbol.iterator] = function () {
          throw Error('intentional terminal source roster publication diagnostic')
        }
      },
    })
  })
  tx.commit()
  try {
    tx.flushEffects()
  } finally {
    if (descriptor) Object.defineProperty(registry, Symbol.iterator, descriptor)
    else delete registry[Symbol.iterator]
  }
  assert.equal(tx.publicationErrors.length, 1)
  assert.equal(failures.length, 1)
  assert.equal(failures[0].code, 'PUBLICATION_FAILED')
  assert.match(failures[0].message, /World commit publication or release failed/)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.equal(f.motion.snapshot().locomotion.mode, 'walk')
  assert.equal(aid(f), native(4, 0))
  assert.throws(() => tx.rollback(), /Published script effects cannot be rolled back/)
  assert.doesNotThrow(() => f.lights.snapshot())
  assert.doesNotThrow(() => f.references.snapshot())
})

test('fresh source roster recipes bypass own shadows and revalidate every common phase', async t => {
  const f = await fixture(t),
    registry = f.manager.entities,
    iterator = Object.getOwnPropertyDescriptor(registry, Symbol.iterator),
    readRows = Map.prototype[Symbol.iterator],
    names = ['createPopulationReview', 'assertPopulationReview', 'handleFor', 'allocationRow'],
    descriptors = names.map(name => Object.getOwnPropertyDescriptor(f.references, name))
  let scans = 0,
    recipeShadows = 0,
    selectedShadows = 0
  registry[Symbol.iterator] = function () {
    scans++
    return Reflect.apply(readRows, this, [])
  }
  f.references.createPopulationReview = function () {
    recipeShadows++
    throw Error('own recipe creator is not authority')
  }
  f.references.assertPopulationReview = function () {
    recipeShadows++
    throw Error('own recipe assertion is not authority')
  }
  try {
    const tx = f.prepare((draft: any) => {
        assert.equal(f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft), true)
      }),
      light = f.lastLight()
    f.references.handleFor = function () {
      selectedShadows++
      throw Error('own selected reader must remain generic')
    }
    f.references.allocationRow = function () {
      selectedShadows++
      throw Error('own selected reader must remain generic')
    }
    for (let phase = 0; phase < 2; phase++) {
      const before = scans
      light.preflightApply()
      assert.equal(scans > before, true, 'each preflight performs a new real ordered-registry review')
    }
    registry.set('unadmitted-recipe-drift', f.sogg)
    try {
      assert.throws(() => light.preflightApply(), /registry membership changed/)
    } finally {
      registry.delete('unadmitted-recipe-drift')
    }
    assert.equal(selectedShadows, 0)
    // Other transaction participants retain their generic selected readers.
    // Restrict these shadows to the Light receipt being tested above.
    for (const name of ['handleFor', 'allocationRow']) {
      const descriptor = descriptors[names.indexOf(name)]
      if (descriptor) Object.defineProperty(f.references, name, descriptor)
      else delete f.references[name]
    }
    let before = scans
    tx.commit()
    assert.equal(scans > before, true, 'overlay and common application do fresh reviews after prior preflights')
    before = scans
    tx.flushEffects()
    assert.equal(scans > before, true, 'publication performs its own fresh population review')
    assert.equal(tx.publicationErrors.length, 0)
    assert.equal(recipeShadows, 0)
    assert.equal(selectedShadows, 0)
    assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  } finally {
    registry.delete('unadmitted-recipe-drift')
    if (iterator) Object.defineProperty(registry, Symbol.iterator, iterator)
    else delete registry[Symbol.iterator]
    names.forEach((name, index) => {
      const descriptor = descriptors[index]
      if (descriptor) Object.defineProperty(f.references, name, descriptor)
      else delete f.references[name]
    })
  }
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.motion.snapshot().locomotion.frame, 1)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.equal(f.counts.frames, 2)
})

test('sealed Light roster reviews reject unrelated component-name drift at preflight and apply', async t => {
  const f = await fixture(t, true, true),
    token = f.sogg.components.find(
      (item: unknown) => typeof item === 'function' && !f.player.components.includes(item),
    ),
    name = Object.getOwnPropertyDescriptor(token, 'componentName')!,
    target = [origin[0] + 1, origin[1] + 1]
  const change = () => Object.defineProperty(token, 'componentName', { ...name, value: 'ChangedBase' }),
    restore = () => Object.defineProperty(token, 'componentName', name)
  const pending = f.prepare((draft: any) => {
    assert.equal(f.motion.stageBeginSegment(target, draft), true)
  })
  const light = f.lastLight()
  light.preflightApply()
  change()
  try {
    assert.throws(() => light.preflightApply(), /component token name changed/)
  } finally {
    restore()
    pending.rollback()
  }
  const duringApply = f.prepare((draft: any) => {
    draft.enlist({
      preflightApply() {},
      apply() {
        change()
      },
      rollback() {
        restore()
      },
      publish() {},
      discard() {},
    })
    assert.equal(f.motion.stageBeginSegment(target, draft), true)
  })
  try {
    assert.throws(() => duringApply.commit(), /component token name changed/)
  } finally {
    restore()
    duringApply.rollback()
  }
  assert.deepEqual(point(f), origin)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  f.begin(target)
  assert.equal(f.frame(0).status, 'advanced')
})

test('sealed Light allocations recheck an unrelated prototype before and after Reference cache validation', async t => {
  const f = await fixture(t, true, true),
    id = String(f.sogg.base.prototype),
    prototypes = f.manager.prototypes,
    prototype = prototypes.get(id),
    target = [origin[0] + 1, origin[1] + 1]
  assert.ok(prototype)
  assert.notEqual(id, String(f.player.base.prototype))
  const pending = f.prepare((draft: any) => {
    assert.equal(f.motion.stageBeginSegment(target, draft), true)
  })
  const light = f.lastLight()
  light.preflightApply()
  prototypes.delete(id)
  try {
    assert.throws(() => light.preflightApply(), /foreign or expired allocation/)
  } finally {
    prototypes.set(id, prototype)
  }
  const handle = f.references.handleFor(f.sogg),
    pool = api.OriginalObjectPool.prototype,
    valid = pool.isValidHandle
  let changed = false
  pool.isValidHandle = function (value: any) {
    const result = Reflect.apply(valid, this, [value])
    if (!changed && value.low === handle.low && value.high === handle.high) {
      changed = true
      prototypes.delete(id)
    }
    return result
  }
  try {
    assert.throws(() => light.preflightApply(), /foreign or expired allocation/)
    assert.equal(changed, true)
  } finally {
    pool.isValidHandle = valid
    prototypes.set(id, prototype)
  }
  light.preflightApply()
  commit(pending)
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('sealed Light allocation rows still reject an unrelated map alias introduced during the cache review', async t => {
  const f = await fixture(t, true, true),
    target = [origin[0] + 1, origin[1] + 1]
  const tx = f.prepare((draft: any) => {
    assert.equal(f.motion.stageBeginSegment(target, draft), true)
  })
  const light = f.lastLight(),
    actor = f.sogg,
    map = actor.map
  const foreign = Object.create(map)
  Object.defineProperty(foreign, 'id', { value: map.id })
  const handle = f.references.handleFor(actor),
    pool = api.OriginalObjectPool.prototype,
    valid = pool.isValidHandle
  let changed = false
  light.preflightApply()
  pool.isValidHandle = function (value: any) {
    const result = Reflect.apply(valid, this, [value])
    if (!changed && value.low === handle.low && value.high === handle.high) {
      changed = true
      actor.map = foreign
    }
    return result
  }
  try {
    assert.throws(() => light.preflightApply(), /population current map changed/)
    assert.equal(changed, true)
  } finally {
    pool.isValidHandle = valid
    actor.map = map
  }
  light.preflightApply()
  commit(tx)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('generic light projection and independent advance retain their complete selected-reader checks', async t => {
  const f = await fixture(t),
    names = ['handleFor', 'allocationRow'],
    descriptors = names.map(name => Object.getOwnPropertyDescriptor(f.references, name))
  let selectedShadows = 0
  for (const name of names)
    f.references[name] = function () {
      selectedShadows++
      throw Error('own selected reader must remain generic')
    }
  try {
    assert.throws(() => f.lights.projection(f.map.id, { epoch: 1, revision: 0 }), /own selected reader/)
    assert.throws(() => f.lights.advance(0), /own selected reader/)
    assert.equal(selectedShadows, 2)
  } finally {
    names.forEach((name, index) => {
      const descriptor = descriptors[index]
      if (descriptor) Object.defineProperty(f.references, name, descriptor)
      else delete f.references[name]
    })
  }
  f.begin([origin[0] + 1, origin[1] + 1])
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('server light clock defers actor review only until the next projection or due event', async t => {
  const f = await fixture(t, true, true),
    before = f.lights.snapshot(),
    prototypes = f.manager.prototypes,
    key = String(f.sogg.base.prototype),
    prototype = prototypes.get(key)
  assert.ok(prototype)
  const pool = api.OriginalObjectPool.prototype,
    valid = pool.isValidHandle
  let reviews = 0
  pool.isValidHandle = function (...args: any[]) {
    reviews++
    return Reflect.apply(valid, this, args)
  }
  try {
    assert.equal(f.lights.advanceServerClock(0), false)
    assert.equal(f.lights.advanceServerClock(5, { paused: true }), false)
    const clockReviews = reviews
    assert.equal(f.lights.advance(5, { paused: true }), false)
    assert.ok(reviews > clockReviews, 'the independent complete review checks source allocations after clock-only work')
  } finally {
    pool.isValidHandle = valid
  }
  assert.equal(f.lights.snapshot().clockMs, before.clockMs)
  assert.ok(
    !before.timers[0] || before.timers[0].dueMs > before.clockMs + 40,
    'the first unpaused server tick has no due light event',
  )
  prototypes.delete(key)
  try {
    assert.equal(f.lights.advanceServerClock(10), false, 'clock-only work does not consume actors')
    assert.throws(() => f.lights.projection(f.map.id, { epoch: 1, revision: 0 }), /foreign or expired allocation/)
  } finally {
    prototypes.set(key, prototype)
  }
  f.lights.advanceServerClock(25)
  assert.equal(f.lights.snapshot().clockMs, before.clockMs + 160)
})

test('canonical render apply rechecks fixed owners after preflight', async t => {
  const f = await fixture(t, true, true),
    render = f.lights.renderState,
    actor = f.sogg
  const map = actor.map,
    prototypes = f.manager.prototypes,
    key = String(actor.base.prototype)
  const prototype = prototypes.get(key),
    before = render.snapshot()
  assert.ok(prototype)
  const pending = render.prepareWrites([{ actor: f.player, word: 0x123 }])
  pending.preflightApply()

  const alias = Object.create(map)
  Object.defineProperty(alias, 'id', { value: map.id })
  actor.map = alias
  try {
    assert.throws(() => pending.apply(), /pending map identity was superseded/)
  } finally {
    actor.map = map
  }

  prototypes.delete(key)
  try {
    assert.throws(() => pending.apply(), /foreign or expired allocation/)
  } finally {
    prototypes.set(key, prototype)
  }

  assert.deepEqual(render.snapshot(), before)
  pending.apply()
  assert.equal(render.read(f.player), 0x123)
  pending.preflightRollback()
  pending.rollback()
  pending.discard()
  assert.deepEqual(render.snapshot(), before)
})

test('joined overlay apply rechecks after successful preflight and rejects registry drift before physical motion begins', async t => {
  const f = await fixture(t),
    registry = f.manager.entities
  let preflights = 0,
    driftApplied = 0,
    repaired = 0,
    physical = 0
  f.beforePhysical(() => {
    physical++
  })
  const tx = f.prepare((draft: any) => {
    // This genuine enlisted participant mutates only during application, after
    // every participant (including overlay and common Light) has preflighted.
    // Its reverse undo restores the external registry before discard/retry.
    draft.enlist({
      preflightApply() {
        preflights++
      },
      apply() {
        driftApplied++
        registry.set('unadmitted-overlay-apply-drift', f.sogg)
      },
      rollback() {
        registry.delete('unadmitted-overlay-apply-drift')
        repaired++
      },
      publish() {},
      discard() {},
    })
    assert.equal(f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft), true)
  })
  assert.equal(physical, 0)
  assert.throws(() => tx.commit(), /registry membership changed/)
  tx.rollback()
  assert.deepEqual(
    [preflights, driftApplied, repaired, physical],
    [1, 1, 1, 0],
    'fresh overlay apply refuses before entering the genuine common physical participant',
  )
  assert.equal(registry.has('unadmitted-overlay-apply-drift'), false)
  assert.equal(f.engine.failure, null)
  assert.deepEqual(point(f), origin)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
  assert.equal(f.motion.snapshot().locomotion.mode, null)
  assert.equal(aid(f), 0x28002000)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  f.begin([origin[0] + 1, origin[1] + 1])
  assert.equal(physical, 1)
  f.beforePhysical()
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('source frame render writes reject an omitted live owner before physical motion', async t => {
  const f = await fixture(t, true, true),
    render = f.lights.renderState,
    player = f.player
  const target = [origin[0] + 1, origin[1] + 1]
  const before = projection(f)
  const selected = render.prepareBindings([
    { actor: player, key: render.key(player), initialWord: render.read(player) },
  ])
  selected.preflight()
  selected.apply()
  try {
    assert.equal(render.has(f.sogg), false)
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          f.motion.stageBeginSegment(target, draft)
        }),
      /no admitted (?:candidate )?render word/,
    )
    assert.deepEqual(point(f), origin)
    assert.equal(f.motion.snapshot().locomotion.mode, null)
    assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  } finally {
    selected.preflightRollback()
    selected.rollback()
    selected.discard()
  }
  assert.deepEqual(projection(f), before)
  const has = render.has
  let neighborReads = 0
  render.has = function (actor: unknown) {
    if (actor === f.sogg) neighborReads++
    return has.call(this, actor)
  }
  try {
    f.begin(target)
    assert.equal(neighborReads, 0, 'canonical writes validate the roster without a separate render membership pass')
  } finally {
    delete render.has
  }
  assert.equal(f.frame(0).status, 'advanced')
})

test('the final preparation review rejects late canonical-preparation registry drift and discards genuine reservations before retry', async t => {
  const f = await fixture(t),
    registry = f.manager.entities,
    render = f.lights.renderState,
    prepare = render.prepareChanges,
    descriptor = Object.getOwnPropertyDescriptor(render, 'prepareChanges'),
    before = render.read(f.player)
  let created: any,
    calls = 0
  Object.defineProperty(render, 'prepareChanges', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      calls++
      created = Reflect.apply(prepare, this, args)
      // Reserve the genuine canonical candidate first, then introduce drift.
      // No physical pose, word or source operation is supplied by this hook.
      registry.set('unadmitted-canonical-preparation-drift', f.sogg)
      return created
    },
  })
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          assert.equal(f.motion.stageBeginSegment([origin[0] + 1, origin[1] + 1], draft), true)
        }),
      /registry membership changed/,
    )
  } finally {
    registry.delete('unadmitted-canonical-preparation-drift')
    if (descriptor) Object.defineProperty(render, 'prepareChanges', descriptor)
    else delete render.prepareChanges
  }
  assert.equal(calls, 1)
  assert.ok(created)
  assert.throws(
    () => created.preflight(),
    /expired prepared state/,
    'final population refusal discarded the actual render reservation',
  )
  assert.equal(render.read(f.player), before)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.equal(f.engine.failure, null)
  assert.deepEqual(point(f), origin)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 0])
  assert.equal(f.motion.snapshot().locomotion.mode, null)
  assert.equal(aid(f), 0x28002000)
  f.begin([origin[0] + 1, origin[1] + 1])
  assert.equal(f.frame(0).status, 'advanced')
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('published Source word intent defers unrelated population validation to final preparation before any commit', async t => {
  const f = await fixture(t, true),
    registry = f.manager.entities,
    iterator = Object.getOwnPropertyDescriptor(registry, Symbol.iterator),
    original = Map.prototype[Symbol.iterator],
    before = projection(f)
  let scans = 0,
    staged = false,
    applied = 0
  Object.defineProperty(registry, Symbol.iterator, {
    configurable: true,
    writable: true,
    value: function () {
      scans++
      return Reflect.apply(original, this, [])
    },
  })
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          draft.enlist({
            apply() {
              applied++
            },
            rollback() {},
            discard() {},
          })
          const opening = scans
          f.lights.stageOverlayWordInvalidation(f.player, draft)
          staged = true
          assert.equal(scans, opening, 'intent staging does not perform the unrelated ordered-population review')
          registry.set('unadmitted-word-intent-drift', f.sogg)
        }),
      /registry membership changed/,
    )
    // Complete membership validation can reject the size mismatch before iteration.
    assert.equal(staged, true)
    assert.equal(applied, 0)
  } finally {
    registry.delete('unadmitted-word-intent-drift')
    if (iterator) Object.defineProperty(registry, Symbol.iterator, iterator)
    else delete registry[Symbol.iterator]
  }
  assert.deepEqual(projection(f), before)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.equal(f.engine.failure, null)
  commit(f.prepare((draft: any) => f.lights.stageOverlayWordInvalidation(f.player, draft)))
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('published Source word intent retains immediate target draft and disposal checks and requires its common finalizer', async t => {
  const f = await fixture(t, true),
    before = projection(f)
  let touched = 0,
    retained: any
  const fake = {
    get guard() {
      touched++
      throw Error('forged guard executed')
    },
  }
  assert.throws(() => f.lights.stageOverlayWordInvalidation(f.player, fake as any), /draft|transaction/i)
  assert.equal(touched, 0)
  assert.throws(
    () =>
      f.prepare((draft: any) =>
        f.lights.stageOverlayWordInvalidation({ sourcePath: f.player.sourcePath } as any, draft),
      ),
    /owner|binding/,
  )
  const expired = f.prepare((draft: any) => {
    retained = draft
  })
  expired.rollback()
  assert.throws(() => f.lights.stageOverlayWordInvalidation(f.player, retained), /active draft|expired/i)
  f.join(false)
  const unjoined = f.prepare((draft: any) => f.lights.stageOverlayWordInvalidation(f.player, draft))
  assert.throws(() => unjoined.commit(), /world finalizer/)
  unjoined.rollback()
  f.join(true)
  assert.deepEqual(projection(f), before)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  f.manager.removeEntity(f.npc)
  let returned = false
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.lights.stageOverlayWordInvalidation(f.npc, draft)
        returned = true
      }),
    /allocation|owner|structure|superseded/,
  )
  assert.equal(returned, false)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  f.lights.dispose()
  assert.throws(() => f.lights.stageOverlayWordInvalidation(f.player, {} as any), /disposed/)
})

test('published Source word intent preserves real late-failure undo and fresh retry of the unconditional native mask', async t => {
  const f = await fixture(t, true),
    render = f.lights.renderState,
    initial = 0x8abcdef0
  render.write(f.player, initial)
  const before = projection(f)
  f.fault()
  const tx = f.prepare((draft: any) => f.lights.stageOverlayWordInvalidation(f.player, draft))
  assert.equal(render.read(f.player), initial, 'intent preparation does not write the canonical word')
  assert.throws(() => tx.commit(), /late fixed-roster source frame fault/)
  tx.rollback()
  assert.deepEqual(projection(f), before)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.equal(f.engine.failure, null)
  f.fault(false)
  commit(f.prepare((draft: any) => f.lights.stageOverlayWordInvalidation(f.player, draft)))
  assert.equal(render.read(f.player), (initial & 0xf7ffffff) >>> 0)
  commit(f.prepare((draft: any) => f.lights.stageOverlayWordInvalidation(f.player, draft)))
  assert.equal(
    render.read(f.player),
    (initial & 0xf7ffffff) >>> 0,
    'an equal word still consumes a genuine joined invalidation',
  )
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

export type {}

test('selected Source mask-only word prefix commutes with genuine pose frames and refuses reached overlay removal', async t => {
  const f = await fixture(t, true),
    initial = f.lights.renderState.read(f.player)
  f.commuting()
  f.lights.renderState.write(f.player, (initial | 0x08000000) >>> 0)
  f.begin([origin[0] + 1, origin[1] + 1])
  assert.equal(f.lights.renderState.read(f.player) & 0x08000000, 0)
  assert.equal(f.frame(0).status, 'advanced')
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  const before = view(f),
    engine = f.engine.snapshot(),
    revision = f.references.allocationRevision()
  let staged = false,
    fault: unknown
  try {
    f.engine.prepareAdvance(58, (draft: any) => {
      draft.random(1, 100)
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
      f.lights.stageOverlayLightRemoval(f.player, 0, draft)
      staged = true
    })
  } catch (error) {
    fault = error
  }
  const contains = (error: unknown, depth = 0): boolean => {
    if (depth > 8 || !error || typeof error !== 'object') return false
    const message = Object.getOwnPropertyDescriptor(error, 'message'),
      cause = Object.getOwnPropertyDescriptor(error, 'cause'),
      errors = Object.getOwnPropertyDescriptor(error, 'errors')
    if (
      message &&
      Object.hasOwn(message, 'value') &&
      typeof message.value === 'string' &&
      message.value.includes('only selected-actor native mask-render')
    )
      return true
    if (cause && Object.hasOwn(cause, 'value') && contains(cause.value, depth + 1)) return true
    if (errors && Object.hasOwn(errors, 'value') && Array.isArray(errors.value))
      for (let i = 0; i < Math.min(errors.value.length, 8); i++) if (contains(errors.value[i], depth + 1)) return true
    return false
  }
  assert.equal(staged, true, 'real motion and removal prefix must reach the finalizer')
  assert.equal(contains(fault), true, 'exact mask-only refusal must survive Engine diagnostic wrapping')
  assert.deepEqual(view(f), before)
  assert.deepEqual(f.engine.snapshot(), engine)
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.equal(f.frame().status, 'advanced')
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('actual source frame and position masks share canonical147 with offset moves and undo together', async t => {
  const f = await fixture(t, true)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.commuting()
  f.lights.renderState.write(f.player, 0x8e000123)
  const before = view(f),
    action = (draft: any) => {
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
      f.lights.stageOverlayPositionInvalidation(f.player, draft)
    }
  const tx = f.engine.prepareAdvance(0, action)
  assert.equal(f.lights.renderState.read(f.player), 0x8e000123)
  tx.commit()
  assert.equal(f.lights.renderState.read(f.player), 0x80000123)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.deepEqual(f.order.read(f.references.handleFor(f.player)).facts.screenOffset, [0, 6])
  tx.rollback()
  assert.deepEqual(view(f), before)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  f.fault()
  const late = f.engine.prepareAdvance(0, action)
  assert.throws(() => late.commit(), /late fixed-roster source frame fault/)
  late.rollback()
  assert.deepEqual(view(f), before)
  f.fault(false)
  commit(f.engine.prepareAdvance(0, action))
  assert.equal(f.lights.renderState.read(f.player), 0x80000123)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('mode2 synchronized position lights retain populated nodes timers and references through commit and undo', async t => {
  const f = await fixture(t, true),
    render = f.lights.renderState,
    revision = f.references.allocationRevision()
  render.write(f.player, 0x8e000123)
  const before = projection(f),
    owner = f.lights.snapshot().owners.find((row: any) => row.sourcePath === f.player.sourcePath)
  assert.equal(
    owner.state.nodes.some((node: any) => node !== null),
    true,
    'exercise real populated slots rather than infer an empty-slot no-op',
  )
  const tx = f.prepare((draft: any) => f.lights.requireSynchronizedPositionLights(f.player, draft))
  assert.deepEqual(projection(f), before)
  tx.commit()
  assert.deepEqual(projection(f), before)
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(projection(f), before)
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('mode2 synchronized light check joins actual word and position masks and reverses a late failure', async t => {
  const f = await fixture(t, true)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.commuting()
  f.lights.renderState.write(f.player, 0x8e000123)
  const before = view(f),
    action = (draft: any) => {
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
      f.lights.requireSynchronizedPositionLights(f.player, draft)
      f.lights.stageOverlayPositionInvalidation(f.player, draft)
    }
  f.fault()
  const failed = f.engine.prepareAdvance(0, action)
  assert.throws(() => failed.commit(), /late fixed-roster source frame fault/)
  failed.rollback()
  assert.deepEqual(view(f), before)
  f.fault(false)
  const tx = f.engine.prepareAdvance(0, action)
  tx.commit()
  assert.equal(f.lights.renderState.read(f.player), 0x80000123)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(view(f), before)
  commit(f.engine.prepareAdvance(0, action))
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('mode2 light check refuses unsynchronized prefixes and poisons a caught unsupported branch', async t => {
  const f = await fixture(t, true)
  f.lights.renderState.write(f.player, 0x0e000123)
  const before = projection(f)
  assert.throws(
    () => f.prepare((draft: any) => f.lights.requireSynchronizedPositionLights(f.player, draft)),
    /ordered slot\/node producer/,
  )
  assert.deepEqual(projection(f), before)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        try {
          f.lights.requireSynchronizedPositionLights(f.player, draft)
        } catch {}
      }),
    /ordered slot\/node producer/,
  )
  assert.deepEqual(projection(f), before)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('mode2 light check rejects forged drafts foreign actors and stale canonical read lifetimes', async t => {
  const f = await fixture(t, true),
    render = f.lights.renderState
  render.write(f.player, 0x80000123)
  assert.throws(() => f.lights.requireSynchronizedPositionLights(f.player, {}), /draft|transaction/i)
  assert.throws(
    () => f.prepare((draft: any) => f.lights.requireSynchronizedPositionLights({}, draft)),
    /owner|source|entity|allocation/i,
  )
  const tx = f.prepare((draft: any) => f.lights.requireSynchronizedPositionLights(f.player, draft))
  render.write(f.player, 0x80000456)
  render.write(f.player, 0x80000123)
  assert.throws(() => tx.commit(), /object color read changed/)
  tx.rollback()
  assert.equal(render.read(f.player), 0x80000123)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('callback-free storage fingerprints detect real Ground and light movement and exact rollback without replacing live validation', async t => {
  const f = await fixture(t, true)
  f.begin([origin[0] + 1, origin[1] + 1])
  f.commuting()
  const ground = f.order.diagnosticStateFingerprint(),
    lights = f.lights.diagnosticStateFingerprint(),
    render = f.lights.renderState.read(f.player)
  assert.match(ground, /^[0-9a-f]{64}$/)
  assert.match(lights, /^[0-9a-f]{64}$/)
  const tx = f.engine.prepareAdvance(0, (draft: any) => {
    assert.equal(f.motion.stageFrame(draft).status, 'advanced')
    f.lights.stageOverlayPositionInvalidation(f.player, draft)
  })
  assert.equal(f.order.diagnosticStateFingerprint(), ground)
  assert.equal(f.lights.diagnosticStateFingerprint(), lights)
  tx.commit()
  assert.notEqual(f.order.diagnosticStateFingerprint(), ground)
  assert.notEqual(f.lights.diagnosticStateFingerprint(), lights)
  tx.preflightRollback()
  tx.rollback()
  assert.equal(f.order.diagnosticStateFingerprint(), ground)
  assert.equal(f.lights.diagnosticStateFingerprint(), lights)
  assert.equal(f.lights.renderState.read(f.player), render)
  let callbacks = 0,
    rejected = 0
  const previous = Object.getOwnPropertyDescriptor(Object.prototype, 'toJSON')
  try {
    Object.defineProperty(Object.prototype, 'toJSON', {
      configurable: true,
      get() {
        callbacks++
        throw Error('inherited diagnostic callback')
      },
    })
    for (const owner of [f.order, f.lights])
      try {
        owner.diagnosticStateFingerprint()
      } catch {
        rejected++
      }
  } finally {
    if (previous) Object.defineProperty(Object.prototype, 'toJSON', previous)
    else Reflect.deleteProperty(Object.prototype, 'toJSON')
  }
  assert.equal(callbacks, 0)
  assert.equal(rejected, 2)
  assert.throws(() => Object.getPrototypeOf(f.order).diagnosticStateFingerprint.call({}), TypeError)
  assert.throws(() => Object.getPrototypeOf(f.lights).diagnosticStateFingerprint.call({}), TypeError)
})

test('source color cache uses one genuine light prefix and rolls back its pair before retry and population publication', async t => {
  const f = await fixture(t),
    render = f.lights.renderState,
    before = render.snapshot(),
    saved = f.lights.snapshot(),
    word = render.read(f.player),
    action = (draft: any) => {
      const old = f.lights.readObjectColor(f.player, draft)
      assert.equal(old.word, word)
      assert.equal(old.color, null)
      f.lights.stageObjectColor(f.player, draft, old, { word: (old.word | 0x03000000) >>> 0, color: 0xfffff6 })
      assert.deepEqual(f.lights.readObjectColor(f.player, draft), { word: (word | 0x03000000) >>> 0, color: 0xfffff6 })
    }
  const tx = f.prepare(action)
  assert.deepEqual(render.snapshot(), before)
  tx.commit()
  assert.equal(render.readColor(f.player), 0xfffff6)
  assert.equal(render.read(f.player), (word | 0x03000000) >>> 0)
  tx.rollback()
  assert.deepEqual(render.snapshot(), before)
  assert.deepEqual(f.lights.snapshot(), saved)
  f.fault()
  const fault = f.prepare(action)
  assert.throws(() => fault.commit(), /late fixed-roster/)
  fault.rollback()
  assert.deepEqual(render.snapshot(), before)
  f.fault(false)
  f.legacy(true)
  commit(f.prepare(action))
  assert.equal(render.readColor(f.player), 0xfffff6)
  assert.equal(render.read(f.player), (word | 0x03000000) >>> 0)
  assert.equal(
    f.lights.snapshot().objectColors.find((row: any) => row.sourcePath === f.player.sourcePath).color,
    0xfffff6,
  )
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})
test('fixed-roster color classification uses only its genuine private prefix and rejects mixed masks', async t => {
  const f = await fixture(t),
    only = api.ObjectLights.prototype.hasOnlyObjectColorOperations
  let calls = 0
  f.lights.hasOverlayLightOperations = () => {
    calls++
    throw Error('shadow color classifier')
  }
  const tx = f.prepare((draft: any) => {
    assert.equal(only.call(f.lights, draft), false)
    const old = f.lights.readObjectColor(f.player, draft)
    f.lights.stageObjectColor(f.player, draft, old, { word: (old.word | 0x03000000) >>> 0, color: 0x123456 })
    assert.equal(only.call(f.lights, draft), true)
    f.lights.stageOverlayWordInvalidation(f.player, draft)
    assert.equal(only.call(f.lights, draft), false)
    Reflect.deleteProperty(f.lights, 'hasOverlayLightOperations')
  })
  tx.rollback()
  assert.equal(calls, 0)
  assert.equal(f.lights.renderState.readColor(f.player), null)
  assert.throws(() => only.call({}, {}), TypeError)
})
test('color cache rejects copied transactions foreign actors and stale pairs without changing live state', async t => {
  const f = await fixture(t),
    before = f.lights.renderState.snapshot()
  assert.throws(() => f.lights.readObjectColor(f.player, {}), /transaction|draft/i)
  assert.throws(
    () => f.prepare((draft: any) => f.lights.readObjectColor({ sourcePath: f.player.sourcePath }, draft)),
    /owner|binding/,
  )
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        const old = f.lights.readObjectColor(f.player, draft)
        f.lights.stageObjectColor(f.player, draft, { ...old, word: old.word ^ 1 }, { word: 0, color: 0 })
      }),
    /pair|changed/,
  )
  assert.deepEqual(f.lights.renderState.snapshot(), before)
})

test('a color-only read rejects canonical ABA before commit even without a light write participant', async t => {
  const f = await fixture(t),
    render = f.lights.renderState,
    word = render.read(f.player),
    tx = f.prepare((draft: any) => {
      f.lights.readObjectColor(f.player, draft)
    })
  render.write(f.player, (word ^ 1) >>> 0)
  render.write(f.player, word)
  assert.throws(() => tx.commit(), /object color read changed/)
  tx.rollback()
  assert.equal(render.read(f.player), word)
  assert.equal(render.readColor(f.player), null)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('ordered projectile frames authenticate their defining World before frame grant or draft suppliers', async t => {
  const f = await fixture(t),
    before = f.lights.diagnosticStateFingerprint()
  let touches = 0
  const foreign = new Proxy(
      {},
      {
        get() {
          touches++
          throw Error('foreign projectile frame supplier dispatched')
        },
      },
    ),
    copiedWorld = Object.defineProperty({}, 'projectilePresentationFrame', {
      get() {
        touches++
        throw Error('copied frame provider dispatched')
      },
    })
  for (const owner of [{}, Object.create(api.ObjectLights.prototype), foreign])
    assert.throws(() =>
      api.ObjectLights.prototype.prepareProjectileFrame.call(owner, foreign, foreign, foreign, foreign),
    )
  for (const world of [foreign, copiedWorld])
    assert.throws(() =>
      api.ObjectLights.prototype.prepareProjectileFrame.call(f.lights, world, foreign, foreign, foreign),
    )
  assert.equal(touches, 0)
  assert.equal(f.lights.diagnosticStateFingerprint(), before)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('selected pose composes authentic sibling word masks with exact population parity and late-failure rollback', async t => {
  const f = await fixture(t, true),
    render = f.lights.renderState
  f.begin([origin[0] + 1, origin[1] + 1])
  render.write(f.player, 0x8e000123)
  render.write(f.npc, 0x8e000456)
  const before = view(f),
    siblingBefore = render.read(f.npc),
    action = (draft: any) => {
      f.lights.stageOverlayWordInvalidation(f.npc, draft)
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
      f.prefix(f.lights.captureSourceFramePrefix(f.player, draft))
      f.lights.stageOverlayPositionInvalidation(f.player, draft)
      f.lights.stageOverlayWordInvalidation(f.npc, draft)
    }
  const tx = f.engine.prepareAdvance(0, action)
  assert.equal(render.read(f.player), before.render)
  assert.equal(render.read(f.npc), siblingBefore)
  tx.commit()
  const after = projection(f)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.equal(render.read(f.player), 0x80000123)
  assert.equal(render.read(f.npc), 0x86000456, 'the stationary actor retains its own position bits')
  tx.rollback()
  assert.deepEqual(view(f), before)
  assert.equal(render.read(f.npc), siblingBefore)
  f.fault()
  const late = f.engine.prepareAdvance(0, action)
  assert.throws(() => late.commit(), /late fixed-roster source frame fault/)
  late.rollback()
  assert.deepEqual(view(f), before)
  assert.equal(render.read(f.npc), siblingBefore)
  f.prefix(undefined)
  f.fault(false)
  f.legacy(true)
  const population = f.engine.prepareAdvance(0, action)
  population.commit()
  assert.deepEqual(projection(f), after, 'same real prefix and ordered pose match the full population candidate')
  population.rollback()
  assert.deepEqual(view(f), before)
  f.legacy(false)
  commit(f.engine.prepareAdvance(0, action))
  assert.deepEqual(projection(f), after)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('private source pose cursors preserve a preceding color cache and its later offset invalidation through rollback and retry', async t => {
  const f = await fixture(t, true),
    render = f.lights.renderState
  f.begin([origin[0] + 1, origin[1] + 1])
  render.write(f.player, 0x88000123)
  const before = view(f),
    action = (draft: any) => {
      const old = f.lights.readObjectColor(f.player, draft)
      f.lights.stageObjectColor(f.player, draft, old, { word: (old.word | 0x03000000) >>> 0, color: 0xfffff6 })
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
      f.prefix(f.lights.captureSourceFramePrefix(f.player, draft))
    }
  const tx = f.engine.prepareAdvance(0, action)
  assert.equal(render.readColor(f.player), null)
  tx.commit()
  assert.equal(render.readColor(f.player), 0xfffff6)
  assert.equal(render.read(f.player), 0x81000123)
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  tx.rollback()
  assert.deepEqual(view(f), before)
  f.fault()
  const late = f.engine.prepareAdvance(0, action)
  assert.throws(() => late.commit(), /late fixed-roster source frame fault/)
  late.rollback()
  assert.deepEqual(view(f), before)
  f.fault(false)
  commit(f.engine.prepareAdvance(0, action))
  assert.equal(render.read(f.player), 0x81000123)
  assert.equal(render.readColor(f.player), 0xfffff6)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('source pose cursors reject forged copied revoked foreign and duplicated positions without dispatching token suppliers', async t => {
  const f = await fixture(t, true)
  f.begin([origin[0] + 1, origin[1] + 1])
  let expired: any,
    actual: any,
    later: any,
    foreign: any,
    touches = 0
  const old = f.prepare((draft: any) => {
    expired = f.lights.captureSourceFramePrefix(f.player, draft)
  })
  old.rollback()
  const poison = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('cursor supplier')
      },
      getPrototypeOf() {
        touches++
        throw Error('cursor supplier')
      },
      ownKeys() {
        touches++
        throw Error('cursor supplier')
      },
    },
  )
  f.beforeLight(() => {
    const options = (prefix: any) => ({
      references: f.references,
      registry: f.manager.entities,
      draft: f.lastDraft(),
      operations: [{ kind: 'offset', actor: f.player, offset: [0, 6], prefix }],
    })
    for (const invalid of [{}, { ...actual }, expired, foreign, poison])
      assert.throws(() => f.lights.prepareSourceFrame(options(invalid)), /prefix cursor/)
    const duplicate = options(actual)
    duplicate.operations.push({ ...duplicate.operations[0]! })
    assert.throws(() => f.lights.prepareSourceFrame(duplicate), /prefix cursor/)
    const reversed = options(later)
    reversed.operations.push(...options(actual).operations)
    assert.throws(() => f.lights.prepareSourceFrame(reversed), /prefix cursor/)
    assert.equal(touches, 0)
  })
  commit(
    f.engine.prepareAdvance(0, (draft: any) => {
      assert.equal(f.motion.stageFrame(draft).status, 'advanced')
      actual = f.lights.captureSourceFramePrefix(f.player, draft)
      foreign = f.lights.captureSourceFramePrefix(f.npc, draft)
      f.lights.stageOverlayPositionInvalidation(f.player, draft)
      later = f.lights.captureSourceFramePrefix(f.player, draft)
      f.prefix(actual)
    }),
  )
  assert.deepEqual(f.motion.sourceOffset(f.player), [0, 6])
  assert.equal(touches, 0)
  for (const owner of [{}, Object.create(api.ObjectLights.prototype), poison])
    assert.throws(() => api.ObjectLights.prototype.captureSourceFramePrefix.call(owner, poison, poison))
  assert.throws(() => f.lights.captureSourceFramePrefix(f.player, poison))
  assert.equal(touches, 0)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('tryProjectionForVersionedWalk reuses a full population-reviewed projection across clock-only and Walk frames and invalidates on non-Walk mutations', async t => {
  const f = await fixture(t, true, true)
  f.versioned(true)
  const roster = api.captureAuthorityRosterVersion(f.manager)
  assert.ok(roster)
  assert.equal(
    f.lights.tryProjectionForVersionedWalk(f.map.id, { epoch: 1, revision: 1 }, roster, f.references),
    null,
    'requires a completed full population-reviewed projection first',
  )
  f.begin([origin[0] + 1, origin[1] + 1])
  const full = f.lights.projection(f.map.id, { epoch: 1, revision: 1 })
  const reused = f.lights.tryProjectionForVersionedWalk(f.map.id, { epoch: 1, revision: 2 }, roster, f.references)
  assert.ok(reused)
  assert.deepEqual(reused.emitters, full.emitters)
  assert.deepEqual(reused.resources, full.resources)
  assert.equal(reused.revision, 2)
  assert.equal(f.lights.advanceServerClock(0), false)
  assert.equal(f.lights.advanceServerClock(10, { paused: true }), false)
  assert.ok(
    f.lights.tryProjectionForVersionedWalk(f.map.id, { epoch: 1, revision: 3 }, roster, f.references),
    'clock-only advances with no due timer preserve the versioned Walk projection boundary',
  )
  assert.equal(f.frame(0).status, 'advanced')
  assert.ok(f.versionedFrames() > 0)
  assert.ok(
    f.lights.tryProjectionForVersionedWalk(f.map.id, { epoch: 1, revision: 4 }, roster, f.references),
    'versioned Walk offset frames advance the Walk-only projection epoch',
  )
  const due = f.lights.snapshot().timers[0]
  if (due) {
    const stepMs = Math.ceil((due.dueMs - f.lights.snapshot().clockMs) / 8) + 1
    assert.equal(
      f.lights.advanceServerClock(10 + stepMs),
      true,
      'due static/owner light timer steps under verified Walk boundary',
    )
    const afterTimer = f.lights.tryProjectionForVersionedWalk(f.map.id, { epoch: 1, revision: 5 }, roster, f.references)
    assert.ok(
      afterTimer,
      'versioned timer step preserves Walk-only projection boundary while rebuilding updated emitters',
    )
  }
  const nonWalk = f.lights.prepareRefresh(f.sogg)
  nonWalk.preflight()
  nonWalk.apply()
  nonWalk.publish()
  nonWalk.discard()
  assert.equal(
    f.lights.tryProjectionForVersionedWalk(f.map.id, { epoch: 1, revision: 6 }, roster, f.references),
    null,
    'any non-Walk light apply invalidates the versioned Walk projection boundary',
  )
})
