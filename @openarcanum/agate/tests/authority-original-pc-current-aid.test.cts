// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine native-byte fixture -> GroundSources/References/SourceAID/Resources/
// ObjectLights/render/common commit. Source current words and normalized clock
// private PC word writer, genuine changed-generation restore and render mask.
// No Server activation, motion clips, tile timing or active route restore claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalOverlayCurrentWordWorld } =
  require('./fixtures/original-overlay-current-word-world.cts') as import('./fixtures/original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {peekAuthorityOriginalCommittedPcGroundAid,stageAuthorityOriginalSourcePcCombatAid,readAuthorityOriginalSourcePcCombatAidWork,acceptsAuthorityOriginalSourcePcCombatAidRead,default as Aid, readAuthorityOriginalCurrentAid, readOriginalPcCurrentAidSnapshot} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as SourceRestoreGeneration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {readOriginalOverlayPresentation} from './shared/render/OriginalOverlayPresentation'",
        "export {default as Campaign} from './server/authority/OriginalCampaignState'",
        "export * from './server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
        "export {default as Resources, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
        "export {default as Social} from './server/authority/OriginalConversationState'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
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
        "export {default as EyeCandyPool, readOriginalOverlayCurrentWordSnapshot} from './server/authority/AuthorityEyeCandyPool'",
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
      sourcefile: 'source-pc-current-aid-ledger-tests.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

const NPC = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const fixture = async (t: import('node:test').TestContext, options: any = {}) => {
  const publicationEpoch = { value: 1 },
    f = await createOriginalOverlayCurrentWordWorld(t, api, {
      deferBackend: true,
      pcCurrentAid: true,
      ...options,
      publicationEpoch: () => publicationEpoch.value,
    })
  return { ...f, publicationEpoch }
}
const json = (value: any) => JSON.parse(JSON.stringify(value))
const read = (f: any, draft?: any) => api.readAuthorityOriginalCurrentAid(f.aid, f.player, draft)
const stage = (f: any, direction: number, draft: any) =>
  api.Aid.prototype.stagePcStandDirection.call(f.aid, direction, draft)
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function turn(f: any, direction: number) {
  commit(
    f.prepare((draft: any) => {
      assert.equal(stage(f, direction, draft), true)
    }),
  )
}
function loader(f: any) {
  return [
    f.player.visual.classes.current.rawId,
    f.player.visual.classes.current.animation,
    f.player.visual.classes.current.stage,
    f.player.visual.classes.current.frame,
    f.manager.prototypes.get('16086').visual.classes.current.rawId,
  ]
}

/** Actual unchanged allocations through genuine Resource/Script/registration,
 * References/Ground/Lights and source generation. No AID/source relabel. */
function generationRestore(f: any, image: any, lateFault = false) {
  const beforeEpoch = f.publicationEpoch.value,
    nextEpoch = beforeEpoch + 1,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration),
    resourceImage = f.resources.snapshot(),
    resources = f.resources.prepareRestore(resourceImage, resourceImage.clockMs),
    scripts = f.scripts.prepareRestore(f.scripts.snapshot()),
    generation = new api.SourceRestoreGeneration({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      preparedResources: resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    }),
    words = f.pool.prepareCurrentWordRestore(f.pool.currentWordSnapshot(), generation, nextEpoch),
    aid = f.aid.prepareRestoreBinding(generation, image),
    modifiers = f.modifiers.prepareRestoreBinding(generation, f.npc, f.scripts),
    token = {},
    rows = api.readAuthorityRuntimeReferenceCandidate(references.allocations, f.references, f.manager, registry),
    active = rows.filter((row: any) => row.row.active && row.actor),
    bindings = active.map((row: any) => ({
      actor: row.actor,
      seed: f.seeds.capture(row.actor, { allocations: references.allocations, registry, registration }),
      initialRenderWord: f.lights.renderState.read(row.actor),
      mapId: row.actor.map.id,
      location: [row.actor.base.location.x, row.actor.base.location.y],
      offset: [row.actor.base.offset.x, row.actor.base.offset.y],
    }))
  f.order.begin(token, references.allocations, registry)
  const links = f.order.prepare(token),
    lights = f.lights.preparePopulation({
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      bindings,
      operations: [],
    }),
    fault = {
      preflightApply() {},
      apply() {
        throw Error('late genuine PC word restore failure')
      },
      preflightRollback() {},
      rollback() {},
      publish() {},
      discard() {},
    },
    common = api.prepareAuthorityWorldCommit([
      references,
      links,
      lights,
      generation,
      aid,
      modifiers,
      words,
      ...(lateFault ? [fault] : []),
    ])
  return {
    registry,
    registration,
    resources,
    references,
    generation,
    aid,
    words,
    common,
    preflight() {
      registration.preflight()
      resources.preflightApply()
      scripts.metadata.preflight(false)
      common.preflightApply()
    },
    apply() {
      registration.apply()
      resources.apply()
      f.scripts.restore(scripts)
      f.publicationEpoch.value = nextEpoch
      common.apply()
    },
    publish() {
      resources.publish()
      scripts.transaction.flushEffects()
      assert.equal(scripts.transaction.publicationErrors.length, 0)
      common.publish()
      registration.publish()
      common.discard()
      resources.discard()
      generation.discard()
    },
    rollback() {
      common.preflightRollback()
      resources.preflightRollback()
      scripts.transaction.preflightRollback()
      common.rollback()
      common.discard()
      assert.throws(() => read(f), /outer rollback|reserves/)
      f.scripts.rollbackRestore(scripts)
      resources.rollback()
      registration.rollback()
      f.publicationEpoch.value = beforeEpoch
      aid.rollbackComplete()
      modifiers.rollbackComplete()
      words.rollbackComplete()
      generation.rollbackComplete()
      words.discard()
      generation.discard()
      resources.discard()
    },
    discard() {
      common.discard()
      words.discard()
      aid.discard()
      modifiers.discard()
      generation.discard()
      resources.discard()
      f.scripts.rollbackRestore(scripts)
      registration.rollback()
    },
  }
}

test('private PC current AID admits all eight standing directions while loader and canonical Visual witnesses stay immutable', async t => {
  const f = await fixture(t),
    initial = loader(f)
  assert.equal(f.aid.profile, 'selected-source-pc16086-current-aid-v1')
  assert.equal(read(f), 0x28002000)
  assert.deepEqual(initial, [0x28002000, 'Stand', 'South', 0, 0x28002000])
  for (let direction = 0; direction < 8; direction++) {
    turn(f, direction)
    assert.equal(read(f), (0x28000000 | (direction << 11)) >>> 0)
    assert.equal(api.originalCurrentAidRotation(read(f)), direction)
    assert.deepEqual(loader(f), initial)
    assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.npc), 0xd0302000)
  }
  assert.equal(f.aid.pcCurrentAidSnapshot().revision, 8)
  assert.equal(f.player.base.location.x, 84163)
  assert.equal(f.player.base.location.y, 90219)
})

test('same-draft ordered word reads are private until common apply and revoked public keys cannot append', async t => {
  const f = await fixture(t),
    before = f.aid.pcCurrentAidSnapshot()
  let revoked: any,
    seen: number[] = []
  const tx = f.prepare((draft: any) => {
    revoked = draft
    stage(f, 1, draft)
    seen.push(read(f, draft))
    stage(f, 7, draft)
    seen.push(read(f, draft))
  })
  assert.deepEqual(seen, [0x28000800, 0x28003800])
  assert.equal(read(f), before.currentAid)
  assert.throws(() => stage(f, 2, revoked), /draft|active|capability|invocation/i)
  assert.throws(() => f.aid.pcCurrentAidSnapshot(), /quiescent/)
  tx.rollback()
  assert.deepEqual(f.aid.pcCurrentAidSnapshot(), before)
  const next = f.prepare((draft: any) => {
    stage(f, 2, draft)
  })
  next.commit()
  assert.equal(read(f), 0x28001000)
  next.flushEffects()
  assert.equal(next.publicationErrors.length, 0)
})

test('a reached equal native setter masks only render bit27 through the real light prefix and preserves Base Off', async t => {
  const f = await fixture(t),
    render = f.lights.renderState,
    initial = loader(f)
  f.player.base.flags.add('Off')
  render.write(f.player, 0x08000123)
  const tx = f.prepare((draft: any) => {
    assert.equal(stage(f, 4, draft), true)
  })
  assert.equal(render.read(f.player), 0x08000123)
  assert.equal(read(f), 0x28002000)
  commit(tx)
  assert.equal(read(f), 0x28002000)
  assert.equal(render.read(f.player), 0x123)
  assert.equal(f.player.base.flags.has('Off'), true)
  assert.deepEqual(loader(f), initial)
  assert.equal(f.aid.pcCurrentAidSnapshot().revision, 1)
})

test('late whole-world failure undoes PC word and exact light/render predecessor and can retry cleanly', async t => {
  const f = await fixture(t)
  turn(f, 1)
  const before = f.aid.pcCurrentAidSnapshot(),
    render = f.lights.renderState
  render.write(f.player, 0x08000123)
  const lights = JSON.stringify(f.lights.snapshot())
  f.fault(true)
  const tx = f.prepare((draft: any) => {
    stage(f, 7, draft)
  })
  assert.throws(() => tx.commit(), /late genuine source backend fault/)
  tx.rollback()
  assert.deepEqual(f.aid.pcCurrentAidSnapshot(), before)
  assert.equal(render.read(f.player), 0x08000123)
  assert.equal(JSON.stringify(f.lights.snapshot()), lights)
  f.fault(false)
  turn(f, 7)
  assert.equal(read(f), 0x28003800)
  assert.equal(render.read(f.player), 0x123)
})

test('genuine source Backend and paired overlay play see the same staged PC direction without changing source witnesses', async t => {
  const f = await fixture(t, { deferBackend: false }),
    initial = loader(f)
  const tx = f.prepare((draft: any) => {
    stage(f, 6, draft)
    assert.equal(f.backend.isProne(f.player, draft), false)
    assert.equal(read(f, draft), 0x28003000)
    f.pool.playSpellComponent('0', 150, 2, draft)
  })
  commit(tx)
  assert.equal(read(f), 0x28003000)
  assert.deepEqual(
    f
      .events()
      .filter((row: any) => row.namespace === 'spell')
      .map((row: any) => [row.event.actorId, row.event.rotation]),
    [['0', 6]],
  )
  assert.equal(f.backend.readUseEligibility(f.npc).ready, true)
  assert.deepEqual(loader(f), initial)
})

test('Destroyed is an exact native no-op and callback lifecycle changes cannot leave a ghost word candidate', async t => {
  const f = await fixture(t),
    before = f.aid.pcCurrentAidSnapshot(),
    render = f.lights.renderState
  render.write(f.player, 0x08000001)
  f.player.base.flags.add('Destroyed')
  commit(
    f.prepare((draft: any) => {
      assert.equal(stage(f, 1, draft), false)
    }),
  )
  assert.equal(read(f), before.currentAid)
  assert.equal(render.read(f.player), 0x08000001)
  f.player.base.flags.remove('Destroyed')
  const original = f.progression.stateForDraft.bind(f.progression)
  let armed = true
  f.progression.stateForDraft = (draft: any) => {
    const state = original(draft)
    if (armed) {
      armed = false
      f.player.base.flags.add('Destroyed')
    }
    return state
  }
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          stage(f, 1, draft)
        }),
      /superseded/,
    )
    assert.equal(armed, false)
  } finally {
    f.progression.stateForDraft = original
    f.player.base.flags.remove('Destroyed')
  }
  assert.deepEqual(f.aid.pcCurrentAidSnapshot(), before)
  turn(f, 1)
  assert.equal(read(f), 0x28000800)
})

test('genuine draft, strict selected direction, finalizer join and captured intrinsic reviews cannot be replaced by DTOs or shadows', async t => {
  const ordinary = await fixture(t, { pcCurrentAid: false })
  assert.equal(ordinary.aid.profile, 'unchanged-source-controlled-current-aid-v1')
  assert.throws(
    () =>
      ordinary.prepare((draft: any) => {
        stage(ordinary, 1, draft)
      }),
    /not enabled/,
  )
  const f = await fixture(t),
    before = f.aid.pcCurrentAidSnapshot()
  let draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    assert.throws(() => api.Aid.prototype.stagePcStandDirection.call({ ...f.aid }, 1, d), TypeError)
  })
  tx.rollback()
  assert.throws(() => stage(f, 1, { ...draft }), /draft|active|capability|invocation/i)
  for (const bad of [-1, 8, NaN, 1.5, '1'])
    assert.throws(
      () =>
        f.prepare((d: any) => {
          stage(f, bad as number, d)
        }),
      /direction0..7/,
    )
  f.aid.readCurrentAid = () => {
    throw Error('caller shadow must not replace captured native source review')
  }
  turn(f, 3)
  assert.equal(read(f), 0x28001800)
  f.setFinalizerJoin(false)
  const missing = f.prepare((d: any) => {
    stage(f, 2, d)
  })
  assert.throws(() => missing.commit(), /superseded/)
  missing.rollback()
  f.setFinalizerJoin(true)
  assert.equal(read(f), 0x28001800)
  assert.equal(before.currentAid, 0x28002000)
})

test('bounded PC word image reader rejects mutable-source substitution, nonstanding words and getter/Proxy grants', async t => {
  const f = await fixture(t)
  turn(f, 5)
  const saved = f.aid.pcCurrentAidSnapshot()
  assert.deepEqual(api.readOriginalPcCurrentAidSnapshot(json(saved)), saved)
  assert.equal(Object.isFrozen(saved), true)
  for (const changed of [
    { currentAid: 0x28002040 },
    { currentAid: 0x28006000 },
    { currentAid: 0xd0302000 },
    { sourceAid: 0x28000000 },
    { revision: -1 },
    { extra: 0 },
  ])
    assert.throws(() => api.readOriginalPcCurrentAidSnapshot({ ...saved, ...changed }), /PC current AID|standing/)
  let calls = 0
  const getter = { ...saved }
  Object.defineProperty(getter, 'currentAid', {
    get() {
      calls++
      return saved.currentAid
    },
  })
  assert.throws(() => api.readOriginalPcCurrentAidSnapshot(getter), /DATA/)
  assert.equal(calls, 0)
  assert.throws(() => api.readOriginalPcCurrentAidSnapshot(new Proxy(saved, {})), /plain bounded/)
  const current = f.player.visual.classes.current,
    raw = Object.getOwnPropertyDescriptor(current, 'rawId')
  current.rawId = saved.currentAid
  try {
    assert.throws(() => read(f), /descriptor changed/)
  } finally {
    if (raw) Object.defineProperty(current, 'rawId', raw)
    else assert.equal(Reflect.deleteProperty(current, 'rawId'), true)
  }
  assert.equal(read(f), saved.currentAid)
})

test('same genuine source generation installs an earlier PC word image and real late undo restores the prior live direction', async t => {
  const f = await fixture(t)
  turn(f, 1)
  const saved = json(f.aid.pcCurrentAidSnapshot())
  turn(f, 7)
  const before = f.aid.pcCurrentAidSnapshot(),
    registry = f.manager.entities
  const failed = generationRestore(f, saved, true)
  failed.preflight()
  assert.throws(() => failed.apply(), /late genuine PC word restore failure/)
  failed.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.aid.pcCurrentAidSnapshot(), before)
  const restored = generationRestore(f, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  assert.deepEqual(f.aid.pcCurrentAidSnapshot(), saved)
  assert.equal(read(f), 0x28000800)
  assert.equal(f.manager.entities === registry, false)
  assert.equal(loader(f)[0], 0x28002000)
})

test('fresh genuine source world restores only the scalar PC image through its own source Resource/reference generation', async t => {
  const first = await fixture(t)
  turn(first, 3)
  const saved = json(first.aid.pcCurrentAidSnapshot()),
    fresh = await fixture(t)
  const restore = generationRestore(fresh, saved)
  restore.preflight()
  restore.apply()
  restore.publish()
  assert.deepEqual(fresh.aid.pcCurrentAidSnapshot(), saved)
  assert.equal(fresh.player === first.player, false)
  assert.equal(fresh.manager === first.manager, false)
  assert.equal(read(fresh), 0x28001800)
  assert.equal(loader(fresh)[0], 0x28002000)
  turn(fresh, 6)
  assert.equal(read(first), 0x28001800)
  assert.equal(read(fresh), 0x28003000)
})

export type {}

test('ordinary genuine PC word drafts cannot masquerade as Source combat read transitions', async t => {
  const f = await fixture(t),
    before = read(f)
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('foreign source supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('foreign source supplier')
      },
    },
  )
  const tx = f.prepare((draft: any) => {
    stage(f, 1, draft)
    const after = read(f, draft)
    assert.equal(api.acceptsAuthorityOriginalSourcePcCombatAidRead(f.aid, foreign, draft, before, after), false)
    assert.equal(api.readAuthorityOriginalSourcePcCombatAidWork(f.aid, foreign, foreign, draft), undefined)
  })
  tx.rollback()
  assert.equal(read(f), before)
  assert.equal(calls, 0)
  turn(f, 2)
  assert.equal(read(f), 0x28001000)
})
test('a genuine PC Aid owner still requires the defining transient Source World claim before mutation', async t => {
  const f = await fixture(t),
    before = read(f)
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('foreign combat grant')
      },
      getPrototypeOf() {
        calls++
        throw Error('foreign combat grant')
      },
    },
  )
  assert.throws(() =>
    f.prepare((draft: any) => api.stageAuthorityOriginalSourcePcCombatAid(f.aid, foreign, foreign, foreign, draft)),
  )
  assert.equal(calls, 0)
  assert.equal(read(f), before)
  turn(f, 6)
  assert.equal(read(f), 0x28003000)
})

test('Ground canonical PC metadata reads only the committed word and grants no foreign actor or draft preview', async t => {
  const f = await fixture(t),
    before = read(f),
    ground = () => api.peekAuthorityOriginalCommittedPcGroundAid(f.aid, f.player)
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
    },
  )
  assert.equal(api.peekAuthorityOriginalCommittedPcGroundAid(f.aid, foreign), null)
  assert.equal(api.peekAuthorityOriginalCommittedPcGroundAid(f.aid, f.npc), null)
  assert.equal(calls, 0)
  const tx = f.prepare((draft: any) => {
    assert.equal(stage(f, 3, draft), true)
    assert.equal(ground(), before)
    assert.equal(read(f, draft), 0x28001800)
  })
  assert.equal(ground(), before)
  tx.commit()
  assert.equal(ground(), 0x28001800)
  tx.preflightRollback()
  tx.rollback()
  assert.equal(ground(), before)
  assert.throws(() => api.peekAuthorityOriginalCommittedPcGroundAid(Object.create(api.Aid.prototype), f.player))
})
test('Ground committed PC scalar follows genuine restore apply and undo while ordinary AID reads retain quarantine', async t => {
  const f = await fixture(t)
  turn(f, 1)
  const saved = json(f.aid.pcCurrentAidSnapshot())
  turn(f, 7)
  const before = read(f),
    ground = () => api.peekAuthorityOriginalCommittedPcGroundAid(f.aid, f.player)
  const restored = generationRestore(f, saved)
  assert.throws(() => read(f), /reserves/)
  assert.equal(ground(), before)
  restored.preflight()
  restored.apply()
  assert.equal(ground(), 0x28000800)
  assert.throws(() => read(f), /reserves/)
  restored.rollback()
  assert.equal(ground(), before)
  assert.equal(read(f), before)
})
