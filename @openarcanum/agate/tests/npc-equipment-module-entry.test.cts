// SPDX-License-Identifier: GPL-3.0-or-later
// Actual bundled module evaluation only: no fabricated Source/Ownership roles.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..')
// Exact export-root order from the content fixture whose before-hook exposed
// Inventory -> Births -> References -> Lights -> Resources -> PcDamage -> Inventory.
const contentRoots = [
  "export * from './server/authority/OriginalNpcEquipmentContent'",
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
]
const ownershipRoot = "export {default as EntryOwnership} from './server/authority/InventoryOwnership'",
  birthsRoot =
    "export {default as EntryBirths,isAuthorityNpcBirthsEquipmentInputCurrent as producerInputCurrent} from './server/authority/AuthorityNpcBirths'",
  damageRoot = "export {default as EntryDamage} from './server/authority/AuthoritySourcePcScriptDamage'"
for (const entry of ['content', 'ownership', 'births'] as const)
  test(
    'native equipment module entry ' + entry + ' initializes genuine ownership captures before lazy producer reads',
    async () => {
      const { build } = await import('esbuild'),
        prefix = entry === 'ownership' ? [ownershipRoot] : entry === 'births' ? [birthsRoot] : [],
        built = await build({
          stdin: {
            contents: [
              ...prefix,
              ...contentRoots,
              ...(entry === 'ownership' ? [] : [ownershipRoot]),
              ...(entry === 'births' ? [] : [birthsRoot]),
              damageRoot,
            ].join('\n'),
            resolveDir: path.join(root, '@openarcanum/agate/src'),
            sourcefile: 'equipment-entry-' + entry + '.ts',
            loader: 'ts',
          },
          bundle: true,
          platform: 'node',
          format: 'cjs',
          target: 'node24',
          write: false,
          external: ['electron', 'workerpool'],
          loader: { '.glsl': 'text' },
        }),
        loaded = new Module(__filename + '.' + entry + '.bundle.cjs', module) as InstanceType<typeof Module> & {
          _compile(source: string, file: string): void
        }
      loaded.filename = __filename + '.' + entry + '.bundle.cjs'
      loaded.paths = Module._nodeModulePaths(root)
      // Reaches the actual native top-level captures, including PcDamage's
      // InventoryOwnership.prototype.validateCurrent, in each independent bundle.
      loaded._compile(built.outputFiles[0]!.text, loaded.filename)
      const api = loaded.exports as {
        Ownership: { prototype: { validateCurrent: unknown; inventoryOwnerView: unknown; itemView: unknown } }
        EntryOwnership: unknown
        EntryBirths: unknown
        EntryDamage: { prototype: { assertBinding: unknown } }
        producerInputCurrent(input: unknown, owner: unknown, published?: boolean): boolean
      }
      assert.equal(api.EntryOwnership, api.Ownership)
      assert.equal(typeof api.Ownership.prototype.validateCurrent, 'function')
      assert.equal(typeof api.Ownership.prototype.inventoryOwnerView, 'function')
      assert.equal(typeof api.Ownership.prototype.itemView, 'function')
      assert.equal(typeof api.EntryBirths, 'function')
      assert.equal(typeof api.EntryDamage.prototype.assertBinding, 'function')
      assert.equal(
        api.producerInputCurrent({}, null),
        false,
        'module evaluation does not mint an unowned generated input',
      )
    },
  )
