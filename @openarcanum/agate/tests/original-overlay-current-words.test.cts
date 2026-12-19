// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine native-byte fixture -> GroundSources/References/SourceAID/Resources/
// ObjectLights/render/common commit. Source current words and normalized clock
// only; no Server/retail/restore/public kind8 or native wall-time parity claim.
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
        "export {default as Aid} from './server/authority/AuthorityOriginalCurrentAid'",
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
      sourcefile: 'source-overlay-current-word-tests.ts',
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

const MAP = 'Arcanum1-024-fixed',
  NPC = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
  EMPTY = 0xffffffff
const fixture = (t: import('node:test').TestContext, options: any = {}) =>
  createOriginalOverlayCurrentWordWorld(t, api, { deferBackend: true, ...options })
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function play(f: any, d: any) {
  f.pool.playSpellComponent(NPC, 150, 2, d)
}
function advance(f: any, ms: number, paused = false) {
  let changed: boolean | undefined
  const tx = f.prepare((d: any) => {
    changed = f.pool.stageAdvance(ms, paused, d)
  })
  commit(tx)
  return changed
}
function words(f: any) {
  const w = f.pool.currentWords(NPC)
  return { fore: [...w.fore], back: [...w.back], underlay: [...w.underlay], animationMs: w.animationMs }
}
function flags(f: any) {
  return [f.npc.base.flags.has('HasOverlays'), f.npc.base.flags.has('HasUnderlays')]
}
function render(f: any) {
  return f.lights.renderState.read(f.npc)
}

test('explicit189 forward and reverse allocate independently and step their exact13-frame words', async t => {
  const f = await fixture(t, { timedSpell: true, sourceBlitScale: 100 })
  commit(
    f.prepare((d: any) => {
      f.pool.playSpellComponent(NPC, 189, 2, d, 0)
      f.pool.playSpellComponent(NPC, 189, 2, d, 1)
    }),
  )
  const initial = f.pool.currentWordLanes()
  assert.deepEqual(
    initial.map((r: any) => [r.index, r.frame, r.nativeSpell.playFlags]),
    [
      [0, 0, 0],
      [1, 12, 1],
      [0, 0, 0],
      [1, 12, 1],
    ],
  )
  assert.equal(f.pool.currentWordSnapshot().version, 3)
  const effectPolicy = {
    profile: 'selected-source-salve-current-words-v1',
    maps: f.maps,
    currentAid: f.aid,
    resources: f.resources,
    scripts: f.scripts,
    lights: f.lights,
  }
  f.pool.assertSourceActorPresentationEffects(f.map, effectPolicy, f.npc)
  const poseBefore = f.pool.currentWordSnapshot()
  f.pool.assertSourceActorPoseEffects(f.map, effectPolicy, f.npc)
  assert.deepEqual(f.pool.currentWordSnapshot(), poseBefore)
  assert.throws(
    () => f.pool.assertSourceActorNoActiveEffects(f.map, effectPolicy, f.npc),
    /without its native damage owner/,
  )
  const projection = f.pool.currentWordPresentation({ epoch: 1, revision: 1, mapId: MAP })
  assert.equal(projection.version, 3)
  assert.deepEqual(
    projection.lanes.map((r: any) => r.definitionId),
    [1136, 1136, 1136, 1136],
  )
  advance(f, 66)
  assert.deepEqual(
    f.pool.currentWordLanes().map((r: any) => [r.index, r.frame]),
    [
      [0, 1],
      [1, 11],
      [0, 1],
      [1, 11],
    ],
  )
  advance(f, 250)
  advance(f, 250)
  advance(f, 250)
  advance(f, 250)
  assert.equal(f.pool.currentWordLanes().length, 0)
  assert.deepEqual(flags(f), [false, false])
})

test('pose compatibility authenticates staged spell pairs and preserves the stricter cleanup exclusion', async t => {
  const f = await fixture(t, { timedSpell: true }),
    effectPolicy = {
      profile: 'selected-source-salve-current-words-v1',
      maps: f.maps,
      currentAid: f.aid,
      resources: f.resources,
      scripts: f.scripts,
      lights: f.lights,
    },
    before = words(f)
  const tx = f.prepare((draft: any) => {
    f.pool.playSpellComponent(NPC, 189, 2, draft, 1)
    f.pool.assertSourceActorPoseEffects(f.map, effectPolicy, f.npc)
  })
  assert.deepEqual(words(f), before)
  tx.commit()
  f.pool.assertSourceActorPoseEffects(f.map, effectPolicy, f.npc)
  assert.throws(
    () => f.pool.assertSourceActorNoActiveEffects(f.map, effectPolicy, f.npc),
    /without its native damage owner/,
  )
  assert.throws(
    () => f.pool.assertSourceActorPoseEffects(f.map, { ...effectPolicy, maps: new Map(f.maps) }, f.npc),
    /same retained Source effect policy/,
  )
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(words(f), before)
  f.pool.assertSourceActorPoseEffects(f.map, effectPolicy, f.npc)
})

test('reverse189 preparation, late failure and committed undo preserve Source words and provenance', async t => {
  const f = await fixture(t, { timedSpell: true }),
    before = f.pool.currentWordSnapshot()
  const prepare = () => f.prepare((d: any) => f.pool.playSpellComponent(NPC, 189, 2, d, 1))
  {
    const undo = prepare()
    undo.commit()
    assert.equal(f.pool.currentWordLanes()[0].frame, 12)
    undo.preflightRollback()
    undo.rollback()
  }
  assert.deepEqual(f.pool.currentWordSnapshot(), before)
  f.fault()
  assert.throws(() => prepare().commit(), /late genuine source backend fault/)
  f.fault(false)
  assert.deepEqual(f.pool.currentWordSnapshot(), before)
  commit(prepare())
  const active = f.pool.currentWordSnapshot(),
    bad = structuredClone(active)
  bad.continuations[0].nativeSpell.playFlags = 2
  assert.throws(() => f.pool.prepareCurrentWordRestore(bad), /native spell continuation/)
  assert.deepEqual(f.pool.currentWordSnapshot(), active)
})

test('source current words install exact NPC rotation4 pair only at common apply and publish once', async t => {
  const f = await fixture(t)
  assert.equal(f.pool.usesOriginalOverlayWords, true)
  assert.equal(api.readOriginalSpellEyeCandyNativeFacts(f.eyeContent).artNumber, 373)
  assert.equal(f.eyeContent.definition(150, 2).frameCount, 13)
  assert.equal(f.eyeContent.definition(150, 2).fps, 15)
  assert.equal(f.npc.visual.classes.current.rawId, 0xd0302000)
  assert.equal(f.manager.prototypes.get('17190').visual.classes.current.rawId, 0x2a002000)
  const initial = words(f),
    tx = f.prepare((d: any) => {
      play(f, d)
    })
  assert.deepEqual(words(f), initial)
  assert.equal(f.events().length, 0)
  assert.deepEqual(flags(f), [false, false])
  tx.commit()
  assert.equal(f.events().length, 0, 'events wait for successful whole-world publication')
  const installed = words(f)
  assert.equal(api.decodeOriginalEyeCandyArtId(installed.fore[0]).number, 373)
  assert.equal(installed.fore[0], 0xeba80918)
  assert.equal(installed.back[0], 0xeba80958)
  assert.deepEqual(flags(f), [true, false])
  assert.equal(
    installed.underlay.every(w => w === EMPTY),
    true,
  )
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  const events = f.events()
  assert.deepEqual(
    events.map((row: any) => [
      row.namespace,
      row.event.rotation,
      row.event.overlaySlots?.fore,
      row.event.overlaySlots?.back,
    ]),
    [['spell', 4, 0, 0]],
  )
  tx.flushEffects()
  assert.equal(f.events().length, 0)
  assert.equal(f.npc.visual.classes.current.rawId, 0xd0302000, 'playback never rewrites source current AID')
})

test('source same-draft play clear play searches its one candidate in exact operation order', async t => {
  const f = await fixture(t),
    tx = f.prepare((d: any) => {
      play(f, d)
      f.pool.stageRemoveOverlay(NPC, 6, 0, d)
      play(f, d)
    })
  commit(tx)
  const w = words(f),
    events = f.events()
  assert.equal(w.fore[0], 0xeba80918)
  assert.equal(w.fore[1], EMPTY)
  assert.equal(w.back[0], 0xeba80958)
  assert.equal(w.back[1], 0xeba80958)
  assert.deepEqual(
    events.map((row: any) => [
      row.namespace,
      row.event.kind ?? null,
      row.event.index ?? null,
      row.event.overlaySlots?.fore ?? null,
      row.event.overlaySlots?.back ?? null,
    ]),
    [
      ['spell', null, null, 0, 0],
      ['overlay', 6, 0, null, null],
      ['spell', null, null, 0, 1],
    ],
  )
})

test('source current words preserve an unrelated real Base Off flag through apply and reverse undo', async t => {
  const f = await fixture(t),
    before = words(f),
    tx = f.prepare((d: any) => {
      d.enlist({
        apply() {
          f.npc.base.flags.add('Off')
        },
        rollback() {
          f.npc.base.flags.remove('Off')
        },
      })
      play(f, d)
    })
  tx.commit()
  assert.equal(f.npc.base.flags.has('Off'), true)
  assert.deepEqual(flags(f), [true, false])
  tx.rollback()
  assert.deepEqual(words(f), before)
  assert.equal(f.npc.base.flags.has('Off'), false)
  assert.deepEqual(flags(f), [false, false])
  assert.equal(f.events().length, 0)
})

test('source clock and frame boundaries are prepared, paused-safe and never expire from reads', async t => {
  const f = await fixture(t)
  commit(
    f.prepare((d: any) => {
      play(f, d)
    }),
  )
  f.events()
  const start = words(f)
  assert.equal(advance(f, 200, true), false)
  assert.deepEqual(words(f), start)
  assert.throws(() => f.pool.advance(100, false), /genuine world draft/)
  assert.equal(advance(f, 65), true)
  assert.equal(api.originalEyeCandyArtFrame(words(f).fore[0]), 0)
  const old = words(f),
    tx = f.prepare((d: any) => {
      f.pool.stageAdvance(1, false, d)
    })
  assert.deepEqual(words(f), old)
  commit(tx)
  assert.equal(api.originalEyeCandyArtFrame(words(f).fore[0]), 1)
  assert.equal(api.originalEyeCandyArtFrame(words(f).back[0]), 1)
  const current = words(f)
  for (let n = 0; n < 4; n++) {
    f.pool.state('spell', MAP)
    f.events()
    assert.deepEqual(words(f), current)
  }
})

test('source expiry clears retained pair in6 then7 order at858 normalized ms without wrapping', async t => {
  const f = await fixture(t)
  commit(
    f.prepare((d: any) => {
      play(f, d)
    }),
  )
  f.events()
  for (const ms of [250, 250, 250, 107]) advance(f, ms)
  assert.equal(words(f).animationMs, 857)
  assert.equal(api.originalEyeCandyArtFrame(words(f).fore[0]), 12)
  assert.deepEqual(flags(f), [true, false])
  f.events()
  advance(f, 1)
  const ended = words(f)
  assert.equal(ended.animationMs, 858)
  assert.equal(ended.fore[0], EMPTY)
  assert.equal(ended.back[0], EMPTY)
  assert.deepEqual(
    f.events().map((row: any) => [row.namespace, row.event.kind, row.event.index]),
    [
      ['overlay', 6, 0],
      ['overlay', 7, 0],
    ],
  )
  assert.deepEqual(flags(f), [false, false])
  assert.equal(advance(f, 20), false)
})

test('source missing foreground cancels pair at next continuation before any background frame step', async t => {
  const f = await fixture(t)
  commit(
    f.prepare((d: any) => {
      play(f, d)
    }),
  )
  f.events()
  commit(
    f.prepare((d: any) => {
      f.pool.stageRemoveOverlay(NPC, 6, 0, d)
    }),
  )
  assert.equal(words(f).back[0], 0xeba80958)
  f.events()
  assert.equal(advance(f, 65), true)
  assert.equal(words(f).back[0], 0xeba80958)
  advance(f, 1)
  assert.deepEqual(
    f.events().map((row: any) => [row.event.kind, row.event.index]),
    [
      [6, 0],
      [7, 0],
    ],
  )
  assert.equal(words(f).back[0], EMPTY)
  assert.deepEqual(flags(f), [false, false])
})

test('source missing background cancels pair at its next reached continuation', async t => {
  const f = await fixture(t)
  commit(
    f.prepare((d: any) => {
      play(f, d)
    }),
  )
  f.events()
  commit(
    f.prepare((d: any) => {
      f.pool.stageRemoveOverlay(NPC, 7, 0, d)
    }),
  )
  f.events()
  advance(f, 66)
  assert.equal(words(f).fore[0], EMPTY)
  assert.equal(words(f).back[0], EMPTY)
  assert.deepEqual(
    f.events().map((row: any) => [row.event.kind, row.event.index]),
    [
      [6, 0],
      [7, 0],
    ],
  )
})

test('source full background performs fore setter then compensating fore clear without play allocation', async t => {
  const f = await fixture(t)
  commit(
    f.prepare((d: any) => {
      for (let n = 0; n < 7; n++) play(f, d)
      f.pool.stageRemoveOverlay(NPC, 6, 0, d)
    }),
  )
  f.events()
  const tx = f.prepare((d: any) => {
    play(f, d)
  })
  commit(tx)
  const w = words(f)
  assert.equal(w.fore[0], EMPTY)
  assert.equal(
    w.back.every(word => word !== EMPTY),
    true,
  )
  assert.deepEqual(
    f.events().map((row: any) => [row.namespace, row.event.kind, row.event.index]),
    [['overlay', 6, 0]],
  )
})

test('source late common-world fault restores current words flags clock render and lights and grants no events', async t => {
  const f = await fixture(t)
  f.lights.renderState.write(f.npc, 0x08000000)
  const before = words(f),
    lightBefore = JSON.stringify(f.lights.snapshot()),
    renderBefore = render(f)
  f.fault()
  const tx = f.prepare((d: any) => {
    play(f, d)
    f.pool.stageAdvance(66, false, d)
    f.lights.stageOverlayLightRemoval(f.npc, 0, d)
  })
  assert.throws(() => tx.commit(), /late genuine source backend fault/)
  assert.deepEqual(words(f), before)
  assert.deepEqual(flags(f), [false, false])
  assert.equal(render(f), renderBefore)
  assert.equal(JSON.stringify(f.lights.snapshot()), lightBefore)
  assert.equal(f.events().length, 0)
  f.fault(false)
  commit(
    f.prepare((d: any) => {
      play(f, d)
    }),
  )
  assert.equal(words(f).fore[0], 0xeba80918)
})

test('source current-word receipt requires a finalizer and rejects late selector or allocation replacement', async t => {
  const f = await fixture(t),
    finalize = f.engine.host.prepareFinalizedWorld
  f.engine.host.prepareFinalizedWorld = () => undefined
  const missing = f.prepare((d: any) => {
    play(f, d)
  })
  assert.throws(() => missing.commit(), /candidate was superseded|sealed/)
  assert.equal(f.events().length, 0)
  f.engine.host.prepareFinalizedWorld = finalize
  const tx = f.prepare((d: any) => {
      play(f, d)
    }),
    current = f.npc.visual.classes.current,
    old = current.name
  current.name = 'NotTheCapturedName'
  assert.throws(() => tx.commit(), /descriptor changed/)
  current.name = old
  tx.rollback()
  const tx2 = f.prepare((d: any) => {
    play(f, d)
  })
  f.manager.removeEntity(f.npc)
  assert.throws(() => tx2.commit(), /allocation|binding|source/)
})

test('source current-word owner refuses restore epoch reset publickind8 and script-lane bypass', async t => {
  const f = await fixture(t),
    initial = words(f)
  assert.throws(
    () =>
      f.prepare((d: any) => {
        f.pool.stageRemoveOverlay(NPC, 8, 0, d)
      }),
    /underlay fields/,
  )
  assert.throws(
    () =>
      f.prepare((d: any) => {
        f.pool.playScript(NPC, 35, d)
      }),
    /admitted spell component/,
  )
  assert.throws(() => f.pool.reset(), /checkpoint composition/)
  assert.deepEqual(words(f), initial)
  const saved = f.resources.snapshot(),
    restore = f.resources.prepareRestore(saved, saved.clockMs)
  restore.preflightApply()
  restore.apply()
  restore.publish()
  restore.discard()
  assert.throws(() => f.pool.currentWords(NPC), /restore epoch changed/)
})

test('source selected PC autoscale consumes genuine current-AID race0 and retains native scale3', async t => {
  const f = await fixture(t)
  commit(
    f.prepare((d: any) => {
      f.pool.playSpellComponent('0', 150, 2, d)
    }),
  )
  const w = f.pool.currentWords('0')
  assert.equal(w.fore[0], 0xeba80916)
  assert.equal(w.back[0], 0xeba80956)
  assert.equal(api.decodeOriginalEyeCandyArtId(w.fore[0]).scale, 3)
  assert.equal(api.originalCurrentAidCritterRace(0x28002000), 0)
  assert.deepEqual(
    f.events().map((row: any) => [row.namespace, row.event.actorId, row.event.rotation]),
    [['spell', '0', 4]],
  )
})

test('current-AID rotation helper preserves exact family branches independently of physical stored rotation', () => {
  for (let family = 0; family < 16; family++) {
    const aid = ((family * 0x10000000) | 0x1200) >>> 0,
      expected = [0, 5, 6, 8, 10, 11].includes(family) ? 0 : [9, 14].includes(family) ? 1 : 2
    assert.equal(api.originalCurrentAidRotation(aid), expected)
  }
  assert.equal(api.originalCurrentAidRotation(0xd0302000), 4)
  assert.equal(api.originalCurrentAidRotation(0x28002000), 4)
  for (const bad of [-1, NaN, 0x100000000, '0']) assert.throws(() => api.originalCurrentAidRotation(bad), /unsigned32/)
})

test('source underlay zero is occupied and cannot be guessed as an initial empty word', async t => {
  for (const initialNpcUnderlay of ['zero', 'occupied']) {
    const f = await fixture(t, { initialNpcUnderlay, sourcePool: false })
    assert.throws(
      () =>
        new api.EyeCandyPool({
          ...f.poolOptions,
          originalEmptyOverlays: f.lightContent,
          originalCurrentWords: {
            profile: 'selected-source-salve-current-words-v1',
            maps: f.maps,
            currentAid: f.aid,
            resources: f.resources,
            scripts: f.scripts,
            lights: f.lights,
          },
        }),
      /not explicitly empty/,
    )
  }
})

test('current-AID race getter uses only reached family2 bits and preserves side bits', () => {
  for (let race = 0; race < 8; race++) {
    const word = (0x28002000 | (race << 24)) >>> 0
    assert.equal(api.originalCurrentAidCritterRace(word), race)
  }
  for (let family = 0; family < 16; family++)
    if (family !== 2) assert.equal(api.originalCurrentAidCritterRace(((family * 0x10000000) | 0x07000000) >>> 0), 0)
  for (const bad of [-1, NaN, 0x100000000, '0'])
    assert.throws(() => api.originalCurrentAidCritterRace(bad), /unsigned32/)
})

test('source frame masks only on an actual word write and expiry preserves independent source light0 field', async t => {
  const f = await fixture(t)
  commit(
    f.prepare((d: any) => {
      play(f, d)
    }),
  )
  f.events()
  const light = () =>
    f.lights
      .snapshot()
      .owners.find((row: any) => row.sourcePath === NPC)
      .state.fields.find((row: any) => row.slot === 0)
  const initial = JSON.stringify(light())
  assert.equal(light().aid, 0)
  f.lights.renderState.write(f.npc, 0x08000000)
  advance(f, 65)
  assert.equal(render(f), 0x08000000, 'unchanged frame does not mask render')
  advance(f, 1)
  assert.equal(render(f), 0, 'reached frame setter clears exact render bit')
  for (const ms of [250, 250, 250, 42]) advance(f, ms)
  assert.equal(words(f).animationMs, 858)
  assert.equal(words(f).fore[0], EMPTY)
  assert.equal(
    JSON.stringify(light()),
    initial,
    'retained effect light index-1 never overwrites unrelated source field0',
  )
})

test('source provider Destroyed transition cannot publish a ghost play with empty words', async t => {
  const f = await fixture(t),
    read = f.progression.stateForDraft.bind(f.progression)
  let armed = true
  f.progression.stateForDraft = (d: any) => {
    const value = read(d)
    if (armed) {
      armed = false
      f.npc.base.flags.add('Destroyed')
    }
    return value
  }
  try {
    assert.throws(
      () =>
        f.prepare((d: any) => {
          play(f, d)
        }),
      /destroyed during playback admission|lifecycle changed/,
    )
    assert.equal(armed, false)
  } finally {
    f.progression.stateForDraft = read
    f.npc.base.flags.remove('Destroyed')
  }
  assert.equal(
    words(f).fore.every(w => w === EMPTY),
    true,
  )
  assert.equal(
    words(f).back.every(w => w === EMPTY),
    true,
  )
  assert.equal(f.events().length, 0)
})

test('source late Destroyed change revokes prepared play and a destroyed scalar setter writes nothing', async t => {
  const f = await fixture(t),
    tx = f.prepare((d: any) => {
      play(f, d)
    })
  f.npc.base.flags.add('Destroyed')
  assert.throws(() => tx.commit(), /lifecycle changed|destroyed/)
  f.npc.base.flags.remove('Destroyed')
  assert.equal(f.events().length, 0)
  f.npc.base.flags.add('Destroyed')
  const before = words(f)
  commit(
    f.prepare((d: any) => {
      f.pool.stageRemoveOverlay(NPC, 6, 0, d)
    }),
  )
  assert.deepEqual(words(f), before)
  assert.equal(f.events().length, 0)
  f.npc.base.flags.remove('Destroyed')
})

test('source catalog disposal after preparation revokes current-word application', async t => {
  const f = await fixture(t),
    tx = f.prepare((d: any) => {
      play(f, d)
    })
  f.eyeContent.dispose()
  assert.throws(() => tx.commit(), /foreign or disposed content/)
  assert.deepEqual(flags(f), [false, false])
  assert.equal(render(f), 0)
  assert.throws(() => f.pool.currentWords(NPC), /foreign or disposed content/)
  assert.equal(tx.publicationErrors.length, 0)
})

function selectedLightComposition(f: any, overrides: any = {}) {
  api.ObjectLights.prototype.assertSelectedSourceBindings.call(
    f.lights,
    overrides.content ?? f.lightContent,
    overrides.manager ?? f.manager,
    overrides.maps ?? f.maps,
    overrides.player ?? f.player,
    overrides.scripts ?? f.scripts,
    overrides.actors ?? [f.player, f.npc],
  )
}

test('selected source composition ignores method shadows while the full assertion retains complete render review', async t => {
  const f = await fixture(t),
    render = f.lights.renderState,
    read = render.read,
    descriptor = Object.getOwnPropertyDescriptor(render, 'read'),
    seen: string[] = [],
    shadows = ['allocationRevision', 'handleFor', 'allocationRow'].map(
      key => [key, Object.getOwnPropertyDescriptor(f.references, key)] as const,
    )
  let shadowCalls = 0
  const restoreReferences = () => {
    for (const [key, d] of shadows) {
      if (d) Object.defineProperty(f.references, key, d)
      else delete f.references[key]
    }
  }
  render.read = function (actor: any) {
    seen.push(actor === f.player ? 'pc' : actor === f.npc ? 'npc' : 'unrelated')
    return read.call(this, actor)
  }
  for (const [key] of shadows)
    f.references[key] = () => {
      shadowCalls++
      throw Error('injected reference reader')
    }
  try {
    selectedLightComposition(f)
    assert.deepEqual(seen, [])
    assert.equal(shadowCalls, 0, 'only captured genuine private-brand methods supply selected proof')
    restoreReferences()
    f.lights.assertSourceBinding(f.lightContent, f.manager, f.maps, f.player, f.scripts, [f.player, f.npc])
    assert.equal(
      seen.includes('unrelated'),
      true,
      'the unchanged full assertion still reviews the other admitted source owner',
    )
  } finally {
    restoreReferences()
    if (descriptor) Object.defineProperty(render, 'read', descriptor)
    else delete render.read
  }
})

test('selected source composition leaves unrelated-owner proof to unchanged full world paths', async t => {
  const f = await fixture(t),
    visual = f.sogg.visual
  f.sogg.visual = Object.create(visual)
  try {
    assert.doesNotThrow(() => selectedLightComposition(f))
    assert.throws(
      () => f.lights.assertSourceBinding(f.lightContent, f.manager, f.maps, f.player, f.scripts, [f.player, f.npc]),
      /owner allocation, component, prototype or world/,
    )
    assert.throws(() => f.lights.snapshot(), /owner allocation, component, prototype or world/)
    assert.throws(
      () => f.lights.projection(MAP, { epoch: 1, revision: 1 }),
      /owner allocation, component, prototype or world/,
    )
    assert.throws(() => f.lights.advance(100), /owner allocation, component, prototype or world/)
  } finally {
    f.sogg.visual = visual
  }
  selectedLightComposition(f)
})

test('selected source composition retains selected component, prototype and allocation guards', async t => {
  const f = await fixture(t),
    visual = f.npc.visual,
    components = f.npc.components,
    prototype = f.manager.prototypes.get('17190')
  f.npc.visual = Object.create(visual)
  try {
    assert.throws(() => selectedLightComposition(f), /owner allocation, component, prototype or world/)
  } finally {
    f.npc.visual = visual
  }
  f.npc.components = [...components]
  try {
    assert.throws(() => selectedLightComposition(f), /component|allocation|activation/)
  } finally {
    f.npc.components = components
  }
  f.manager.prototypes.set('17190', f.manager.prototypes.get('17256'))
  try {
    assert.throws(() => selectedLightComposition(f), /owner allocation, component, prototype or world/)
  } finally {
    f.manager.prototypes.set('17190', prototype)
  }
  selectedLightComposition(f)
  f.manager.removeEntity(f.npc)
  assert.throws(() => selectedLightComposition(f), /allocation|admitted selected light-owner/)
})

test('selected source composition rejects an independently changed genuine reference population until its light batch joins', async t => {
  const f = await fixture(t),
    reference = f.references.prepareUniverse(f.manager.entities, f.mint())
  reference.preflightApply()
  reference.apply()
  try {
    assert.throws(() => selectedLightComposition(f), /current genuine reference population/)
  } finally {
    reference.preflightRollback()
    reference.rollback()
    reference.discard()
  }
  selectedLightComposition(f)
})

test('selected source composition refuses copied content, foreign service edges and disposed canonical ownership', async t => {
  const f = await fixture(t)
  assert.throws(() => selectedLightComposition(f, { content: { ...f.lightContent } }), /unminted object light content/)
  assert.throws(() => selectedLightComposition(f, { maps: new Map(f.maps) }), /matching genuine source light world/)
  assert.throws(() => selectedLightComposition(f, { player: f.npc }), /matching genuine source light world/)
  assert.throws(
    () => selectedLightComposition(f, { actors: [f.player, f.sogg, { sourcePath: f.npc.sourcePath }] }),
    /admitted selected light-owner binding/,
  )
  selectedLightComposition(f)
  f.lights.renderState.dispose()
  assert.throws(() => selectedLightComposition(f), /disposed/)
  f.lights.dispose()
  assert.throws(() => selectedLightComposition(f), /disposed/)
})

test('selected source composition requires a genuine population while the full initialization assertion stays compatible', async t => {
  const f = await fixture(t),
    initial = new api.ObjectLights({
      content: f.lightContent,
      manager: f.manager,
      maps: f.maps,
      player: f.player,
      scripts: f.scripts,
      controlledSourcePath: f.player.sourcePath,
    })
  try {
    assert.doesNotThrow(() =>
      initial.assertSourceBinding(f.lightContent, f.manager, f.maps, f.player, f.scripts, [f.player, f.npc]),
    )
    assert.throws(
      () =>
        initial.assertSelectedSourceBindings(f.lightContent, f.manager, f.maps, f.player, f.scripts, [f.player, f.npc]),
      /current genuine reference population/,
    )
  } finally {
    initial.dispose()
  }
  selectedLightComposition(f)
})

test('ambient metadata reads no actor render rows and grants no source actor coverage', async t => {
  const f = await fixture(t),
    render = f.lights.renderState,
    read = Object.getOwnPropertyDescriptor(render, 'read'),
    revision = Object.getOwnPropertyDescriptor(f.references, 'allocationRevision'),
    visual = f.npc.visual
  let renderCalls = 0,
    revisionCalls = 0
  render.read = () => {
    renderCalls++
    throw Error('ambient attempted actor rendering')
  }
  f.references.allocationRevision = () => {
    revisionCalls++
    throw Error('ambient attempted shadow reference proof')
  }
  f.npc.visual = Object.create(visual)
  try {
    const pair = f.lights.readAmbient()
    assert.deepEqual(pair, { indoor: 0xffffff, outdoor: 0xffffff })
    assert.equal(Object.isFrozen(pair), true)
    assert.equal(Number.isSafeInteger(f.lights.readProjectionRevision()), true)
    assert.equal(renderCalls, 0)
    assert.equal(revisionCalls, 0)
    if (revision) Object.defineProperty(f.references, 'allocationRevision', revision)
    else delete f.references.allocationRevision
    assert.throws(() => f.lights.snapshot(), /owner allocation, component, prototype or world/)
    assert.throws(
      () => f.lights.projection(MAP, { epoch: 1, revision: 1 }),
      /owner allocation, component, prototype or world/,
    )
  } finally {
    f.npc.visual = visual
    if (read) Object.defineProperty(render, 'read', read)
    else delete render.read
    if (revision) Object.defineProperty(f.references, 'allocationRevision', revision)
    else delete f.references.allocationRevision
  }
  selectedLightComposition(f)
})

test('ambient metadata retains the actual reference-population barrier without a roster snapshot', async t => {
  const f = await fixture(t),
    before = f.lights.readAmbient(),
    revision = f.lights.readProjectionRevision(),
    reference = f.references.prepareUniverse(f.manager.entities, f.mint())
  reference.preflightApply()
  reference.apply()
  try {
    assert.throws(() => f.lights.readAmbient(), /reference population changed without a light batch/)
    assert.throws(() => f.lights.readProjectionRevision(), /reference population changed without a light batch/)
  } finally {
    reference.preflightRollback()
    reference.rollback()
    reference.discard()
  }
  assert.equal(f.lights.readAmbient() === before, true)
  assert.equal(f.lights.readProjectionRevision(), revision)
})
