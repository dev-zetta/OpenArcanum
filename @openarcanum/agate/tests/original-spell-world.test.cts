// SPDX-License-Identifier: GPL-3.0-or-later
// Actual native-byte source actors, resources, admission, lights and word world.
// Casting uses REAL empty run/goal services. Its genuine separate merchant host
// is explicitly UNREACHED here; no same-world item-origin or consumption claim.
// Root's actual AuthorityServer source fixture must close those remaining joins.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalOverlayCurrentWordWorld } =
  require('./fixtures/original-overlay-current-word-world.cts') as import('./fixtures/original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldFixtures
const { originalItemSpellWorld } =
  require('./fixtures/original-item-spell-world.cts') as import('./fixtures/original-item-spell-world.cts').OriginalItemSpellWorldFixtures
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./fixtures/original-item-spell150.cts') as import('./fixtures/original-item-spell150.cts').OwnedItemSpell150Fixtures
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as SourceWorld,readAuthorityOriginalPickupCounter,retireAuthorityOriginalPickupCounter} from './server/authority/AuthorityOriginalSpellWorld'",
        "export * from './server/authority/OriginalPickupCounter'",
        "export {assertAuthorityOriginalItemSpellBackendRestore} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as Casting,snapshotAuthorityOriginalNativeCasting} from './server/authority/AuthorityOriginalSpellCasting'",
        "export {default as Runs} from './server/authority/AuthorityOriginalSpellRuns'",
        "export {loadOriginalItemSpellContent} from './server/authority/OriginalItemSpellContent'",
        "export {loadOriginalSpellGoalContent} from './server/authority/OriginalSpellGoalContent'",
        "export {default as OriginalMerchantInventoryHost,readOriginalItemSpellSource} from './server/authority/OriginalMerchantInventoryHost'",
        "export * from './server/authority/OriginalMerchantInventoryContent'",
        "export * from './server/authority/OriginalGenerators'",
        "export * from './server/authority/OriginalInventorySources'",
        "export * from './server/authority/OriginalStartup'",
        "export {originalStartingInventoryEcsItemMatches} from './server/authority/OriginalStartingInventoryEcs'",
        "export * from './server/authority/OriginalInventoryRecipeContent'",
        "export * from './server/authority/OriginalItemBirthTerrain'",
        "export * from './server/trade/OriginalInventoryGrid'",
        "export {default as InventoryOwnership} from './server/authority/InventoryOwnership'",
        "export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions'",
        "export {default as AuthorityGold} from './server/authority/AuthorityGold'",
        "export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle'",
        "export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths'",
        "export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths'",
        "export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer'",
        "export {initializeOriginalBirthPrototypes} from './server/authority/OriginalInventoryRecipePrototypes'",
        "export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement'",
        "export {default as AuthorityScripts} from './server/authority/AuthorityScripts'",
        "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {default as Aid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as SourceRestoreGeneration, prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {readOriginalOverlayPresentation} from './shared/render/OriginalOverlayPresentation'",
        "export {default as Campaign} from './server/authority/OriginalCampaignState'",
        "export * from './server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
        "export {default as Resources, readAuthorityResourceRevision, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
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
      sourcefile: 'source-overlay-current-word-tests.ts',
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

const MAP = 'Arcanum1-024-fixed',
  NPC = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex'),
  json = (value: any) => JSON.parse(JSON.stringify(value))
function row(bytes: Buffer, index: number, callback: number, yes: number, no = 0x90000000, params = [0, -1, -1]) {
  const at = 32 + index * 32
  bytes.writeUInt32LE(callback, at)
  params.forEach((n, i) => bytes.writeInt32LE(n, at + 4 + i * 4))
  bytes.writeUInt32LE(no, at + 16)
  bytes.writeUInt32LE(yes, at + 24)
}
async function goalContent() {
  const f = Buffer.alloc(512),
    o = Buffer.alloc(512)
  f.writeInt32LE(3)
  f.writeInt32LE(3, 4)
  f.writeInt32LE(1, 8)
  row(f, 0, 0x429b50, 2, 0x90000000, [0, 1, -1])
  row(f, 1, 0x429bc0, 3, 0x90000000, [0, 1, -1])
  row(f, 2, 0x4246c0, 0x7000001b, 0x90000000, [-1, -1, -1])
  o.writeInt32LE(3)
  o.writeInt32LE(4, 4)
  row(o, 0, 0x431320, 2)
  row(o, 1, 0x429f00, 0x90000000, 3, [11, -1, -1])
  row(o, 2, 0x429c80, 0x90000000, 0x90000000, [11, -1, -1])
  row(o, 14, 0x429cd0, 0, 0x90000000, [0, 11, 1])
  return api.loadOriginalSpellGoalContent(
    {
      format: 'openarcanum-original-spell-goals',
      version: 1,
      profile: 'original-item-spell-goals-v1',
      sources: {
        friendly: { path: 'owned/f.bin', sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0', sha256: hash(f) },
        ordinary: { path: 'owned/o.bin', sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0', sha256: hash(o) },
      },
    },
    {
      async readBytes(name: string) {
        return name === 'owned/f.bin' ? f : o
      },
    },
  )
}
async function fixture(
  t: import('node:test').TestContext,
  options: { sourceBlitScale?: number; beforeWorld?: (f: any) => void } = {},
) {
  const sourceCleanup: (() => unknown)[] = [],
    box: any = {}
  t.after(async () => {
    box.casting?.dispose()
    box.runs?.dispose()
    box.world?.dispose()
    box.goals?.dispose()
    box.content?.dispose()
    box.merchant?.close()
    for (const close of sourceCleanup.reverse()) await close()
  })
  const epoch = { value: 1 },
    f = await createOriginalOverlayCurrentWordWorld(
      {
        after(close: () => unknown) {
          sourceCleanup.push(close)
        },
      } as import('node:test').TestContext,
      api,
      {
        sourcePool: false,
        deferBackend: true,
        sourceBlitScale: options.sourceBlitScale ?? 100,
        publicationEpoch: () => epoch.value,
      },
    )
  // These old standalone owners have never published or run a Script. Release
  // them before the capsule captures the exact same known loader-owned graph.
  f.pool.clear()
  f.modifiers.dispose()
  f.aid.dispose()
  options.beforeWorld?.(f)
  const { currentAid: _aid, modifiers: _modifiers, overlayPool: _pool, ...base } = f.backendOptions,
    world = (box.world = new api.SourceWorld({
      ...base,
      references: f.references,
      progression: f.progression,
      campaign: f.campaign,
      content: f.content,
      epoch: () => epoch.value,
    }))
  // This host is real and byte-backed but from a separate owned fixture. NONE
  // of its item/source methods are reached by the deliberately empty run image.
  const merchant = (box.merchant = await originalItemSpellWorld(
      { ...api, social: api.converter },
      { gold: false, nativeItems: false, bindings: false },
    )),
    spellList = ownedItemSpell150Source(),
    names = ownedItemSpell150Names(),
    files = new Map([
      ['owned/SpellList.mes', spellList],
      ['owned/MagicTech.mes', names],
    ]),
    content = (box.content = await api.loadOriginalItemSpellContent(
      {
        format: 'openarcanum-original-item-spells',
        version: 1,
        profile: 'original-item-spell-150-v1',
        sources: {
          spellList: { path: 'owned/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: hash(spellList) },
          componentNames: { path: 'owned/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: hash(names) },
        },
      },
      {
        async readBytes(name: string) {
          return files.get(name)
        },
      },
    )),
    goals = (box.goals = await goalContent()),
    runs = (box.runs = new api.Runs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      references: f.references,
      ownership: f.ownership,
      merchant: merchant.host,
      scripts: f.scripts,
      resources: f.resources,
      content,
    })),
    casting = (box.casting = new api.Casting({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      runs,
      references: f.references,
      content,
      goals,
      eyeCandy: f.eyeContent,
      backend: world.backend,
    }))
  f.engine.host.prepareFinalizedWorld = (draft: any) => {
    if (!f.lights.hasOverlayLightOperations(draft) && !world.pool.hasCurrentWordOperations(draft)) return undefined
    const reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
      participants = [reference, f.links(reference), f.population(reference, draft)],
      words = world.pool.prepareFinalizedWorld(draft)
    if (words) participants.push(words)
    return api.prepareAuthorityWorldCommit(participants)
  }
  return {
    ...f,
    world,
    runs,
    casting,
    epoch,
    content,
    goals,
    box,
    events: () => world.pool.drain({ epoch: epoch.value, revision: 1, mapId: MAP }),
    image: () => ({
      words: world.snapshot(),
      runs: runs.snapshot(),
      casting: casting.snapshot(),
      lights: f.lights.snapshot(),
    }),
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function play(f: any, actor = NPC) {
  commit(
    f.prepare((draft: any) => {
      f.world.pool.playSpellComponent(actor, 150, 2, draft)
    }),
  )
}
function advance(f: any, elapsed: number) {
  commit(
    f.prepare((draft: any) => {
      f.world.pool.stageAdvance(elapsed, false, draft)
    }),
  )
}
function outer(f: any, saved: any) {
  const oldEpoch = f.epoch.value,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareRestore(f.references.snapshot(), registry, f.mint(registration), registration),
    resourceImage = f.resources.snapshot(),
    resources = f.resources.prepareRestore(resourceImage, resourceImage.clockMs),
    scripts = f.scripts.prepareRestore(f.scripts.snapshot()),
    runs = f.runs.prepareRestore(saved.runs, { references, registry, resources }),
    rows = api.readAuthorityRuntimeReferenceCandidate(references.allocations, f.references, f.manager, registry),
    bindings = rows
      .filter((r: any) => r.row.active && r.actor)
      .map((r: any) => ({
        actor: r.actor,
        seed: f.seeds.capture(r.actor, { allocations: references.allocations, registry, registration }),
        initialRenderWord: f.lights.renderState.read(r.actor),
        mapId: r.actor.map.id,
        location: [r.actor.base.location.x, r.actor.base.location.y],
        offset: [r.actor.base.offset.x, r.actor.base.offset.y],
      })),
    token = {}
  f.order.begin(token, references.allocations, registry)
  const links = f.order.prepare(token),
    lights = f.lights.preparePopulation({
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      bindings,
      operations: [],
      restore: saved.lights,
    })
  let source: any = null,
    common: any = null,
    commonStarted = false,
    upstream = false
  return {
    registration,
    registry,
    references,
    resources,
    scripts,
    runs,
    get source() {
      return source
    },
    prepare(image = saved.words, late = false) {
      source = f.world.prepareRestore(image, {
        resources,
        references,
        registry,
        registration,
        restoredEpoch: oldEpoch + 1,
        casting: f.casting,
        castingSnapshot: saved.casting,
        runs,
      })
      const fault = {
        preflightApply() {},
        apply() {
          throw Error('late actual source spell world fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      }
      common = api.prepareAuthorityWorldCommit([
        references,
        links,
        lights,
        ...source.participants,
        ...(late ? [fault] : []),
      ])
      return source
    },
    preflight() {
      registration.preflight()
      resources.preflightApply()
      scripts.metadata.preflight(false)
      common.preflightApply()
    },
    applyOuter() {
      registration.apply()
      resources.apply()
      f.scripts.restore(scripts)
      f.epoch.value = oldEpoch + 1
      upstream = true
    },
    apply() {
      this.applyOuter()
      commonStarted = true
      common.apply()
    },
    publish() {
      resources.publish()
      scripts.transaction.flushEffects()
      assert.equal(scripts.transaction.publicationErrors.length, 0)
      registration.publish()
      common.publish()
      common.discard()
      source.discard()
      resources.discard()
    },
    rollback() {
      resources.preflightRollback()
      scripts.transaction.preflightRollback()
      if (commonStarted) {
        common.preflightRollback()
        common.rollback()
      } else common.discard()
      source.discard()
      assert.throws(
        () => f.world.snapshot(),
        commonStarted ? /restoration reserves|world reads/ : /epoch changed|descriptor changed|retired|binding/,
      )
      f.scripts.rollbackRestore(scripts)
      resources.rollback()
      registration.rollback()
      f.epoch.value = oldEpoch
      upstream = false
      source.rollbackComplete()
      source.discard()
      resources.discard()
      f.world.backend.validate()
    },
    discard() {
      assert.equal(upstream, false)
      if (common) common.discard()
      source?.discard()
      if (!common) {
        runs.discard()
        references.discard()
        links.discard()
        lights.discard()
      }
      resources.discard()
      f.scripts.rollbackRestore(scripts)
      registration.rollback()
      source?.rollbackComplete()
    },
  }
}

test('capsule captures actual selected source owners and validates PC87 NPC100 before public current-lane presentation', async t => {
  const f = await fixture(t)
  assert.equal(f.world.backend.readUseEligibility(f.npc).ready, true)
  play(f, '0')
  play(f)
  f.events()
  advance(f, 66.5)
  const saved = f.world.snapshot(),
    p = f.world.currentPresentation({ epoch: 1, revision: 1, mapId: MAP, mapEpoch: 1 })
  assert.equal(saved.animationMs, 66)
  assert.equal(saved.fractionMs, 0.5)
  assert.equal(p.lanes.length, 4)
  assert.deepEqual(
    p.lanes.map((r: any) => [r.actorId, r.frame, r.sourceScale.effectivePercent]),
    [
      ['0', 1, 87],
      ['0', 1, 87],
      [NPC, 1, 100],
      [NPC, 1, 100],
    ],
  )
  assert.equal(f.runs.snapshot().runs.length, 0)
  assert.equal(f.casting.snapshot().bindings.length, 0)
})
test('capsule refuses unsupported native scale and current wet geometry during trusted construction', async t => {
  await assert.rejects(fixture(t, { sourceBlitScale: 0 }), /BLIT_SCALE100/)
  await assert.rejects(
    fixture(t, {
      beforeWorld(f) {
        f.npc.terrainWading = true
      },
    }),
    /dry terrain/,
  )
})
test('real empty Casting restore crosses reserved source bindings and Resource publication with active native word provenance', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  advance(f, 66.5)
  const saved = f.image(),
    before = f.manager.entities,
    tokens = f.world.pool.currentWordLanes().map((x: any) => x.actorIncarnation),
    p = outer(f, saved)
  assert.equal(p.prepare().participants.length, 5)
  assert.throws(() => f.world.backend.validate(), /restore is incomplete/)
  p.preflight()
  p.apply()
  p.publish()
  assert.equal(f.manager.entities === before, false)
  assert.equal(f.manager.entities === p.registry, true)
  assert.equal(f.epoch.value, 2)
  assert.deepEqual(f.world.snapshot(), saved.words)
  assert.deepEqual(f.casting.snapshot(), saved.casting)
  assert.deepEqual(f.runs.snapshot(), saved.runs)
  assert.equal(
    f.world.pool.currentWordLanes().every((x: any) => !tokens.includes(x.actorIncarnation)),
    true,
  )
  assert.equal(f.events().length, 0)
  commit(
    f.prepare((draft: any) => {
      f.world.backend.assertUseReady(f.npc, draft)
    }),
  )
  advance(f, 65.5)
  assert.equal(f.world.snapshot().animationMs, 132)
})
test('fresh exact source composition installs saved private words while real empty Casting keeps its own genuine services', async t => {
  const a = await fixture(t)
  play(a)
  a.events()
  advance(a, 198.75)
  const saved = json(a.image()),
    b = await fixture(t),
    p = outer(b, saved)
  p.prepare()
  p.preflight()
  p.apply()
  p.publish()
  assert.equal(b.player === a.player, false)
  assert.equal(b.npc === a.npc, false)
  assert.deepEqual(b.world.snapshot(), saved.words)
  assert.equal(
    b.world.currentPresentation({ epoch: 2, revision: 1, mapId: MAP }).lanes.every((x: any) => x.frame === 3),
    true,
  )
  assert.deepEqual(b.casting.snapshot(), saved.casting)
  assert.equal(b.world.backend.readUseEligibility(b.npc).ready, true)
})
test('late common fault rolls actual Casting then words and child bindings back before complete outer rewind and healthy retry', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  advance(f, 66.5)
  const saved = f.image()
  play(f, '0')
  const before = f.image(),
    registry = f.manager.entities,
    tokens = f.world.pool.currentWordLanes().map((x: any) => x.actorIncarnation),
    p = outer(f, saved)
  p.prepare(saved.words, true)
  p.preflight()
  assert.throws(() => p.apply(), /late actual source spell world fault/)
  p.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.epoch.value, 1)
  assert.deepEqual(f.world.snapshot(), before.words)
  assert.deepEqual(
    f.world.pool.currentWordLanes().map((x: any) => x.actorIncarnation),
    tokens,
  )
  assert.deepEqual(f.casting.snapshot(), before.casting)
  assert.equal(f.events().filter((r: any) => r.namespace === 'spell').length, 1)
  const retry = outer(f, saved)
  retry.prepare()
  retry.preflight()
  retry.apply()
  retry.publish()
  assert.deepEqual(f.world.snapshot(), saved.words)
  assert.equal(f.world.backend.readUseEligibility(f.npc).ready, true)
})
test('prepared source receipts release without old-generation actor reviews after outer apply fails before common participants start', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  const saved = f.image(),
    registry = f.manager.entities,
    p = outer(f, saved)
  p.prepare()
  p.preflight()
  p.applyOuter()
  p.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.epoch.value, 1)
  assert.deepEqual(f.world.snapshot(), saved.words)
  assert.deepEqual(f.casting.snapshot(), saved.casting)
  assert.equal(f.world.backend.readUseEligibility(f.npc).ready, true)
  const retry = outer(f, saved)
  retry.prepare()
  retry.discard()
  assert.deepEqual(f.world.snapshot(), saved.words)
})
test('malformed image and forged source generation release all new reservations without poisoning a later genuine preparation', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  const saved = f.image(),
    p = outer(f, saved),
    bad = json(saved.words)
  bad.actors[1].fore[0] = 0
  assert.throws(() => p.prepare(bad), /native word|source|reachable|overlay/i)
  p.discard()
  assert.deepEqual(f.world.snapshot(), saved.words)
  const q = outer(f, saved)
  assert.throws(() => f.casting.prepareRestore(saved.casting, q.runs, {}), /genuine source restore generation/)
  assert.throws(
    () => api.assertAuthorityOriginalItemSpellBackendRestore(f.world.backend, {}, 'before'),
    /genuine source restore generation/,
  )
  q.prepare()
  q.discard()
  assert.deepEqual(f.world.snapshot(), saved.words)
  assert.deepEqual(f.casting.snapshot(), saved.casting)
})
test('foreign genuine Casting owner cannot borrow another source capsule even with matching selected source documents', async t => {
  const a = await fixture(t),
    b = await fixture(t),
    saved = a.image(),
    p = outer(a, saved)
  assert.throws(
    () =>
      a.world.prepareRestore(saved.words, {
        resources: p.resources,
        references: p.references,
        registry: p.registry,
        registration: p.registration,
        restoredEpoch: 2,
        casting: b.casting,
        castingSnapshot: saved.casting,
        runs: p.runs,
      }),
    /another source Backend/,
  )
  p.discard()
  assert.deepEqual(a.world.snapshot(), saved.words)
  assert.equal(a.world.backend.readUseEligibility(a.npc).ready, true)
})
test('checkpoint parent refuses a foreign Native before saved image budget placement or motion suppliers', async t => {
  const f = await fixture(t),
    saved = f.image(),
    p = outer(f, saved)
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign Native supplier')
      },
      ownKeys() {
        touched++
        throw Error('foreign Native keys')
      },
    },
  )
  assert.throws(
    () =>
      f.world.prepareRestore(saved.words, {
        resources: p.resources,
        references: p.references,
        registry: p.registry,
        registration: p.registration,
        restoredEpoch: 2,
        casting: f.casting,
        castingSnapshot: saved.casting,
        runs: p.runs,
        nativeCombat: {
          native: {},
          image: supplier,
          budget: supplier,
          placement: supplier,
          motionContent: supplier,
          projectiles: supplier,
        },
      }),
    /actual paired Native/,
  )
  assert.equal(touched, 0)
  p.discard()
  assert.deepEqual(f.world.snapshot(), saved.words)
  assert.equal(f.world.backend.readUseEligibility(f.npc).ready, true)
  const retry = outer(f, saved)
  retry.prepare()
  retry.preflight()
  retry.apply()
  retry.publish()
  assert.deepEqual(f.world.snapshot(), saved.words)
})
test('native Casting capture refuses foreign World and Native before supplied owner access', async t => {
  const f = await fixture(t),
    saved = f.casting.snapshot()
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign native capture supplier')
      },
      ownKeys() {
        touched++
        throw Error('foreign native capture keys')
      },
    },
  )
  Object.defineProperty(f.casting, 'snapshotNative', {
    value() {
      throw Error('public native snapshot shadow')
    },
  })
  assert.throws(() => api.snapshotAuthorityOriginalNativeCasting(f.casting, supplier, supplier), /actual shared World/)
  // This standalone fixture has not enrolled a shared scheduler. Supplying
  // its Source World cannot manufacture that private Casting/World binding.
  assert.throws(() => api.snapshotAuthorityOriginalNativeCasting(f.casting, f.world, supplier), /actual shared World/)
  assert.equal(touched, 0)
  assert.deepEqual(f.casting.snapshot(), saved)
})
test('real progression callback cannot dispatch or dispose the source capsule Casting or Backend during a source restore phase review', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  const saved = f.image(),
    p = outer(f, saved)
  p.prepare()
  const original = f.progression.stateForDraft.bind(f.progression)
  let armed = true,
    refused = 0
  f.progression.stateForDraft = (draft: any) => {
    const value = original(draft)
    if (armed) {
      armed = false
      const actions: [() => void, RegExp][] = [
        [() => p.source.participants[4].discard(), /nonreentrant/],
        [() => f.world.dispose(), /finish actual Source\/common movement transactions before disposal/],
        [() => f.casting.dispose(), /nonreentrant/],
        [() => f.world.backend.dispose(), /nonreentrant/],
      ]
      for (const [action, reason] of actions) {
        assert.throws(action, reason)
        refused++
      }
    }
    return value
  }
  try {
    p.source.participants[4].preflightApply()
    assert.equal(armed, false)
    assert.equal(refused, 4)
  } finally {
    f.progression.stateForDraft = original
  }
  p.preflight()
  p.apply()
  p.publish()
  assert.deepEqual(f.world.snapshot(), saved.words)
})
test('capsule disposal retires only its own source services and leaves caller-owned canonical Resources and lights available', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  const before = f.lights.snapshot(),
    view = f.resources.publicView(),
    backend = f.world.backend,
    pool = f.world.pool
  f.casting.dispose()
  f.runs.dispose()
  f.world.dispose()
  f.world.dispose()
  assert.throws(() => f.world.snapshot(), /world disposed/)
  assert.throws(() => backend.validate(), /world disposed/)
  assert.throws(() => pool.currentWords(NPC), /world was retired/)
  assert.deepEqual(f.lights.snapshot(), before)
  assert.deepEqual(f.resources.publicView(), view)
})

/** Genuine registry+reference+light common prefix, with selected source actors
 * retained. Empty staged batch intentionally exercises a REAL changed Map;
 * native birth document/copy admission remains the separate Server fixture. */
function registrationOuter(f: any, late = false) {
  const before = f.manager.entities,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration),
    rows = api.readAuthorityRuntimeReferenceCandidate(references.allocations, f.references, f.manager, registry),
    bindings = rows
      .filter((r: any) => r.row.active && r.actor)
      .map((r: any) => ({
        actor: r.actor,
        seed: f.seeds.capture(r.actor, { allocations: references.allocations, registry, registration }),
        initialRenderWord: f.lights.renderState.read(r.actor),
        mapId: r.actor.map.id,
        location: [r.actor.base.location.x, r.actor.base.location.y],
        offset: [r.actor.base.offset.x, r.actor.base.offset.y],
      })),
    token = {}
  f.order.begin(token, references.allocations, registry)
  const links = f.order.prepare(token),
    lights = f.lights.preparePopulation({
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      bindings,
      operations: [],
    })
  let source: any = null,
    common: any = null,
    started = false
  return {
    before,
    registration,
    registry,
    references,
    prepare() {
      source = f.world.prepareRegistration({ references, registry, registration })
      const fault = {
        preflightApply() {},
        apply() {
          throw Error('late runtime registry fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      }
      common = api.prepareAuthorityWorldCommit([
        references,
        links,
        lights,
        ...source.participants,
        ...(late ? [fault] : []),
      ])
      return source
    },
    preflight() {
      registration.preflight()
      common.preflightApply()
    },
    apply() {
      registration.apply()
      started = true
      common.apply()
    },
    publish() {
      registration.publish()
      common.publish()
      common.discard()
      source.discard()
    },
    rollback() {
      common.preflightRollback()
      common.rollback()
      source.discard()
      assert.throws(() => f.world.snapshot(), /reserves world reads/)
      assert.throws(() => source.rollbackComplete(), /binding edge|descriptor|generation|registry|source/i)
      registration.rollback()
      assert.equal(f.manager.entities === before, true)
      source.rollbackComplete()
      source.discard()
      f.world.backend.validate()
    },
    discard() {
      if (common) common.discard()
      else {
        references.discard()
        links.discard()
        lights.discard()
      }
      source?.discard()
      if (!started) registration.rollback()
    },
  }
}
test('quiescent runtime registry transition retains committed continuation words queue clock revision incarnations and Resource epoch', async t => {
  const f = await fixture(t)
  play(f)
  advance(f, 66.5)
  const before = f.image(),
    lanes = f.world.pool.currentWordLanes(),
    resources = api.readAuthorityResourceRevision(f.resources),
    p = registrationOuter(f)
  assert.equal(p.registry === p.before, false)
  assert.equal(p.prepare().participants.length, 3)
  assert.throws(() => f.world.snapshot(), /reserves world reads/)
  p.preflight()
  p.apply()
  p.publish()
  assert.equal(f.manager.entities === p.registry, true)
  assert.equal(f.epoch.value, 1)
  assert.equal(api.readAuthorityResourceRevision(f.resources), resources)
  assert.deepEqual(f.image(), before)
  assert.deepEqual(f.world.pool.currentWordLanes(), lanes)
  assert.equal(
    f.events().filter((row: any) => row.namespace === 'spell').length,
    1,
    'queued delivery was neither drained nor replayed',
  )
  commit(
    f.prepare((draft: any) => {
      f.world.backend.assertUseReady(f.npc, draft)
    }),
  )
  advance(f, 65.5)
  assert.equal(f.world.snapshot().animationMs, 132)
  assert.equal(f.world.pool.currentWordLanes()[0].frame, 2)
})
test('runtime binding permits same-epoch canonical Resource revision changes between phase reviews without reseeding words', async t => {
  const f = await fixture(t),
    p = registrationOuter(f)
  p.prepare()
  p.preflight()
  const epoch = api.readAuthorityResourceRevision(f.resources).split('/')[0]
  commit(
    f.prepare((draft: any) => {
      f.resources.healHp(NPC, 3, draft)
    }),
  )
  p.apply()
  p.publish()
  assert.equal(api.readAuthorityResourceRevision(f.resources).split('/')[0], epoch)
  assert.equal(f.resources.publicView().actors.find((row: any) => row.id === NPC).hitPoints, 58)
  assert.equal(f.world.snapshot().animationMs, 0)
  assert.equal(f.world.snapshot().continuations.length, 0)
})
test('zero-allocation ItemTransactions uses genuine unchanged registration and publishes actual readiness plus word draft receipts', async t => {
  const f = await fixture(t)
  play(f)
  f.events()
  const before = f.manager.entities,
    transactions = new api.AuthorityItemTransactions(f.ownership, f.manager),
    registration = transactions.prepareRegistration([])
  assert.equal(
    registration.entityRegistry === before,
    true,
    'actual zero-allocation branch selects Manager unchanged registration',
  )
  const tx = f.prepare((draft: any) => {
    draft.enlist({
      preflightApply: () => registration.preflight(),
      apply: () => registration.apply(),
      rollback: () => registration.rollback(),
      publish: () => registration.publish(),
    })
    f.world.backend.assertUseReady(f.npc, draft)
    f.world.pool.stageAdvance(66, false, draft)
  })
  commit(tx)
  assert.equal(f.manager.entities === before, true)
  assert.equal(f.world.snapshot().animationMs, 66)
  assert.equal(f.world.backend.readUseEligibility(f.npc).ready, true)
})
test('runtime registry transition refuses outstanding real source readiness and word draft work without adopting either', async t => {
  for (const kind of ['readiness', 'words']) {
    const f = await fixture(t),
      tx = f.prepare((draft: any) => {
        if (kind === 'readiness') f.world.backend.assertUseReady(f.npc, draft)
        else f.world.pool.stageAdvance(1, false, draft)
      }),
      registration = f.manager.prepareStagedEntities([]),
      registry = registration.entityRegistry,
      references = f.references.prepareUniverse(registry, f.mint(registration), registration)
    assert.throws(
      () => f.world.prepareRegistration({ references, registry, registration }),
      /quiescent|outstanding|another source transaction/,
    )
    references.discard()
    registration.rollback()
    commit(tx)
    assert.equal(f.world.backend.readUseEligibility(f.npc).ready, true)
    const retry = registrationOuter(f)
    retry.prepare()
    retry.preflight()
    retry.apply()
    retry.publish()
  }
})
test('late runtime registry fault retains quarantine until actual references and Manager registry rewind then permits healthy retry', async t => {
  const f = await fixture(t)
  play(f)
  advance(f, 66.5)
  const before = f.image(),
    lanes = f.world.pool.currentWordLanes(),
    p = registrationOuter(f, true)
  p.prepare()
  p.preflight()
  assert.throws(() => p.apply(), /late runtime registry fault/)
  p.rollback()
  assert.deepEqual(f.image(), before)
  assert.deepEqual(f.world.pool.currentWordLanes(), lanes)
  assert.equal(f.epoch.value, 1)
  const retry = registrationOuter(f)
  retry.prepare()
  retry.preflight()
  retry.apply()
  retry.publish()
  assert.deepEqual(f.image(), before)
})
test('runtime registry generation rejects forged foreign unchanged and stale inputs and retains strict checkpoint Resource epoch policy', async t => {
  const f = await fixture(t),
    g = await fixture(t),
    p = registrationOuter(f),
    foreign = registrationOuter(g),
    before = f.world.snapshot()
  assert.throws(
    () =>
      f.world.prepareRegistration({
        references: p.references,
        registry: p.registry,
        registration: { ...p.registration },
      }),
    /staged registration|genuine|registration/i,
  )
  assert.throws(
    () =>
      f.world.prepareRegistration({
        references: foreign.references,
        registry: foreign.registry,
        registration: foreign.registration,
      }),
    /staged registration|genuine|registration/i,
  )
  const alternate = new api.References({
    manager: g.manager,
    maps: g.maps,
    universe: g.mint(),
    initialRows: g.initialRows,
    sourceHistory: g.history,
    namespace: '8'.repeat(32),
    contentIdentity: 'a'.repeat(64),
    currentMap: () => ({ mapId: MAP, nativeMapId: 1 }),
  })
  t.after(() => alternate.dispose())
  const saved = alternate.snapshot(),
    current = f.references.snapshot()
  assert.equal(
    saved.rows.find((row: any) => row.originKind === 'controlled').rawObjectId !==
      current.rows.find((row: any) => row.originKind === 'controlled').rawObjectId,
    true,
    'genuine namespace8 changes selected PC reference identity',
  )
  const replaced = f.references.prepareRestore(saved, p.registry, f.mint(p.registration), p.registration)
  assert.throws(
    () => f.world.prepareRegistration({ references: replaced, registry: p.registry, registration: p.registration }),
    /selected reference continuity/,
  )
  replaced.discard()
  const unchanged = f.manager.prepareUnchangedEntityRegistration()
  assert.throws(
    () =>
      f.world.prepareRegistration({ references: p.references, registry: f.manager.entities, registration: unchanged }),
    /changed registry/,
  )
  unchanged.rollback()
  const generation = api.prepareAuthorityOriginalSourceRegistration({
    manager: f.manager,
    map: f.map,
    player: f.player,
    target: f.npc,
    resources: f.resources,
    references: f.references,
    allocations: p.references.allocations,
    registry: p.registry,
    registration: p.registration,
    scripts: f.scripts,
  })
  assert.throws(
    () => api.assertAuthorityOriginalItemSpellBackendRestore(f.world.backend, generation, 'before'),
    /Casting requires a Resource restore generation/,
  )
  assert.throws(() => f.world.pool.prepareCurrentWordRestore(before, generation, 2), /Resource restore generation/)
  generation.discard()
  p.references.discard()
  assert.throws(() => p.prepare(), /expired|candidate|reference|terminal/i)
  p.discard()
  foreign.discard()
  assert.deepEqual(f.world.snapshot(), before)
})
test('runtime registration phase provider cannot dispatch or dispose the same prepared source receipt', async t => {
  const f = await fixture(t),
    p = registrationOuter(f),
    source = p.prepare(),
    original = f.progression.stateForDraft.bind(f.progression)
  let armed = true,
    refused = 0
  f.progression.stateForDraft = (draft: any) => {
    const value = original(draft)
    if (armed) {
      armed = false
      const actions: [() => void, RegExp][] = [
        [() => source.participants[0].discard(), /nonreentrant/],
        [() => source.participants[1].discard(), /nonreentrant/],
        [() => source.participants[2].discard(), /nonreentrant/],
        [() => f.world.dispose(), /finish actual Source\/common movement transactions before disposal/],
      ]
      for (const [action, reason] of actions) {
        assert.throws(action, reason)
        refused++
      }
    }
    return value
  }
  try {
    source.participants[0].preflightApply()
    assert.equal(armed, false)
    assert.equal(refused, 4)
  } finally {
    f.progression.stateForDraft = original
  }
  p.preflight()
  p.apply()
  p.publish()
  assert.equal(f.world.backend.readUseEligibility(f.npc).ready, true)
})

test('retained terminal Pool registry receipt releases disposed source Resources maps and Manager', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('run bounded receipt-retention case with --expose-gc')
    return
  }
  const capture = async (retainReceipt: boolean) => {
    const cleanup: (() => unknown)[] = [],
      f = await fixture({
        after(close: () => unknown) {
          cleanup.push(close)
        },
      } as import('node:test').TestContext)
    play(f)
    f.events()
    const registration = f.manager.prepareStagedEntities([]),
      registry = registration.entityRegistry,
      references = f.references.prepareUniverse(registry, f.mint(registration), registration),
      generation = api.prepareAuthorityOriginalSourceRegistration({
        manager: f.manager,
        map: f.map,
        player: f.player,
        target: f.npc,
        resources: f.resources,
        references: f.references,
        allocations: references.allocations,
        registry,
        registration,
        scripts: f.scripts,
      }),
      receipt = f.world.pool.prepareCurrentWordRegistration(generation),
      weak = [
        ['Resources', f.resources],
        ['maps', f.maps],
        ['Manager', f.manager],
      ].map(([label, value]) => ({ label, reference: new WeakRef<object>(value) }))
    receipt.discard()
    generation.discard()
    references.discard()
    registration.rollback()
    for (const close of cleanup.reverse()) await close()
    cleanup.length = 0
    return { receipt: retainReceipt ? receipt : null, weak }
  }
  const control = await capture(false),
    retained = await capture(true)
  for (let turn = 0; turn < 4; turn++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    Reflect.apply(collect, globalThis, [])
  }
  const state = (value: any) => value.weak.map((row: any) => [row.label, row.reference.deref() === undefined])
  assert.deepEqual(
    { control: state(control), retained: state(retained) },
    {
      control: [
        ['Resources', true],
        ['maps', true],
        ['Manager', true],
      ],
      retained: [
        ['Resources', true],
        ['maps', true],
        ['Manager', true],
      ],
    },
    'compare disposed fixture baseline with retained terminal receipt using bounded labels only',
  )
  retained.receipt!.discard()
})
export type {}

test('actual Source Worlds own isolated private native pickup words and reject numeric lookalike authority', async t => {
  const a = await fixture(t),
    b = await fixture(t),
    other = api.createOriginalPickupCounter()
  assert.equal(api.readAuthorityOriginalPickupCounter(a.world), 1)
  assert.equal(api.readAuthorityOriginalPickupCounter(b.world), 1)
  assert.equal(api.decrementOriginalPickupCounter(other.controller), 0)
  assert.equal(api.readOriginalPickupCounter(other.counter), 0)
  assert.equal(
    api.readAuthorityOriginalPickupCounter(a.world),
    1,
    'an unrelated genuine numeric controller is not the actual World controller',
  )
  assert.equal(Object.keys(a.world).includes('pickupCounter'), false)
  assert.throws(() => api.readAuthorityOriginalPickupCounter({}), TypeError)
  assert.throws(() => api.decrementOriginalPickupCounter(a.world), { code: 'INVALID_ORIGINAL_PICKUP_COUNTER' })
  assert.throws(() => api.decrementOriginalPickupCounter({ ...a.world }), { code: 'INVALID_ORIGINAL_PICKUP_COUNTER' })
  api.retireAuthorityOriginalPickupCounter(a.world)
  assert.throws(() => api.readAuthorityOriginalPickupCounter(a.world), { code: 'INVALID_ORIGINAL_PICKUP_COUNTER' })
  assert.equal(
    api.readAuthorityOriginalPickupCounter(b.world),
    1,
    'retiring one real World leaves the other independent',
  )
  api.retireAuthorityOriginalPickupCounter(a.world)
  api.disposeOriginalPickupCounter(other.counter)
})
test('retained successful and failed Source restores preserve the same transient pickup counter lifetime', async t => {
  const f = await fixture(t),
    saved = f.image()
  assert.equal(api.readAuthorityOriginalPickupCounter(f.world), 1)
  const ok = outer(f, saved)
  ok.prepare()
  ok.preflight()
  ok.apply()
  ok.publish()
  assert.equal(api.readAuthorityOriginalPickupCounter(f.world), 1)
  const bad = outer(f, saved)
  bad.prepare(saved.words, true)
  bad.preflight()
  assert.throws(() => bad.apply(), /late actual source spell world fault/)
  bad.rollback()
  assert.equal(api.readAuthorityOriginalPickupCounter(f.world), 1)
  assert.equal(
    JSON.stringify(f.world.snapshot()).includes('pickupCounter'),
    false,
    'the transient counter is not checkpoint payload',
  )
  // Same retirement entry used by Server.stop. Retained restore must not
  // resurrect a retired service, whether or not the remaining World is alive.
  api.retireAuthorityOriginalPickupCounter(f.world)
  assert.throws(() => api.readAuthorityOriginalPickupCounter(f.world), { code: 'INVALID_ORIGINAL_PICKUP_COUNTER' })
  const retained = outer(f, saved)
  retained.prepare()
  retained.preflight()
  retained.apply()
  retained.publish()
  assert.throws(() => api.readAuthorityOriginalPickupCounter(f.world), { code: 'INVALID_ORIGINAL_PICKUP_COUNTER' })
})
