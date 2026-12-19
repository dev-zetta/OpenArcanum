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
        "export {readOriginalSocialCurrentInterlocutor} from './server/authority/OriginalConversationState'",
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

function finish(transaction: any) {
  transaction.commit()
  transaction.flushEffects()
  assert.deepEqual(transaction.publicationErrors, [])
}
test('native interlocutor reads real same-draft slot0 begin and close rather than persistent meeting memory', async t => {
  const f = await fixture(t),
    id = f.sogg.sourcePath,
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng
  finish(
    f.prepare((draft: any) => {
      assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), null)
      assert.equal(
        api.readOriginalSocialCurrentInterlocutor(f.social, f.player.id, draft),
        null,
        'native non-NPC input returns NULL',
      )
      const social = f.social.draft(f.player, draft)
      social.begin(id)
      assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), f.player.id)
      social.close(id)
      assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), null)
    }),
  )
  const row = f.social.snapshot().reaction.npcs.find((value: any) => value.id === id)
  assert.equal(row.slots[0].pcId, null)
  assert.equal(
    row.slots.slice(1).some((value: any) => value.pcId === f.player.id),
    true,
    'persistent met memory is distinct from current slot0',
  )
  assert.deepEqual(f.social.snapshot().flags, before.flags)
  assert.equal(f.engine.snapshot().rng, rng)
})

test('native interlocutor follows actual applied rollback and clean retry without changing flag authority', async t => {
  const f = await fixture(t),
    id = f.sogg.sourcePath,
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng
  const action = (draft: any) => {
    f.social.draft(f.player, draft).begin(id)
    assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), f.player.id)
  }
  const failed = f.prepare((draft: any) => {
    action(draft)
    draft.enlist({
      apply() {
        throw Error('owned late reaction participant fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /owned late reaction participant fault|commit/)
  assert.deepEqual(f.social.snapshot(), before)
  finish(f.prepare(action))
  assert.equal(f.social.reaction.current(id), f.player.id)
  finish(
    f.prepare((draft: any) => {
      assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), f.player.id)
      f.social.draft(f.player, draft).close(id)
      assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), null)
    }),
  )
  assert.equal(f.social.reaction.current(id), null)
  assert.deepEqual(f.social.snapshot().flags, before.flags)
  assert.equal(f.engine.snapshot().rng, rng)
})

test('native interlocutor refuses fake foreign and closed drafts before caller guard callbacks', async t => {
  const f = await fixture(t),
    id = f.sogg.sourcePath,
    before = f.social.snapshot()
  let guards = 0,
    enlists = 0,
    actual: any
  const fake = {
    guard(action: () => unknown) {
      guards++
      return action()
    },
    enlist() {
      enlists++
    },
  }
  assert.throws(() => api.readOriginalSocialCurrentInterlocutor(f.social, id, fake), /this engine.s active draft/)
  assert.equal(guards, 0)
  assert.equal(enlists, 0)
  const foreign = new api.ScriptEngine({
    host: {
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
    },
    resolver: {
      contentIdentity: 'e'.repeat(64),
      resolve() {
        return undefined
      },
    },
  })
  t.after(() => foreign.dispose())
  const foreignTx = foreign.prepareDraft((draft: any) =>
    assert.throws(() => api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), /this engine.s active draft/),
  )
  foreignTx.rollback()
  const tx = f.prepare((draft: any) => {
    actual = draft
    assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), null)
  })
  tx.rollback()
  assert.throws(() => api.readOriginalSocialCurrentInterlocutor(f.social, id, actual), /this engine.s active draft/)
  assert.deepEqual(f.social.snapshot(), before)
})
