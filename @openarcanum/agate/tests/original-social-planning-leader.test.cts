// SPDX-License-Identifier: GPL-3.0-or-later
// Real byte-backed Source Social and genuine Party facades; scalar image only.
// No live Server/Portal/RunTo grant or fabricated positive capabilities.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcMotionWorld } =
  require('./fixtures/original-npc-motion-world.cts') as import('./fixtures/original-npc-motion-world.cts').OriginalNpcMotionWorldFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalConversationState'",
        "export {default as Party,capturePartyPlanningLeader,readPartyPlanningLeader,disposePartyPlanningLeader,capturePartyPlanningCombatLinks,readPartyPlanningCombatLinks} from './server/authority/PartyMembership'",
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded,assertAuthorityOriginalNpcRouteCastingGoalPolicy} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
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
      sourcefile: 'source-npc-motion-tests.ts',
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

function bindings(f: any) {
  return { map: f.map, player: f.player, catalog: f.source.value, engine: f.engine }
}
async function fixture(t: import('node:test').TestContext) {
  return createOriginalNpcMotionWorld(t, api, { deferBackend: true, sourcePool: false })
}
function read(f: any, cap: any, draft: any, rewound = false) {
  return api.readOriginalSocialPlanningLeader(f.social, cap, draft, rewound)
}
function release(f: any, cap: any) {
  api.disposeOriginalSocialPlanningLeader(f.social, cap)
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
}

test('genuine Source capture is non-enrolling; reached ordinary leader read requires equal recapture and survives revocation/apply', async t => {
  const f = await fixture(t),
    before = f.social.snapshot(),
    npcSet = f.lukan.npc.flags._set
  let cap: any, draft: any, applyRead: any
  const tx = f.prepare((d: any) => {
    draft = d
    const first = api.captureOriginalSocialPlanningLeader(f.social, bindings(f), d, f.lukan.sourcePath)
    assert.deepEqual(read(f, first, d), { candidatePcLeaderId: null, committedPcLeaderId: null, phase: 'unsealed' })
    assert.equal(f.social.pendingSocial.has(d), false, 'raw capture must not create the normal Social draft')
    assert.equal(f.social.pendingFlags.has(d), false, 'raw capture must not stage flag replacement')
    assert.equal(
      api.Social.prototype.pcLeaderId.call(f.social, f.lukan.sourcePath, d),
      null,
      'actual reached normal reader',
    )
    assert.throws(() => read(f, first, d), /pending candidate changed/)
    release(f, first)
    release(f, first)
    cap = api.captureOriginalSocialPlanningLeader(f.social, bindings(f), d, f.lukan.sourcePath)
    assert.deepEqual(read(f, cap, d), { candidatePcLeaderId: null, committedPcLeaderId: null, phase: 'unsealed' })
    d.enlist({
      apply() {
        applyRead = read(f, cap, d)
      },
      rollback() {},
    })
  })
  assert.deepEqual(
    read(f, cap, draft),
    { candidatePcLeaderId: null, committedPcLeaderId: null, phase: 'prepared' },
    'passive after normal revocation',
  )
  commit(tx)
  assert.deepEqual(applyRead, { candidatePcLeaderId: null, committedPcLeaderId: null, phase: 'applied' })
  assert.deepEqual(f.social.snapshot().party, before.party)
  assert.equal(
    f.lukan.npc.flags._set === npcSet,
    true,
    'read-only Social publication preserves the original equal flag allocation',
  )
  release(f, cap)
  release(f, cap)
  assert.throws(() => read(f, cap, draft), /foreign\/disposed/)
})

test('genuine late common failure restores the actual Party before image at generation +2 and supports a clean retry', async t => {
  const f = await fixture(t),
    before = f.social.snapshot().party
  let cap: any, draft: any
  f.fault(true)
  const failed = f.prepare((d: any) => {
    draft = d
    assert.equal(api.Social.prototype.pcLeaderId.call(f.social, f.lukan.sourcePath, d), null)
    cap = api.captureOriginalSocialPlanningLeader(f.social, bindings(f), d, f.lukan.sourcePath)
  })
  assert.throws(() => failed.commit(), /late genuine source backend fault/)
  failed.rollback()
  assert.deepEqual(read(f, cap, draft, true), { candidatePcLeaderId: null, committedPcLeaderId: null, phase: 'undone' })
  assert.deepEqual(f.social.snapshot().party, before)
  release(f, cap)
  f.fault(false)
  let retried: any
  const retry = f.prepare((d: any) => {
    assert.equal(api.Social.prototype.pcLeaderId.call(f.social, f.lukan.sourcePath, d), null)
    retried = api.captureOriginalSocialPlanningLeader(f.social, bindings(f), d, f.lukan.sourcePath)
  })
  commit(retry)
  release(f, retried)
  assert.deepEqual(f.social.snapshot().party, before)
})

test('actual Party pending native maps expose candidate ancestry separately and preserve real prepare/apply/undo phases', () => {
  const party = new api.Party([
      { id: 'pc', type: 'Pc' },
      { id: 'npc', type: 'Npc' },
    ]),
    pending = party.draft(),
    first = api.capturePartyPlanningLeader(party, 'npc', pending)
  assert.deepEqual(api.readPartyPlanningLeader(party, first), {
    candidatePcLeaderId: null,
    committedPcLeaderId: null,
    phase: 'unsealed',
  })
  assert.equal(pending.operate({ kind: 'join', npcId: 'npc', leaderId: 'pc', mode: 'force' }), null)
  assert.throws(() => api.readPartyPlanningLeader(party, first), /changed|superseded/)
  api.disposePartyPlanningLeader(party, first)
  const cap = api.capturePartyPlanningLeader(party, 'npc', pending)
  assert.deepEqual(api.readPartyPlanningLeader(party, cap), {
    candidatePcLeaderId: 'pc',
    committedPcLeaderId: null,
    phase: 'unsealed',
  })
  const prepared = pending.prepare()
  assert.deepEqual(api.readPartyPlanningLeader(party, cap), {
    candidatePcLeaderId: 'pc',
    committedPcLeaderId: null,
    phase: 'prepared',
  })
  prepared.apply()
  assert.deepEqual(api.readPartyPlanningLeader(party, cap), {
    candidatePcLeaderId: 'pc',
    committedPcLeaderId: 'pc',
    phase: 'applied',
  })
  prepared.rollback()
  assert.deepEqual(api.readPartyPlanningLeader(party, cap), {
    candidatePcLeaderId: 'pc',
    committedPcLeaderId: null,
    phase: 'undone',
  })
  api.disposePartyPlanningLeader(party, cap)
  api.disposePartyPlanningLeader(party, cap)
  assert.throws(() => api.readPartyPlanningLeader(party, cap), /foreign\/disposed/)
  const current = party.draft()
  assert.throws(() => api.capturePartyPlanningLeader(party, 'npc', { ...current }), /foreign\/expired/)
  assert.throws(() => api.capturePartyPlanningLeader(Object.create(api.Party.prototype), 'npc', current))
})

test('raw Social proof refuses real foreign/expired drafts, replaced owner DATA and copied brands without invoking accessors', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  let expired: any
  const done = f.prepare((d: any) => {
    expired = d
  })
  done.rollback()
  assert.throws(
    () => api.captureOriginalSocialPlanningLeader(f.social, bindings(f), expired, f.lukan.sourcePath),
    /genuine active draft/,
  )
  const foreign = other.prepare((d: any) =>
    assert.throws(
      () => api.captureOriginalSocialPlanningLeader(f.social, bindings(f), d, f.lukan.sourcePath),
      /genuine active draft/,
    ),
  )
  foreign.rollback()
  let cap: any, draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    cap = api.captureOriginalSocialPlanningLeader(f.social, bindings(f), d, f.lukan.sourcePath)
  })
  let reads = 0
  assert.throws(
    () =>
      api.readOriginalSocialPlanningLeader(
        f.social,
        {
          get profile() {
            reads++
            return 'original-social-planning-leader-v1'
          },
        },
        draft,
      ),
    /foreign\/disposed/,
  )
  assert.equal(reads, 0)
  assert.throws(() => api.readOriginalSocialPlanningLeader(Object.create(api.Social.prototype), cap, draft))
  const owner = f.social.party,
    descriptor = Object.getOwnPropertyDescriptor(owner, 'actors')!
  try {
    Object.defineProperty(owner, 'actors', { ...descriptor, value: new Map(descriptor.value) })
    assert.throws(() => read(f, cap, draft), /planning|changed|DATA/)
  } finally {
    Object.defineProperty(owner, 'actors', descriptor)
  }
  assert.deepEqual(read(f, cap, draft), { candidatePcLeaderId: null, committedPcLeaderId: null, phase: 'unsealed' })
  const socialOptions = Object.getOwnPropertyDescriptor(f.social, 'options')!
  try {
    Object.defineProperty(f.social, 'options', { ...socialOptions, value: { ...socialOptions.value } })
    assert.throws(() => read(f, cap, draft), /changed|DATA/)
  } finally {
    Object.defineProperty(f.social, 'options', socialOptions)
  }
  assert.deepEqual(read(f, cap, draft), { candidatePcLeaderId: null, committedPcLeaderId: null, phase: 'unsealed' })
  tx.rollback()
  release(f, cap)
})

test('native combat links retain PC follower order and distinguish direct NPC leader from PC ancestor', () => {
  const party = new api.Party([
      { id: 'pc', type: 'Pc' },
      { id: 'a', type: 'Npc' },
      { id: 'b', type: 'Npc' },
      { id: 'c', type: 'Npc' },
    ]),
    pending = party.draft()
  for (const [npcId, leaderId] of [
    ['a', 'pc'],
    ['b', 'a'],
    ['c', 'pc'],
  ])
    assert.equal(pending.operate({ kind: 'join', npcId, leaderId, mode: 'force' }), null)
  const pc = api.capturePartyPlanningCombatLinks(party, 'pc', pending),
    npc = api.capturePartyPlanningCombatLinks(party, 'b', pending)
  assert.deepEqual(api.readPartyPlanningCombatLinks(party, pc), {
    leaderId: null,
    pcLeaderId: null,
    followerIds: ['a', 'c'],
  })
  assert.deepEqual(api.readPartyPlanningCombatLinks(party, npc), { leaderId: 'a', pcLeaderId: 'pc', followerIds: [] })
  for (const key of ['capturePlanningCombatLinks', 'readPlanningCombatLinks', 'readPlanningLeader'])
    Object.defineProperty(party, key, {
      value() {
        throw Error('public party link shadow dispatched')
      },
    })
  const prepared = pending.prepare()
  prepared.apply()
  assert.deepEqual(api.readPartyPlanningCombatLinks(party, pc).followerIds, ['a', 'c'])
  prepared.rollback()
  assert.deepEqual(api.readPartyPlanningCombatLinks(party, npc), { leaderId: 'a', pcLeaderId: 'pc', followerIds: [] })
  api.disposePartyPlanningLeader(party, pc)
  api.disposePartyPlanningLeader(party, npc)
  assert.throws(() => api.readPartyPlanningCombatLinks(party, pc), /disposed/)
  assert.throws(() => api.capturePartyPlanningLeader(party, 'pc', null), /registered NPC/)
})

test('genuine Source Social combat views admit the PC and return current NPC flags through defining routes', async t => {
  const f = await fixture(t)
  let pc: any, npc: any, draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    pc = api.captureOriginalSocialCombatLinks(f.social, bindings(f), d, f.player.id)
    npc = api.captureOriginalSocialCombatLinks(f.social, bindings(f), d, f.lukan.sourcePath)
    assert.deepEqual(api.readOriginalSocialCombatLinks(f.social, pc, d), {
      leaderId: null,
      pcLeaderId: null,
      followerIds: [],
    })
    assert.deepEqual(api.readOriginalSocialCombatLinks(f.social, npc, d), {
      leaderId: null,
      pcLeaderId: null,
      followerIds: [],
    })
    const expected = api.Social.prototype.readFlags.call(f.social, f.lukan.sourcePath, d)
    for (const key of ['captureCombatLinks', 'readCombatLinks', 'readCombatNpcFlags', 'readFlags', 'entity'])
      Object.defineProperty(f.social, key, {
        value() {
          throw Error('public Source combat shadow dispatched')
        },
      })
    assert.deepEqual(api.readOriginalSocialCombatNpcFlags(f.social, npc, d), expected)
  })
  tx.rollback()
  release(f, pc)
  release(f, npc)
  assert.throws(() => api.readOriginalSocialCombatLinks(f.social, pc, draft), /disposed|expired/)
})

test('Source combat flag views pin the current ledger and reject copied arrays without replacing restored ownership', async t => {
  const f = await fixture(t)
  let cap: any, draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    cap = api.captureOriginalSocialCombatLinks(f.social, bindings(f), d, f.lukan.sourcePath)
  })
  const descriptor = Object.getOwnPropertyDescriptor(f.social, 'flags')!
  try {
    Object.defineProperty(f.social, 'flags', { ...descriptor, value: [...descriptor.value] })
    assert.throws(() => api.readOriginalSocialCombatNpcFlags(f.social, cap, draft), /changed|DATA|field|raw/i)
  } finally {
    Object.defineProperty(f.social, 'flags', descriptor)
  }
  assert.equal(Number.isInteger(api.readOriginalSocialCombatNpcFlags(f.social, cap, draft).npcFlags), true)
  tx.rollback()
  release(f, cap)
})

test('Source combat link and flag entrypoints reject forged owners and caps before supplier access', async t => {
  const f = await fixture(t)
  let touches = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign combat supplier dispatched')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Social.prototype), foreign]) {
    assert.throws(() => api.captureOriginalSocialCombatLinks(owner, foreign, foreign, foreign))
    assert.throws(() => api.readOriginalSocialCombatLinks(owner, foreign, foreign))
    assert.throws(() => api.readOriginalSocialCombatNpcFlags(owner, foreign, foreign))
  }
  const tx = f.prepare((d: any) => {
    const ordinary = api.captureOriginalSocialPlanningLeader(f.social, bindings(f), d, f.lukan.sourcePath)
    try {
      assert.throws(() => api.readOriginalSocialCombatNpcFlags(f.social, ordinary, d), /owner changed/)
    } finally {
      release(f, ordinary)
    }
  })
  tx.rollback()
  assert.equal(touches, 0)
})
