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

test('unenrolled actual Source NPC flags remain66 and saved2 cannot acquire maintenance permission', async t => {
  const f = await fixture(t),
    before = image(f),
    saved = structuredClone(f.social.snapshot()),
    row = saved.flags.find((value: any) => value.id === f.lukan.sourcePath)
  assert.equal(word(f), 66)
  assert.equal(row.npcFlags, 66)
  row.npcFlags = 2
  assert.throws(() => f.social.prepareRestore(saved), /checkpoint flag profile/)
  assert.equal(f.social.checkpointCheckWield(new Set()).get(f.lukan.sourcePath), true)
  assert.deepEqual(image(f), before)
})

test('Source equipment Social and Input roles refuse fake owners before granting flag or draft work', async t => {
  const f = await fixture(t),
    before = image(f),
    owner = {}
  let guards = 0,
    enlists = 0
  assert.throws(
    () => api.enrollOriginalSocialNpcEquipment(f.social, owner, f.expected),
    /equipment|private|Receiver|instance/i,
  )
  assert.throws(
    () => api.enrollAuthorityOriginalNpcMotionEquipmentInputs(f.inputs, owner, f.expected),
    /equipment|private|Receiver|instance/i,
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
    () => api.readOriginalSocialNpcEquipmentDraftFlags(f.social, owner, f.expected, fakeDraft),
    /foreign or expired Source equipment Social role/,
  )
  assert.throws(
    () => api.stageOriginalSocialNpcEquipmentFlags(f.social, owner, f.expected, 66, 2, fakeDraft),
    /foreign or expired Source equipment Social role/,
  )
  assert.equal(guards, 0)
  assert.equal(enlists, 0)
  assert.deepEqual(image(f), before)
  const tx = f.prepare((draft: any) =>
    assert.throws(
      () => api.stageOriginalSocialNpcEquipmentFlags(f.social, owner, f.expected, 66, 2, draft),
      /foreign or expired Source equipment Social role/,
    ),
  )
  tx.rollback()
  assert.deepEqual(image(f), before)
})

test('Source equipment restores reject copied participant and accessor contexts without flag changes', async t => {
  const f = await fixture(t),
    before = image(f),
    prepared = f.social.prepareRestore(f.social.snapshot())
  let getters = 0
  assert.equal(prepared.equipmentFlags, undefined, 'un-enrolled restore does not mint a Source equipment flag proof')
  const context = { owner: {}, root: {}, token: {}, generation: {}, transaction: {} },
    copy = { profile: 'original-social-npc-equipment-flags-restore-v1', version: 1 }
  assert.throws(() => api.bindOriginalSocialNpcEquipmentRestore(f.social, copy, context), /foreign rebound or expired/)
  assert.throws(
    () => api.bindOriginalSocialNpcEquipmentRestore(f.social, prepared.participants[2], context),
    /foreign rebound or expired/,
  )
  Object.defineProperty(context, 'transaction', {
    get() {
      getters++
      throw Error('untrusted context getter')
    },
    enumerable: true,
    configurable: true,
  })
  assert.throws(() => api.bindOriginalSocialNpcEquipmentRestore(f.social, copy, context), /context must be DATA/)
  assert.equal(getters, 0)
  const inputContext = { owner: {}, root: {}, token: {}, proof: copy, transaction: {} }
  Object.defineProperty(inputContext, 'transaction', {
    get() {
      getters++
      throw Error('untrusted Input context getter')
    },
    enumerable: true,
    configurable: true,
  })
  assert.throws(
    () => f.inputs.prepareRestoreBinding({}, f.npc, undefined, inputContext),
    /Input restore context must be DATA/,
  )
  assert.equal(getters, 0)
  for (const participant of prepared.participants) participant.rollback()
  assert.deepEqual(image(f), before)
})

test('legacy genuine Social restore apply and undo keep unenrolled Input66 semantics exact', async t => {
  const f = await fixture(t),
    before = image(f),
    prepared = f.social.prepareRestore(f.social.snapshot()),
    steps = prepared.participants as any[]
  for (const step of steps) step.apply()
  assert.equal(word(f), 66)
  assert.deepEqual(image(f), before)
  for (let index = steps.length - 1; index >= 0; index--) {
    steps[index].preflightRollback?.()
    steps[index].rollback()
  }
  assert.equal(word(f), 66)
  assert.deepEqual(image(f), before)
})
