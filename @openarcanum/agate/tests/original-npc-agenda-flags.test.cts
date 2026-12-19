// SPDX-License-Identifier: GPL-3.0-or-later
// Real AssetLoader filesystem reads plus genuine native-byte Source bindings.
// Independently encoded palette1 ART and native source MOB/PRO; no retail payload or Server/goal acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcCohortPlannerWorld } =
  require('./fixtures/original-npc-cohort-planner-world.cts') as import('./fixtures/original-npc-cohort-planner-world.cts').OriginalNpcCohortPlannerWorldFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalNpcEquipmentContent'",
        "export {enrollOriginalSocialNpcEquipment,readOriginalSocialNpcEquipmentFlags,readOriginalSocialNpcEquipmentDraftFlags,stageOriginalSocialNpcEquipmentFlags,bindOriginalSocialNpcEquipmentRestore,readOriginalSocialNpcEquipmentRestore} from './server/authority/OriginalConversationState'",
        "export {enrollOriginalSocialNpcAgenda,readOriginalSocialNpcAgendaFlags,readOriginalSocialNpcAgendaDraftFlags,stageOriginalSocialNpcAgendaFlags,bindOriginalSocialNpcAgendaRestore,readOriginalSocialNpcAgendaRestore} from './server/authority/OriginalConversationState'",
        "export {enrollAuthorityOriginalNpcMotionAgendaInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {enrollAuthorityOriginalNpcMotionEquipmentInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs,assertAuthorityOriginalNpcPlannerCanDispose} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs,captureOriginalNpcMotionInputSourceBaseline} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceRestore,prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        "export {default as SourceWorld} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {readOwnershipTerrainFlags} from './server/authority/InventoryOwnership'",
        "export {default as Flags} from './shared/Flags'",
        "export {default as Sector} from './shared/map/Sector'",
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
        "export {default as ScriptEngine} from './shared/scripting/ScriptEngine'",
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
async function fixture(t: import('node:test').TestContext) {
  const f = await createOriginalNpcCohortPlannerWorld(t, api, {
      deferBackend: true,
      sourcePool: false,
      sourceBlitScale: 100,
      npcInventory: true,
      plannerFire: true,
      plannerSparse: 'partial',
    }),
    metadata = api.captureOriginalNpcEquipmentContent({
      sources: f.sources,
      manager: f.manager,
      map: f.map,
      actor: f.lukan,
    }),
    inputs = new api.NpcInputs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      catalog: f.source.value,
      groundSources: f.sources,
      actorIds: [f.lukan.sourcePath, f.henchman.sourcePath],
    }),
    expected = { root: {}, actor: f.lukan, metadata }
  t.after(() => {
    inputs.dispose()
    metadata.dispose()
  })
  return { ...f, inputs, metadata, expected }
}
const word = (f: any) => f.social.readFlags(f.lukan.sourcePath).npcFlags
function image(f: any) {
  return {
    social: f.social.snapshot(),
    inputs: api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan),
    resource: api.readAuthorityResourceRevision(f.resources),
    ownership: f.ownership.checkpointStates(),
  }
}

test('unenrolled actual Source NPCs cannot obtain agenda200 through saved flags or generated AI writers', async t => {
  const f = await fixture(t),
    before = image(f),
    saved = structuredClone(f.social.snapshot()),
    row = saved.flags.find((value: any) => value.id === f.lukan.sourcePath)
  assert.equal(word(f), 66)
  row.npcFlags = 66 | 0x200
  assert.throws(() => f.social.prepareRestore(saved), /checkpoint flag profile/)
  const transaction = f.prepare((draft: any) => {
    assert.throws(
      () => f.social.stageNativeAiFlags(f.lukan.sourcePath, 66, 66 | 0x200, draft),
      /unreviewed native NPC flag delta/,
    )
    assert.deepEqual(f.social.readFlags(f.lukan.sourcePath, draft), { npcFlags: 66, critterFlags2: 0 })
  })
  transaction.rollback()
  assert.deepEqual(image(f), before)
})

test('Source agenda Social and Input bridges reject fake owners and tuple accessors before draft callbacks', async t => {
  const f = await fixture(t),
    before = image(f),
    owner = {}
  let guards = 0,
    enlists = 0,
    getters = 0,
    traps = 0
  assert.throws(
    () => api.enrollOriginalSocialNpcAgenda(f.social, owner, f.expected),
    /agenda|private|Receiver|instance/i,
  )
  assert.throws(
    () => api.enrollAuthorityOriginalNpcMotionAgendaInputs(f.inputs, owner, f.expected),
    /agenda|private|Receiver|instance/i,
  )
  const fakeDraft = {
    guard(action: () => unknown) {
      guards++
      return action()
    },
    enlist() {
      enlists++
    },
  }
  assert.throws(
    () => api.readOriginalSocialNpcAgendaFlags(f.social, owner, f.expected),
    /foreign or expired Source agenda Social role/,
  )
  assert.throws(
    () => api.readOriginalSocialNpcAgendaDraftFlags(f.social, owner, f.expected, fakeDraft),
    /foreign or expired Source agenda Social role/,
  )
  assert.throws(
    () => api.stageOriginalSocialNpcAgendaFlags(f.social, owner, f.expected, 66, 66 | 0x200, fakeDraft),
    /foreign or expired Source agenda Social role/,
  )
  const accessor = { ...f.expected }
  Object.defineProperty(accessor, 'actor', {
    get() {
      getters++
      return f.lukan
    },
    enumerable: true,
  })
  assert.throws(() => api.enrollOriginalSocialNpcAgenda(f.social, owner, accessor), /tuple must be DATA/)
  assert.throws(() => api.enrollAuthorityOriginalNpcMotionAgendaInputs(f.inputs, owner, accessor), /tuple must be DATA/)
  const unknown = new Proxy(f.expected, {
    ownKeys() {
      traps++
      return Reflect.ownKeys(f.expected)
    },
    getOwnPropertyDescriptor(target, key) {
      traps++
      return Reflect.getOwnPropertyDescriptor(target, key)
    },
  })
  assert.throws(() => api.enrollOriginalSocialNpcAgenda(f.social, owner, unknown), /exact Source agenda Social tuple/)
  assert.throws(
    () => api.enrollAuthorityOriginalNpcMotionAgendaInputs(f.inputs, owner, unknown),
    /exact agenda Input tuple/,
  )
  assert.equal(guards, 0)
  assert.equal(enlists, 0)
  assert.equal(getters, 0)
  assert.equal(traps, 0)
  assert.deepEqual(image(f), before)
})

test('Source agenda restore rejects copied proofs and accessor contexts without borrowing equipment permission', async t => {
  const f = await fixture(t),
    before = image(f),
    prepared = f.social.prepareRestore(f.social.snapshot())
  let getters = 0
  assert.equal(prepared.equipmentFlags, undefined, 'un-enrolled restore cannot mint a Source flag proof')
  const proof = { profile: 'original-social-npc-equipment-flags-restore-v1', version: 1 },
    context = { owner: {}, root: {}, token: {}, generation: {}, transaction: {} }
  assert.throws(() => api.bindOriginalSocialNpcAgendaRestore(f.social, proof, context), /foreign rebound or expired/)
  assert.throws(
    () => api.readOriginalSocialNpcAgendaRestore(f.social, proof, context, 'before'),
    /foreign or expired bound Social agenda/,
  )
  Object.defineProperty(context, 'transaction', {
    get() {
      getters++
      throw Error('untrusted agenda context')
    },
    enumerable: true,
    configurable: true,
  })
  assert.throws(() => api.bindOriginalSocialNpcAgendaRestore(f.social, proof, context), /context must be DATA/)
  const inputContext = { owner: {}, root: {}, token: {}, proof, transaction: {} }
  Object.defineProperty(inputContext, 'transaction', {
    get() {
      getters++
      throw Error('untrusted agenda Input context')
    },
    enumerable: true,
    configurable: true,
  })
  assert.throws(
    () => f.inputs.prepareRestoreBinding({}, f.npc, undefined, undefined, inputContext),
    /agenda Input restore context must be DATA/,
  )
  assert.equal(getters, 0)
  for (const participant of prepared.participants) participant.rollback()
  assert.deepEqual(image(f), before)
})
