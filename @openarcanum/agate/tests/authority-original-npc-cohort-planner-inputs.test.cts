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
async function fixture(t: import('node:test').TestContext, extra: Record<string, unknown> = {}) {
  const f = await createOriginalNpcCohortPlannerWorld(t, api, {
      deferBackend: true,
      sourcePool: false,
      sourceBlitScale: 100,
      npcInventory: true,
      plannerFire: true,
      ...extra,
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
    planners: any[] = []
  t.after(() => {
    for (const p of planners) p.dispose()
    inputs.dispose()
  })
  const options = (actor: any) => ({
      manager: f.manager,
      map: f.map,
      player: f.player,
      actor,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      inputs,
      catalog: f.source.value,
      groundSources: f.sources,
    }),
    make = (actor: any) => {
      const p = new api.PlannerInputs(options(actor))
      planners.push(p)
      return p
    }
  return {
    ...f,
    inputs,
    options,
    make,
    held: (actor: any) =>
      f.ownership.ownedEntries(actor.sourcePath).map((row: any) => f.ownership.itemView(row.id).entity),
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
function restore(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(object, key, descriptor)
  else Reflect.deleteProperty(object, key)
}

test('actual Human and HalfOgre native suppliers retain separate effective stats and explicit base/Armor/magic fire cells', async t => {
  const f = await fixture(t),
    human = f.make(f.lukan),
    half = f.make(f.henchman),
    h = api.readAuthorityOriginalNpcPlannerInputs(human),
    r = api.readAuthorityOriginalNpcPlannerInputs(half),
    armor = f.held(f.henchman)[0]
  assert.deepEqual([h.profile, h.strength, h.fireResistance], ['selected-source-lukan17106-planner-fire-v1', 10, 3])
  assert.deepEqual(
    [r.profile, r.strength, r.fireResistance, r.avoidFire],
    ['source-reviewed-npc-planner-fire-v1', 16, 14, true],
  )
  assert.equal(armor.base.prototype, 8127)
  assert.equal(armor.item.invLocation, 1006)
  assert.equal(armor.item.magicTechComplexity, 0)
  assert.deepEqual(
    [
      f.henchman.base.resistance.fire,
      armor.armor.resistanceAdjustment.fire,
      armor.armor.magicResistanceAdjustment.fire,
    ],
    [7, 5, 2],
  )
  assert.equal(r.equipment[6].itemId, armor.sourcePath)
  assert.equal(r.equipment[6].type, 'Armor')
  assert.deepEqual(
    f.source.value.effectRules.rows.filter((row: any) => row.id === 71).map((row: any) => row.text),
    ['st +4, resistdamage +10, be -1, in -4, prowling -2'],
  )
  const tx = f.prepare((draft: any) => {
    assert.equal(api.readAuthorityOriginalNpcPlannerInputs(human, draft).fireResistance, 3)
    assert.equal(api.readAuthorityOriginalNpcPlannerInputs(half, draft).fireResistance, 14)
  })
  assert.throws(() => api.assertAuthorityOriginalNpcPlannerCanDispose(half), /finish planner reads/)
  commit(tx)
  assert.equal(api.assertAuthorityOriginalNpcPlannerCanDispose(half), undefined)
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(half).fireResistance, 14)
})

test('HalfOgre planner rejects actual item-parent, magic-fire DATA and wrong actor supplier drift and releases on real rollback', async t => {
  const f = await fixture(t),
    half = f.make(f.henchman),
    armor = f.held(f.henchman)[0],
    part = armor.armor.magicResistanceAdjustment,
    fire = Object.getOwnPropertyDescriptor(part, 'fire'),
    parent = Object.getOwnPropertyDescriptor(armor.item, 'parent')
  Object.defineProperty(part, 'fire', { value: 3, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => api.readAuthorityOriginalNpcPlannerInputs(half), /DATA edge changed/)
  } finally {
    restore(part, 'fire', fire)
  }
  Object.defineProperty(armor.item, 'parent', {
    value: f.lukan.sourcePath,
    writable: true,
    configurable: true,
    enumerable: true,
  })
  try {
    assert.throws(
      () => api.readAuthorityOriginalNpcPlannerInputs(half),
      /Ownership content changed|DATA edge changed|parent|inventory/,
    )
  } finally {
    restore(armor.item, 'parent', parent)
  }
  assert.throws(
    () => new api.PlannerInputs({ ...f.options(f.henchman), actor: f.sogg }),
    /admitted|source|profile|actor/i,
  )
  assert.throws(() => api.assertAuthorityOriginalNpcPlannerCanDispose({ ...half }), /genuine planner/)
  const tx = f.prepare((draft: any) => {
    api.readAuthorityOriginalNpcPlannerInputs(half, draft)
    draft.enlist({
      apply() {
        throw Error('owned cohort planner late fault')
      },
      rollback() {},
      discard() {},
    })
  })
  assert.throws(() => tx.commit(), /owned cohort planner late fault/)
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(half).fireResistance, 14)
  commit(
    f.prepare((draft: any) => {
      api.readAuthorityOriginalNpcPlannerInputs(half, draft)
    }),
  )
})

test('encoded nonzero native8127 complexity requires real aptitude authority instead of a zero fallback', async t => {
  const f = await fixture(t, { halfArmorComplexity: 1 })
  assert.equal(f.held(f.henchman)[0].item.magicTechComplexity, 1)
  assert.throws(() => f.make(f.henchman), /nonzero source complexity/)
  const human = f.make(f.lukan)
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(human).fireResistance, 3)
})
export type {}
