// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine native-byte fixture -> GroundSources/References/SourceAID/Resources/
// ObjectLights/render/common commit. Source current words and normalized clock
// private snapshot and same-live-composition restore only; no Server/checkpoint
// generation/public kind8 or native wall-time parity claim.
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
        "export {default as Aid,readAuthorityOriginalNativePcAidRestoreState,peekAuthorityOriginalNativePcAid,prepareAuthorityOriginalNativePcAidRestore} from './server/authority/AuthorityOriginalCurrentAid'",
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
        "export {default as EyeCandyPool, readOriginalOverlayCurrentWordSnapshot,snapshotAuthorityOriginalOverlayWords,prepareAuthorityOriginalOverlayWordRestore} from './server/authority/AuthorityEyeCandyPool'",
        "export {loadOriginalAnimEyeCandyContent, readOriginalDamageEyeCandyNativeFacts} from './server/authority/OriginalAnimEyeCandyContent'",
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
const json = (value: any) => JSON.parse(JSON.stringify(value))
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function play(f: any, id = NPC) {
  commit(
    f.prepare((d: any) => {
      f.pool.playSpellComponent(id, 150, 2, d)
    }),
  )
}
function advance(f: any, ms: number) {
  commit(
    f.prepare((d: any) => {
      f.pool.stageAdvance(ms, false, d)
    }),
  )
}
function install(p: any) {
  p.preflightApply()
  p.apply()
  p.publish()
  p.discard()
}
const read = (f: any, input: any) => api.readOriginalOverlayCurrentWordSnapshot(input, f.eyeContent, f.lightContent)

async function damageImage(t: import('node:test').TestContext) {
  const f = await fixture(t),
    { createAnimEyeCandyFixture } =
      require('./fixtures/original-anim-eye-candy.cts') as import('./fixtures/original-anim-eye-candy.cts').AnimEyeCandyFixtures,
    bytes = createAnimEyeCandyFixture(),
    content = await api.loadOriginalAnimEyeCandyContent(bytes.document, bytes.reader)
  t.after(() => content.dispose())
  play(f)
  f.events()
  advance(f, 66.5)
  const saved = json(f.pool.currentWordSnapshot()),
    effectId = 'd'.repeat(32),
    definition = content.definition(2),
    facts = api.readOriginalDamageEyeCandyNativeFacts(content, 2)
  saved.damageCatalogIdentity = content.identity
  saved.sequence++
  saved.actors[0].fore[0] = api.setOriginalEyeCandyArtFrame(
    api.setOriginalEyeCandyArtScale(facts.foreWord, 3),
    1,
    definition.frameCount,
  )
  saved.actors[0].foreOwners[0] = effectId
  saved.continuations.push({
    actorId: '0',
    fore: 0,
    back: -1,
    nextMs: 0,
    effectId,
    playSequence: saved.sequence,
    beginAnimationMs: 66,
    rotation: 0,
    nativeScaleCode: 3,
    catalogIdentity: content.identity,
    definitionIdentity: definition.identity,
    nativeDamage: { definitionId: 2 },
  })
  return {
    f,
    content,
    saved,
    read: (input: any) => api.readOriginalOverlayCurrentWordSnapshot(input, f.eyeContent, f.lightContent, content),
  }
}

test('mixed overlay image preserves native damage words without inventing a spell-clock deadline or a live grant', async t => {
  const { f, content, saved, read: readDamage } = await damageImage(t),
    image = readDamage(saved)
  assert.equal(image.version, 2)
  assert.equal(image.damageCatalogIdentity, content.identity)
  assert.deepEqual(
    image.continuations.map((c: any) => [c.nativeDamage?.definitionId ?? null, c.nextMs]),
    [
      [null, 132],
      [2, 0],
    ],
  )
  assert.equal(api.originalEyeCandyArtFrame(image.actors[0].fore[0]), 1)
  assert.equal(Object.isFrozen(image.continuations[1].nativeDamage), true)
  assert.deepEqual(readDamage(json(image)), image)
  // A numeric image with a real content brand cannot enroll an unpaired Pool.
  assert.throws(() => f.pool.prepareCurrentWordRestore(saved), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
  assert.equal(f.pool.currentWords('0').fore[0], EMPTY)
})

test('native NPC damage image retains its own source actor and lane without granting live damage ownership', async t => {
  const { f, saved, read: readDamage } = await damageImage(t),
    pc = saved.actors[0],
    npc = saved.actors[1],
    play = saved.continuations[1]
  // Keep the NPC's spell in lane0 and give its damage a separate foreground lane.
  npc.fore[1] = api.setOriginalEyeCandyArtScale(pc.fore[0], 4)
  npc.foreOwners[1] = pc.foreOwners[0]
  pc.fore[0] = EMPTY
  pc.foreOwners[0] = null
  play.actorId = NPC
  play.fore = 1
  play.nativeScaleCode = 4
  const image = readDamage(saved)
  assert.equal(image.continuations[1].actorId, NPC)
  assert.equal(image.continuations[1].fore, 1)
  assert.equal(image.actors[0].fore[0], EMPTY)
  assert.equal(api.originalEyeCandyArtFrame(image.actors[1].fore[1]), 1)
  assert.deepEqual(readDamage(json(image)), image)
  const bad = (edit: (x: any) => void) => {
    const x = json(saved)
    edit(x)
    assert.throws(() => readDamage(x), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
  }
  bad(x => (x.continuations[1].actorId = 'unknown-source-actor'))
  bad(x => (x.continuations[1].actorId = '0'))
  bad(x => {
    x.actors[0].fore[1] = x.actors[1].fore[1]
    x.actors[0].foreOwners[1] = x.actors[1].foreOwners[1]
    x.actors[1].fore[1] = EMPTY
    x.actors[1].foreOwners[1] = null
  })
  bad(x => (x.actors[1].sourcePath = '16086.json'))
  bad(x => (x.actors[1].documentSha256 = x.actors[0].documentSha256))
  assert.throws(() => f.pool.prepareCurrentWordRestore(saved), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
  assert.equal(f.pool.currentWords(NPC).fore[1], EMPTY)
})

test('native overlay reader rejects wrong catalogs slots clocks definitions and executable marker fields', async t => {
  const { saved, read: readDamage } = await damageImage(t),
    bad = (edit: (x: any) => void) => {
      const x = json(saved)
      edit(x)
      assert.throws(() => readDamage(x), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
    }
  bad(x => (x.damageCatalogIdentity = null))
  bad(x => (x.continuations[1].nativeDamage.definitionId = 11))
  bad(x => (x.continuations[1].definitionIdentity = '0'.repeat(64)))
  bad(x => (x.continuations[1].back = 0))
  bad(x => (x.continuations[1].nextMs = 132))
  bad(x => (x.continuations[1].rotation = 1))
  bad(x => (x.continuations[1].nativeScaleCode = 1))
  bad(x => (x.continuations[1].actorId = NPC))
  bad(x => (x.actors[0].foreOwners[0] = null))
  bad(x => (x.actors[0].fore[0] = EMPTY))
  bad(x => (x.actors[0].fore[0] = (x.actors[0].fore[0] ^ 1) >>> 0))
  bad(x => (x.continuations[1].nativeDamage = null))
  bad(x => (x.continuations[0].nativeDamage = { definitionId: 2 }))
  let calls = 0
  const accessor = json(saved)
  Object.defineProperty(accessor.continuations[1].nativeDamage, 'definitionId', {
    get() {
      calls++
      throw Error('accessor')
    },
  })
  assert.throws(() => readDamage(accessor), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
  const proxy = json(saved)
  proxy.continuations[1].nativeDamage = new Proxy(
    { definitionId: 2 },
    {
      ownKeys() {
        calls++
        throw Error('proxy')
      },
    },
  )
  assert.throws(() => readDamage(proxy), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
  assert.equal(calls, 0)
})

test('overlay image rejects obsolete version1 and retired damage content before inspecting supplied data', async t => {
  const { f, content, saved, read: readDamage } = await damageImage(t)
  const old = json(saved)
  old.version = 1
  assert.throws(() => readDamage(old), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
  content.dispose()
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('keys')
      },
    },
  )
  assert.throws(
    () => api.readOriginalOverlayCurrentWordSnapshot(supplier, f.eyeContent, f.lightContent, content),
    /disposed/,
  )
  assert.equal(calls, 0)
})

test('defining overlay snapshot and restore bypass public shadows while unpaired native PC owners refuse suppliers', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  advance(f, 66.5)
  const saved = api.snapshotAuthorityOriginalOverlayWords(f.pool)
  Object.defineProperty(f.pool, 'currentWordSnapshot', {
    value() {
      throw Error('snapshot shadow')
    },
  })
  Object.defineProperty(f.pool, 'prepareCurrentWordRestore', {
    value() {
      throw Error('restore shadow')
    },
  })
  advance(f, 66)
  install(api.prepareAuthorityOriginalOverlayWordRestore(f.pool, saved))
  assert.deepEqual(api.snapshotAuthorityOriginalOverlayWords(f.pool), saved)
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('keys')
      },
    },
  )
  assert.throws(() => api.peekAuthorityOriginalNativePcAid(f.aid, supplier, supplier), /pairing/)
  assert.throws(() => api.prepareAuthorityOriginalNativePcAidRestore(f.aid, supplier, supplier))
  assert.throws(() => api.readAuthorityOriginalNativePcAidRestoreState(f.aid, supplier, supplier))
  for (const owner of [{}, Object.create(api.EyeCandyPool.prototype), supplier]) {
    assert.throws(() => api.snapshotAuthorityOriginalOverlayWords(owner))
    assert.throws(() => api.prepareAuthorityOriginalOverlayWordRestore(owner, supplier, supplier))
  }
  assert.equal(calls, 0)
})

test('committed snapshot survives queue drain and retains exact source timing and independent lane metadata', async t => {
  const f = await fixture(t)
  play(f)
  const original = f.events().find((row: any) => row.namespace === 'spell').event
  advance(f, 250)
  advance(f, 80.5)
  const saved = f.pool.currentWordSnapshot(),
    target = saved.actors[1]
  assert.equal(saved.animationMs, 330)
  assert.equal(saved.fractionMs, 0.5)
  assert.equal(saved.continuations[0].nextMs, 396)
  assert.equal(saved.continuations[0].effectId, original.effectId)
  assert.equal(saved.continuations[0].beginAnimationMs, 0)
  assert.equal(saved.continuations[0].nativeScaleCode, 4)
  assert.equal(saved.continuations[0].rotation, 4)
  assert.equal(target.foreOwners[0], original.effectId)
  assert.equal(target.backOwners[0], original.effectId)
  assert.equal(api.originalEyeCandyArtFrame(target.fore[0]), 5)
  assert.equal(f.events().length, 0)
  assert.deepEqual(read(f, json(saved)), saved)
  assert.equal(Object.isFrozen(saved.actors[1].fore), true)
  const lanes = f.pool.currentWordLanes()
  assert.deepEqual(
    lanes.map((row: any) => [row.kind, row.index, row.frame, row.effectId]),
    [
      [6, 0, 5, original.effectId],
      [7, 0, 5, original.effectId],
    ],
  )
  assert.equal(
    lanes.every((row: any) => row.actorIncarnation && row.playSequence === original.sequence),
    true,
  )
  for (let n = 0; n < 3; n++) {
    f.pool.currentWords(NPC)
    f.pool.currentWordLanes()
    assert.deepEqual(f.pool.currentWordSnapshot(), saved)
  }
})
test('saved spell rotation belongs to its captured overlay words rather than the initial MOB direction', async t => {
  const f = await fixture(t)
  play(f)
  const saved = json(f.pool.currentWordSnapshot()),
    playRow = saved.continuations[0],
    actor = saved.actors.find((r: any) => r.id === NPC)
  playRow.rotation = (playRow.rotation + 1) % 8
  for (const words of [actor.fore, actor.back])
    for (let i = 0; i < words.length; i++)
      if (words[i] !== EMPTY) words[i] = api.setOriginalEyeCandyArtRotation(words[i], playRow.rotation)
  assert.deepEqual(read(f, saved), saved)
  const invalid = json(saved)
  invalid.continuations[0].rotation = 8
  assert.throws(() => read(f, invalid), /provenance or clock/)
  const mismatched = json(saved)
  mismatched.continuations[0].rotation = (playRow.rotation + 1) % 8
  assert.throws(() => read(f, mismatched), /unreachable native visible word/)
  install(f.pool.prepareCurrentWordRestore(saved))
  advance(f, 66)
  assert.equal(f.pool.currentWordSnapshot().continuations[0].rotation, playRow.rotation)
  assert.equal(
    f.pool.currentWordLanes().every((row: any) => row.rotation === playRow.rotation && row.frame === 1),
    true,
  )
})

test('same-live-source restore installs exact clock fraction and original remaining continuation without replaying delivery', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  advance(f, 250)
  advance(f, 80.5)
  const saved = f.pool.currentWordSnapshot()
  advance(f, 200)
  play(f, '0')
  const before = f.pool.currentWordSnapshot(),
    p = f.pool.prepareCurrentWordRestore(json(saved))
  assert.equal(f.pool.currentWords('0').fore[0] !== EMPTY, true)
  assert.throws(() => f.events(), /delivery is reserved/)
  p.preflightApply()
  p.apply()
  assert.equal(
    f.pool.currentWords('0').fore.every((word: number) => word === EMPTY),
    true,
  )
  assert.equal(f.pool.currentWords(NPC).animationMs, 330)
  assert.equal(api.originalEyeCandyArtFrame(f.pool.currentWords(NPC).fore[0]), 5)
  p.publish()
  p.discard()
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
  assert.equal(f.events().length, 0)
  advance(f, 65.25)
  assert.equal(f.pool.currentWordSnapshot().animationMs, 395)
  assert.equal(f.pool.currentWordSnapshot().fractionMs, 0.75)
  assert.equal(api.originalEyeCandyArtFrame(f.pool.currentWords(NPC).fore[0]), 5)
  advance(f, 0.25)
  assert.equal(api.originalEyeCandyArtFrame(f.pool.currentWords(NPC).fore[0]), 6)
  for (const ms of [250, 211]) advance(f, ms)
  assert.equal(f.pool.currentWordSnapshot().animationMs, 857)
  advance(f, 1)
  assert.equal(f.pool.currentWords(NPC).fore[0], EMPTY)
  assert.equal(before.animationMs, 530)
})

test('fresh genuine source composition resolves saved scalar owners through its own real common reference and light participants', async t => {
  const a = await fixture(t)
  play(a)
  a.events()
  advance(a, 66)
  const saved = json(a.pool.currentWordSnapshot()),
    aIncarnation = a.pool.currentWordLanes()[0].actorIncarnation
  const b = await fixture(t),
    reference = b.references.prepareUniverse(b.manager.entities, b.mint()),
    restore = b.pool.prepareCurrentWordRestore(saved),
    common = api.prepareAuthorityWorldCommit([reference, b.links(reference), b.population(reference), restore])
  common.preflightApply()
  common.apply()
  common.publish()
  common.discard()
  assert.deepEqual(b.pool.currentWordSnapshot(), saved)
  assert.equal(b.pool.currentWordLanes()[0].actorIncarnation !== aIncarnation, true)
  assert.equal(b.manager === a.manager, false)
  assert.equal(b.npc === a.npc, false)
  assert.equal(b.pool.currentWordLanes()[0].frame, 1)
  assert.equal(b.events().length, 0)
  assert.equal(b.npc.visual.classes.current.rawId, 0xd0302000)
  assert.equal(b.manager.prototypes.get('17190').visual.classes.current.rawId, 0x2a002000)
})

test('late common-world failure rewinds exact words provenance flags queue clock and independent light and render predecessors', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  advance(f, 66)
  const old = f.pool.currentWordSnapshot()
  play(f, '0')
  advance(f, 66)
  const before = f.pool.currentWordSnapshot(),
    queued = f.pool.currentWordLanes().find((row: any) => row.actorId === '0').effectId
  f.npc.base.flags.add('Off')
  const lightBefore = JSON.stringify(f.lights.snapshot()),
    renderBefore = f.lights.renderState.read(f.npc),
    restore = f.pool.prepareCurrentWordRestore(old),
    fault = {
      preflightApply() {},
      apply() {
        throw Error('late exact source restore fault')
      },
      preflightRollback() {},
      rollback() {},
      publish() {},
      discard() {},
    },
    common = api.prepareAuthorityWorldCommit([restore, fault])
  common.preflightApply()
  assert.throws(() => common.apply(), /late exact source restore fault/)
  common.preflightRollback()
  common.rollback()
  common.discard()
  assert.deepEqual(f.pool.currentWordSnapshot(), before)
  assert.equal(f.npc.base.flags.has('Off'), true)
  assert.equal(JSON.stringify(f.lights.snapshot()), lightBefore)
  assert.equal(f.lights.renderState.read(f.npc), renderBefore)
  assert.deepEqual(
    f
      .events()
      .filter((row: any) => row.namespace === 'spell')
      .map((row: any) => row.event.effectId),
    [queued],
  )
  install(f.pool.prepareCurrentWordRestore(old))
  assert.deepEqual(f.pool.currentWordSnapshot(), old)
  assert.equal(f.events().length, 0)
})

test('slot reuse preserves ordered duplicate continuations and CURRENT per-lane frame instead of original-age replay', async t => {
  const f = await fixture(t)
  commit(
    f.prepare((d: any) => {
      f.pool.playSpellComponent(NPC, 150, 2, d)
      f.pool.stageRemoveOverlay(NPC, 6, 0, d)
      f.pool.playSpellComponent(NPC, 150, 2, d)
    }),
  )
  f.events()
  advance(f, 66)
  const saved = f.pool.currentWordSnapshot(),
    [a, b] = saved.continuations,
    row = saved.actors[1]
  assert.deepEqual(
    saved.continuations.map((c: any) => [c.fore, c.back, c.nextMs]),
    [
      [0, 0, 132],
      [0, 1, 132],
    ],
  )
  assert.equal(a.effectId !== b.effectId, true)
  assert.equal(row.foreOwners[0], b.effectId)
  assert.equal(row.backOwners[0], a.effectId)
  assert.equal(row.backOwners[1], b.effectId)
  assert.deepEqual(
    f.pool.currentWordLanes().map((c: any) => [c.kind, c.index, c.frame]),
    [
      [6, 0, 2],
      [7, 0, 1],
      [7, 1, 1],
    ],
  )
  assert.deepEqual(read(f, json(saved)), saved)
  advance(f, 66)
  install(f.pool.prepareCurrentWordRestore(saved))
  advance(f, 66)
  assert.deepEqual(
    f.pool.currentWordLanes().map((c: any) => [c.kind, c.index, c.frame]),
    [
      [6, 0, 4],
      [7, 0, 2],
      [7, 1, 2],
    ],
  )
})

test('saved missing lanes remain absent until exact next continuation performs ordered native paired cleanup', async t => {
  for (const kind of [6, 7]) {
    const f = await fixture(t)
    play(f)
    f.events()
    commit(
      f.prepare((d: any) => {
        f.pool.stageRemoveOverlay(NPC, kind, 0, d)
      }),
    )
    f.events()
    const saved = f.pool.currentWordSnapshot()
    assert.equal(saved.continuations.length, 1)
    assert.equal(saved.actors[1][kind === 6 ? 'foreOwners' : 'backOwners'][0], null)
    advance(f, 66)
    assert.equal(f.pool.currentWordLanes().length, 0)
    install(f.pool.prepareCurrentWordRestore(saved))
    advance(f, 65)
    assert.equal(f.pool.currentWordLanes().length, 1)
    advance(f, 1)
    assert.deepEqual(
      f.events().map((row: any) => [row.event.kind, row.event.index]),
      [
        [6, 0],
        [7, 0],
      ],
    )
    assert.equal(f.pool.currentWordLanes().length, 0)
  }
})

test('reused native slots can keep an older continuation after its original858ms age without fabricating a fresh deadline', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  const original = f.pool.currentWordSnapshot().continuations[0].effectId
  for (const ms of [250, 250, 250, 107]) advance(f, ms)
  commit(
    f.prepare((d: any) => {
      f.pool.stageRemoveOverlay(NPC, 6, 0, d)
      f.pool.stageRemoveOverlay(NPC, 7, 0, d)
      f.pool.playSpellComponent(NPC, 150, 2, d)
    }),
  )
  f.events()
  advance(f, 1)
  const saved = f.pool.currentWordSnapshot()
  assert.equal(saved.animationMs, 858)
  assert.equal(saved.continuations[0].effectId, original)
  assert.equal(saved.continuations[0].nextMs, 924)
  assert.equal(saved.continuations[1].nextMs, 923)
  assert.equal(saved.continuations[0].beginAnimationMs, 0)
  assert.deepEqual(
    f.pool.currentWordLanes().map((row: any) => row.frame),
    [1, 1],
  )
  assert.deepEqual(read(f, json(saved)), saved)
  install(f.pool.prepareCurrentWordRestore(saved))
  assert.equal(f.pool.currentWordSnapshot().continuations[0].effectId, original)
})

test('strict image reader refuses forged words provenance source clocks and all non-own graph surfaces without invoking getters', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  const saved = json(f.pool.currentWordSnapshot()),
    bad = (edit: (x: any) => void) => {
      const x = json(saved)
      edit(x)
      assert.throws(() => read(f, x), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
    }
  bad(x => (x.extra = 0))
  bad(x => (x.sourceIdentity = '0'.repeat(64)))
  bad(x => (x.actors[1].documentSha256 = '0'.repeat(64)))
  bad(x => (x.actors[1].prototypeSha256 = '0'.repeat(64)))
  bad(x => (x.actors[1].fore[0] = 0))
  bad(x => (x.actors[1].fore[0] = (x.actors[1].fore[0] ^ 0x10000) >>> 0))
  bad(x => (x.actors[1].underlay[0] = 0))
  bad(x => (x.actors[1].foreOwners[0] = null))
  bad(x => (x.actors[1].backOwners[1] = x.continuations[0].effectId))
  bad(x => (x.continuations[0].nativeScaleCode = 3))
  bad(x => (x.continuations[0].rotation = 0))
  bad(x => (x.continuations[0].nextMs = 65))
  bad(x => (x.continuations[0].beginAnimationMs = 1))
  bad(x => (x.fractionMs = 1))
  bad(x => (x.animationMs = -1))
  bad(x => (x.sequence = 0))
  bad(x => x.continuations.push({ ...x.continuations[0] }))
  let traps = 0
  const getter = json(saved)
  Object.defineProperty(getter, 'actors', {
    get() {
      traps++
      throw Error('accessor')
    },
  })
  assert.throws(() => read(f, getter), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
  assert.throws(
    () =>
      read(
        f,
        new Proxy(saved, {
          ownKeys() {
            traps++
            throw Error('proxy')
          },
        }),
      ),
    { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' },
  )
  const hole = json(saved)
  delete hole.actors[1].fore[3]
  assert.throws(() => read(f, hole), { code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT' })
  assert.equal(traps, 0)
})

test('unapplied discard leaves old image and delivery intact and outstanding drafts cannot be checkpointed or restored', async t => {
  const f = await fixture(t)
  play(f)
  const saved = f.pool.currentWordSnapshot(),
    restore = f.pool.prepareCurrentWordRestore(saved)
  assert.throws(() => f.pool.currentWordSnapshot(), /outstanding source transaction/)
  assert.throws(() => f.pool.prepareCurrentWordRestore(saved), /another source transaction/)
  assert.throws(
    () =>
      f.prepare((d: any) => {
        f.pool.stageAdvance(1, false, d)
      }),
    /another current-word transaction/,
  )
  restore.discard()
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
  assert.equal(f.events().filter((row: any) => row.namespace === 'spell').length, 1)
  const tx = f.prepare((d: any) => {
    f.pool.stageAdvance(1, false, d)
  })
  assert.throws(() => f.pool.currentWordSnapshot(), /outstanding source transaction/)
  assert.throws(() => f.pool.prepareCurrentWordRestore(saved), /another source transaction/)
  tx.rollback()
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
})

test('ordinary Resource epoch restoration and source selector replacement still revoke image install without an explicit genuine generation', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  const saved = f.pool.currentWordSnapshot(),
    p = f.pool.prepareCurrentWordRestore(saved),
    current = f.npc.visual.classes.current,
    old = current.name
  current.name = 'AChangedSourceName'
  assert.throws(() => p.preflightApply(), /descriptor changed/)
  current.name = old
  p.discard()
  const q = f.pool.prepareCurrentWordRestore(saved),
    image = f.resources.snapshot(),
    r = f.resources.prepareRestore(image, image.clockMs)
  r.preflightApply()
  r.apply()
  assert.throws(() => q.preflightApply(), /restore epoch changed/)
  q.discard()
  r.preflightRollback()
  r.rollback()
  r.discard()
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
})

/** Compose genuine existing outer restore candidates. No actor replacement or
 * source relabel; even empty Manager registration installs its actual new Map. */
function generationRestore(f: any, saved: any, epoch: { value: number }, lateFault = false) {
  const beforeEpoch = epoch.value,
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
    // Pool needs real current-AID admission before AID entry reads are reserved.
    words = f.pool.prepareCurrentWordRestore(saved, generation, nextEpoch),
    backend = f.backend?.prepareRestoreBinding(generation),
    aid = backend ? null : f.aid.prepareRestoreBinding(generation),
    modifiers = backend ? null : f.modifiers.prepareRestoreBinding(generation, f.npc, f.scripts),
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
        throw Error('late genuine changed-generation fault')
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
      ...(backend ? [backend] : [aid, modifiers]),
      words,
      ...(lateFault ? [fault] : []),
    ])
  let upstream = false
  return {
    generation,
    words,
    backend,
    aid,
    modifiers,
    resources,
    references,
    registry,
    registration,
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
      epoch.value = nextEpoch
      upstream = true
      common.apply()
    },
    publish() {
      resources.publish()
      scripts.transaction.flushEffects()
      assert.equal(scripts.transaction.publicationErrors.length, 0)
      registration.publish()
      common.publish()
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
      assert.throws(() => f.pool.currentWords(NPC), /outer rewind|outer rollback|recomposition/)
      if (backend) assert.throws(() => f.backend.readUseEligibility(f.npc), /restore is incomplete/)
      f.scripts.rollbackRestore(scripts)
      resources.rollback()
      registration.rollback()
      epoch.value = beforeEpoch
      upstream = false
      if (backend) {
        backend.rollbackComplete()
        assert.throws(() => f.backend.validate(), /outer rewind|outer rollback|recomposition/)
      } else {
        aid.rollbackComplete()
        modifiers.rollbackComplete()
      }
      words.rollbackComplete()
      generation.rollbackComplete()
      if (backend) f.backend.validate()
      words.discard()
      generation.discard()
      resources.discard()
    },
    discard() {
      assert.equal(upstream, false)
      words.discard()
      if (backend) backend.discard()
      else {
        aid.discard()
        modifiers.discard()
      }
      generation.discard()
      references.discard()
      links.discard()
      lights.discard()
      resources.discard()
      f.scripts.rollbackRestore(scripts)
      registration.rollback()
    },
  }
}

test('genuine selected source presentation joins PC87 NPC100 while publishing CURRENT independent lane frames and no raw words', async t => {
  const f = await fixture(t, { sourceBlitScale: 100 })
  play(f, '0')
  commit(
    f.prepare((d: any) => {
      f.pool.playSpellComponent(NPC, 150, 2, d)
      f.pool.stageRemoveOverlay(NPC, 6, 0, d)
      f.pool.playSpellComponent(NPC, 150, 2, d)
    }),
  )
  f.events()
  advance(f, 66)
  const p = f.pool.currentWordPresentation({ epoch: 1, revision: 7, mapId: MAP, mapEpoch: 1 }),
    read = api.readOriginalOverlayPresentation(json(p))
  assert.deepEqual(read, p)
  assert.deepEqual(
    p.lanes
      .filter((x: any) => x.actorId === '0')
      .map((x: any) => [
        x.kind,
        x.frame,
        x.sourceScale.nativeCode,
        x.sourceScale.actorPercent,
        x.sourceScale.effectivePercent,
      ]),
    [
      ['fore', 1, 3, 100, 87],
      ['back', 1, 3, 100, 87],
    ],
  )
  assert.deepEqual(
    p.lanes
      .filter((x: any) => x.actorId === NPC)
      .map((x: any) => [x.kind, x.index, x.frame, x.sourceScale.nativeCode, x.sourceScale.effectivePercent]),
    [
      ['fore', 0, 2, 4, 100],
      ['back', 0, 1, 4, 100],
      ['back', 1, 1, 4, 100],
    ],
  )
  assert.equal(JSON.stringify(p).includes('rawId'), false)
  assert.equal(JSON.stringify(p).includes('word'), false)
  assert.equal(p.sequence, f.pool.currentWordSnapshot().sequence)
  assert.throws(() => f.pool.currentWordPresentation({ epoch: 2, revision: 7, mapId: MAP }), /context differs/)
})

test('source presentation refuses unknown native BLIT percentage and genuine current geometry flag or terrain changes', async t => {
  const unsupported = await fixture(t)
  play(unsupported)
  assert.throws(() => unsupported.pool.currentWordPresentation({ epoch: 1, revision: 1, mapId: MAP }), /BLIT_SCALE100/)
  const f = await fixture(t, { sourceBlitScale: 100 })
  play(f)
  for (const flag of ['Shrunk', 'Wading', 'WaterWalking']) {
    f.npc.base.flags.add(flag)
    assert.throws(
      () => f.pool.currentWordPresentation({ epoch: 1, revision: 1, mapId: MAP }),
      /geometry flags|descriptor changed/,
    )
    f.npc.base.flags.remove(flag)
  }
  f.npc.terrainWading = true
  assert.throws(
    () => f.pool.currentWordPresentation({ epoch: 1, revision: 1, mapId: MAP }),
    /dry terrain|descriptor changed/,
  )
  delete f.npc.terrainWading
  let calls = 0
  Object.defineProperty(f.npc, 'terrainWading', {
    configurable: true,
    get() {
      calls++
      return false
    },
  })
  assert.throws(
    () => f.pool.currentWordPresentation({ epoch: 1, revision: 1, mapId: MAP }),
    /dry terrain DATA|descriptor changed/,
  )
  assert.equal(calls, 0)
  delete f.npc.terrainWading
  assert.equal(f.pool.currentWordPresentation({ epoch: 1, revision: 1, mapId: MAP }).lanes.length, 2)
})

test('source restore reserves the Pool prefix before genuine progression providers can reenter another restore or world draft', async t => {
  for (const action of ['restore', 'draft']) {
    const f = await fixture(t)
    play(f)
    const saved = f.pool.currentWordSnapshot(),
      original = f.progression.stateForDraft.bind(f.progression)
    let armed = true,
      refused = 0
    f.progression.stateForDraft = (draft: any) => {
      const state = original(draft)
      if (armed) {
        armed = false
        assert.throws(
          () =>
            action === 'restore'
              ? f.pool.prepareCurrentWordRestore(saved)
              : f.prepare((d: any) => {
                  f.pool.stageAdvance(1, false, d)
                }),
          /another source transaction|another current-word transaction/,
        )
        refused++
      }
      return state
    }
    let candidate: any
    try {
      candidate = f.pool.prepareCurrentWordRestore(saved)
      assert.equal(armed, false)
      assert.equal(refused, 1)
      candidate.discard()
    } finally {
      f.progression.stateForDraft = original
      candidate?.discard()
    }
    assert.deepEqual(f.pool.currentWordSnapshot(), saved)
    assert.equal(f.events().filter((row: any) => row.namespace === 'spell').length, 1)
  }
})

test('source restore reserves BEFORE its first real epoch callback can enter another restore or world draft', async t => {
  for (const action of ['restore', 'draft']) {
    let armed = false,
      refused = 0,
      saved: any
    const f = await fixture(t, {
      publicationEpoch: () => {
        if (armed) {
          armed = false
          assert.throws(
            () =>
              action === 'restore'
                ? f.pool.prepareCurrentWordRestore(saved)
                : f.prepare((d: any) => {
                    f.pool.stageAdvance(1, false, d)
                  }),
            /another source transaction|another current-word transaction/,
          )
          refused++
        }
        return 1
      },
    })
    play(f)
    saved = f.pool.currentWordSnapshot()
    armed = true
    const candidate = f.pool.prepareCurrentWordRestore(saved)
    assert.equal(armed, false)
    assert.equal(refused, 1)
    candidate.discard()
    assert.deepEqual(f.pool.currentWordSnapshot(), saved)
    assert.equal(f.events().filter((row: any) => row.namespace === 'spell').length, 1)
  }
})

test('source restore reviews genuine lifetime AFTER the final public epoch callback instead of accepting same-number resource drift', async t => {
  let armed = false,
    resources: any = null
  const f = await fixture(t, {
    publicationEpoch: () => {
      if (armed) {
        armed = false
        resources.preflightApply()
        resources.apply()
      }
      return 1
    },
  })
  play(f)
  f.events()
  const saved = f.pool.currentWordSnapshot(),
    candidate = f.pool.prepareCurrentWordRestore(saved),
    image = f.resources.snapshot()
  resources = f.resources.prepareRestore(image, image.clockMs)
  armed = true
  assert.throws(() => candidate.preflightApply(), /restore epoch changed/)
  assert.equal(armed, false)
  candidate.discard()
  resources.preflightRollback()
  resources.rollback()
  resources.discard()
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
})

test('same prepared source restore cannot be discarded reentrantly by its real epoch reviewer during apply', async t => {
  let armed = false,
    candidate: any = null,
    refused = 0
  const f = await fixture(t, {
    publicationEpoch: () => {
      if (armed) {
        armed = false
        for (const method of [
          'preflightApply',
          'apply',
          'preflightRollback',
          'rollback',
          'rollbackComplete',
          'publish',
          'discard',
        ]) {
          assert.throws(() => candidate[method](), /nonreentrant/)
          refused++
        }
      }
      return 1
    },
  })
  play(f)
  f.events()
  const saved = f.pool.currentWordSnapshot()
  candidate = f.pool.prepareCurrentWordRestore(saved)
  candidate.preflightApply()
  armed = true
  candidate.apply()
  candidate.publish()
  candidate.discard()
  assert.equal(armed, false)
  assert.equal(refused, 7)
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
  assert.equal(f.events().length, 0)
})

test('genuine coordinated Resource Script reference and new-registry restore installs image and fresh public actor incarnations', async t => {
  const epoch = { value: 1 },
    f = await fixture(t, { publicationEpoch: () => epoch.value, sourceBlitScale: 100 })
  play(f)
  f.events()
  advance(f, 66.5)
  const saved = f.pool.currentWordSnapshot(),
    before = f.manager.entities,
    oldTokens = f.pool.state('spell', MAP).actors.map((x: any) => x.incarnation),
    p = generationRestore(f, json(saved), epoch)
  assert.equal(p.registry === before, false)
  p.preflight()
  p.apply()
  p.publish()
  assert.equal(f.manager.entities === p.registry, true)
  assert.equal(epoch.value, 2)
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
  const tokens = f.pool.state('spell', MAP).actors.map((x: any) => x.incarnation)
  assert.equal(
    tokens.every((x: string) => !oldTokens.includes(x)),
    true,
  )
  assert.equal(
    f.pool
      .currentWordPresentation({ epoch: 2, revision: 1, mapId: MAP, mapEpoch: 2 })
      .lanes.every((x: any) => tokens.includes(x.actorIncarnation)),
    true,
  )
  assert.equal(f.events().length, 0)
  advance(f, 65.5)
  assert.equal(f.pool.currentWordSnapshot().animationMs, 132)
  assert.equal(api.originalEyeCandyArtFrame(f.pool.currentWords(NPC).fore[0]), 2)
})

test('changed-generation late fault quarantines Pool through outer undo then restores exact old queue incarnation fraction and healthy retry', async t => {
  const epoch = { value: 1 },
    f = await fixture(t, { publicationEpoch: () => epoch.value })
  play(f)
  f.events()
  advance(f, 66.5)
  const saved = f.pool.currentWordSnapshot()
  play(f, '0')
  const before = f.pool.currentWordSnapshot(),
    registry = f.manager.entities,
    tokens = f.pool.state('spell', MAP).actors.map((x: any) => x.incarnation),
    pending = f.pool.currentWordLanes().find((x: any) => x.actorId === '0').effectId,
    p = generationRestore(f, saved, epoch, true)
  p.preflight()
  assert.throws(() => p.apply(), /late genuine changed-generation fault/)
  p.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.equal(epoch.value, 1)
  assert.deepEqual(f.pool.currentWordSnapshot(), before)
  assert.deepEqual(
    f.pool.state('spell', MAP).actors.map((x: any) => x.incarnation),
    tokens,
  )
  assert.deepEqual(
    f
      .events()
      .filter((x: any) => x.namespace === 'spell')
      .map((x: any) => x.event.effectId),
    [pending],
  )
  const retry = generationRestore(f, saved, epoch)
  retry.preflight()
  retry.apply()
  retry.publish()
  assert.equal(epoch.value, 2)
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
})

test('actual source Backend composite releases its child bindings before Pool rollback tail and healthy changed-generation retry', async t => {
  const epoch = { value: 1 },
    f = await fixture(t, { deferBackend: false, publicationEpoch: () => epoch.value, sourceBlitScale: 100 })
  assert.equal(f.backend.readUseEligibility(f.npc).ready, true)
  play(f)
  f.events()
  advance(f, 66.5)
  const saved = f.pool.currentWordSnapshot(),
    registry = f.manager.entities,
    tokens = f.pool.state('spell', MAP).actors.map((x: any) => x.incarnation),
    p = generationRestore(f, saved, epoch, true)
  assert.equal(!!p.backend, true)
  p.preflight()
  assert.throws(() => p.apply(), /late genuine changed-generation fault/)
  p.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.equal(epoch.value, 1)
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
  assert.deepEqual(
    f.pool.state('spell', MAP).actors.map((x: any) => x.incarnation),
    tokens,
  )
  assert.equal(f.backend.readUseEligibility(f.npc).ready, true)
  const retry = generationRestore(f, saved, epoch)
  retry.preflight()
  retry.apply()
  retry.publish()
  assert.equal(epoch.value, 2)
  assert.equal(f.manager.entities === retry.registry, true)
  assert.deepEqual(f.pool.currentWordSnapshot(), saved)
  assert.equal(f.backend.readUseEligibility(f.npc).ready, true)
  commit(
    f.prepare((draft: any) => {
      f.backend.assertUseReady(f.npc, draft)
    }),
  )
  assert.equal(f.pool.currentWordPresentation({ epoch: 2, revision: 1, mapId: MAP, mapEpoch: 2 }).lanes.length, 2)
  assert.equal(f.events().length, 0)
})

test('copied or other-world generation refuses image preparation while unapplied genuine discard preserves current image', async t => {
  const epoch = { value: 1 },
    a = await fixture(t, { publicationEpoch: () => epoch.value }),
    b = await fixture(t)
  play(a)
  a.events()
  const saved = a.pool.currentWordSnapshot(),
    p = generationRestore(a, saved, epoch)
  assert.throws(() => b.pool.prepareCurrentWordRestore(saved, p.generation, 2), /another source composition/)
  p.discard()
  assert.deepEqual(a.pool.currentWordSnapshot(), saved)
  assert.throws(
    () => a.pool.prepareCurrentWordRestore(saved, { ...p.generation }, 2),
    /genuine source restore generation/,
  )
  assert.deepEqual(a.pool.currentWordSnapshot(), saved)
  assert.equal(a.events().length, 0)
})

export type {}
