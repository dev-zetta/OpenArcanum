// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

let api: Record<string, any>

before(async () => {
  const root = path.resolve(__dirname, '../../..')
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export { SPARSE_OVERRIDE_DOMAINS, buildSparseOverridePath } from './shared/modules/DatabaseOverrideMerger'",
        "export { getActiveExtendedRules, listExtendedModdableCatalogRecords, setActiveExtendedRules } from './shared/editor/ExtendedModdableRulesCatalog'",
        "export { CHARACTER_BACKGROUNDS, CHARACTER_PRESETS, STARTING_SHOP_CATALOG, getBackgroundById, resolveStartingShopPurchase, startingGoldForBackground } from './shared/character/CharacterBackgrounds'",
        "export { ARCANUM_EXPERIENCE_THRESHOLDS, computeArcanumLevelForXp, evaluateSkillRankPrerequisite } from './shared/character/ExperienceLevelTable'",
        "export { AUTO_LEVEL_SCHEMES, SKILL_TRAINING_PERKS, TRAINING_TIERS, getAutoLevelScheme } from './shared/character/SkillTrainingAndSchemes'",
        "export { ALL_COLLEGE_SPELLS, getCollegeSpell } from './shared/magic/MagickCollegesMatrix'",
        "export { ALL_SCHEMATICS, FOUND_SCHEMATICS, LEARNED_SCHEMATICS } from './shared/magic/TechDisciplinesAndCrafting'",
        "export { ARCANUM_FAST_TRAVEL_ROUTES } from './server/ai/GeneralNpcAiAndTravelCoordinator'",
        "export { EditorController } from './client/editor/EditorController'",
        "export { lookupSubMapTransition } from '../../../app/lib/gui-bridge/data/submap-transitions'",
        "export { resolveCompanionProfile } from '../../../app/lib/gui-bridge/data/companion-profiles'",
        "export { computeDisciplineManualBonus } from '../../../app/lib/gui-bridge/data/archive-schematic-catalog'",
        "export { ORACLE_XP_CRITTER_BY_LEVEL } from '../../../app/lib/gui-bridge/actions/oracle-combat-math'",
        "export { computeOracleFollowerProgression } from '../../../app/lib/gui-bridge/actions/oracle-follower-progression'",
        "export { resolveNpcTrainerCatalog } from '../../../app/lib/gui-bridge/actions/oracle-skill-trainers'",
        "export { evaluateOraclePaganAltarChain } from '../../../app/lib/gui-bridge/actions/oracle-survival-blessings'",
        "export { classifyCraftedDevice } from '../../../app/lib/gui-bridge/actions/oracle-crafted-devices'",
        "export { resolveOracleConsumableEffect } from '../../../app/lib/gui-bridge/actions/oracle-timed-effects'",
        "export { resolveWeaponCombatProfile } from '../../../app/lib/gui-bridge/actions/weapon-combat-profiles'",
        "export { resolveRetailMovieSequence } from '../../../app/lib/gui-bridge/actions/movie-cutscene-player'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'worlded-phase4-moddable-rules-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(`${__filename}.bundle.cjs`, module)
  compiled.filename = `${__filename}.bundle.cjs`
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

test('Phase 4 Domains A-C: Character Creation, XP Curve, Skills, Trainers, Altars & Companions load from JSON and hot-patch via sparse overrides', () => {
  api.setActiveExtendedRules(undefined, undefined, true)

  // Live Proxy ECMAScript invariants (Object.keys, spread, indexing)
  assert.equal(api.CHARACTER_BACKGROUNDS.length, 18)
  assert.equal([...api.CHARACTER_BACKGROUNDS].length, 18)
  assert.equal(api.STARTING_SHOP_CATALOG.length, 14)
  assert.equal(api.CHARACTER_PRESETS.length, 4)
  assert.equal(api.ARCANUM_EXPERIENCE_THRESHOLDS.length, 52)
  assert.equal(api.computeArcanumLevelForXp(2100), 2)
  assert.equal(api.computeArcanumLevelForXp(1300000), 50)
  assert.equal(api.ORACLE_XP_CRITTER_BY_LEVEL[0], 10)
  assert.equal(api.ORACLE_XP_CRITTER_BY_LEVEL[50], 5100)
  assert.ok(Object.keys(api.ORACLE_XP_CRITTER_BY_LEVEL).length >= 51)
  assert.equal(api.evaluateSkillRankPrerequisite('melee', 3, { dexterity: 12 }).allowed, true)
  assert.equal(api.evaluateSkillRankPrerequisite('melee', 3, { dexterity: 11 }).allowed, false)

  // Skills, schemes, trainers, altars
  assert.equal(api.TRAINING_TIERS.length, 3)
  assert.equal(Object.keys(api.SKILL_TRAINING_PERKS).length, 16)
  assert.equal(api.AUTO_LEVEL_SCHEMES.length, 7)
  assert.equal(api.getAutoLevelScheme('gunslinger').name, 'Gunslinger')
  assert.equal(api.resolveNpcTrainerCatalog('Doc Roberts').maxTier, 'expert')
  assert.equal(api.resolveNpcTrainerCatalog('Garrick Stout').maxTier, 'master')
  assert.equal(api.evaluateOraclePaganAltarChain('moorindal', new Set()).allowed, false)
  assert.equal(api.evaluateOraclePaganAltarChain('moorindal', new Set(['terel'])).allowed, true)
  assert.equal(
    api.evaluateOraclePaganAltarChain('velorien', new Set(['terel', 'makaal', 'alberich', 'moorindal']))
      .grantsVelorienUltimate,
    true,
  )

  // Companions & Follower progression
  const virgil = api.resolveCompanionProfile('Virgil')
  assert.equal(virgil.aptitude, 18)
  const virgilLv10 = api.computeOracleFollowerProgression({
    name: 'Virgil',
    baseLevel: 1,
    heroLevel: 10,
    baseAttributes: virgil.attributes,
  })
  assert.equal(virgilLv10.level, 10)
  assert.ok(virgilLv10.spentPoints > 0)

  // Sparse override on colon-keyed starting shop item (`start__traveller-clothes` -> `start:traveller-clothes`)
  const shopPath = api.buildSparseOverridePath('starting-shop', 'start:traveller-clothes')
  assert.equal(shopPath, 'db-overrides/starting-shop/start__traveller-clothes.json')
  api.setActiveExtendedRules(undefined, {
    backgrounds: new Map([
      [
        'airship-engineer',
        {
          $mode: 'create',
          id: 'airship-engineer',
          name: 'Zephyr Chief Engineer',
          description: 'Survived the engine room of the IFS Zephyr.',
          startingGoldDelta: 250,
          aptitudeDelta: -25,
          reactionDelta: 5,
          attributeDeltas: { intelligence: 2, perception: 1 },
        },
      ],
    ]),
    startingShop: new Map([['start__traveller-clothes', { priceGold: 15 }]]),
  })
  assert.equal(api.CHARACTER_BACKGROUNDS.length, 19)
  const customBg = api.getBackgroundById('airship-engineer')
  assert.equal(api.startingGoldForBackground(customBg), 650)
  const cart = api.resolveStartingShopPurchase(100, 200, [{ itemId: 'start:traveller-clothes', quantity: 1 }])
  assert.equal(cart.remainingGold, 85)

  api.setActiveExtendedRules(undefined, undefined, false)
})

test('Phase 4 Domains D-F: Spells, Schematics, Combat/Devices/Consumables, 132 Portal Transitions, Rail/Ship & Cutscenes', () => {
  api.setActiveExtendedRules(undefined, undefined, false)

  // Spells (#0..79) & Tech Schematics (56 learned + 3 found)
  assert.equal(api.ALL_COLLEGE_SPELLS.length, 80)
  assert.equal(api.getCollegeSpell(0).name, 'Disarm')
  assert.equal(api.getCollegeSpell(79).name, 'Tempus Fugit')
  assert.equal(api.LEARNED_SCHEMATICS.length, 56)
  assert.equal(api.FOUND_SCHEMATICS.length, 3)
  assert.equal(api.ALL_SCHEMATICS.length, 59)

  // Technical manual matching excludes Gun Smithy from Smithy
  assert.equal(api.computeDisciplineManualBonus([{ label: 'Gun Smithy Manual', quantity: 2 }], 'gun-smithy', 12), 24)
  assert.equal(api.computeDisciplineManualBonus([{ label: 'Gun Smithy Manual', quantity: 2 }], 'smithy', 12), 0)
  assert.equal(api.computeDisciplineManualBonus([{ label: 'Smithy Manual', quantity: 1 }], 'smithy', 12), 12)

  // Weapon profiles, crafted devices & consumables (zero dynamic RegExp)
  assert.equal(api.resolveWeaponCombatProfile('Fists').weaponClass, 'unarmed')
  assert.equal(api.resolveWeaponCombatProfile("Kryggird's Falchion").impactBurstKind, 'arcane')
  assert.equal(api.resolveWeaponCombatProfile('Elven Hunter Bow').weaponClass, 'bow')
  assert.equal(api.resolveWeaponCombatProfile('Rainbow Sword').weaponClass, 'sword')
  assert.equal(api.resolveWeaponCombatProfile('Looking-Glass Rifle').weaponClass, 'rifle')
  assert.equal(api.classifyCraftedDevice('Dynamite')?.demolishesDoors, true)
  assert.equal(api.classifyCraftedDevice('Flow Spektrometer')?.toolEffect, 'flow-spektrometer')
  const salveAtHighMagick = api.resolveOracleConsumableEffect('Healing Salve', 80)
  assert.equal(salveAtHighMagick.recognized, true)
  assert.ok(salveAtHighMagick.hpRestore < 20)
  const ale = api.resolveOracleConsumableEffect('Dwarven Ale', 0)
  assert.equal(ale.timedBuff?.source, 'alcohol')
  assert.equal(api.resolveOracleConsumableEffect('Pale Gem', 0).recognized, false)

  // Sub-map portal transitions (132 stock) + Fast Travel + Cutscenes
  assert.equal(api.getActiveExtendedRules().transitionsList.length, 132)
  const schuyler = api.lookupSubMapTransition(
    { map: { id: 'Arcanum1-024-fixed' }, base: { location: { x: 65626, y: 62102 } } },
    'Arcanum1-024-fixed',
  )
  assert.equal(schuyler?.targetMapId, 'PSchuylers Lev 1-fixed')
  assert.equal(api.ARCANUM_FAST_TRAVEL_ROUTES.length, 15)
  assert.equal(api.resolveRetailMovieSequence('new-game-intro').length, 2)

  // Sparse override on `found__pyrotechnic-axe` and custom portal transition
  api.setActiveExtendedRules(undefined, {
    schematics: new Map([['found__pyrotechnic-axe', { outputQuantity: 2 }]]),
    transitions: new Map([
      [
        'custom-vault-door',
        {
          $mode: 'create',
          id: 'custom-vault-door',
          order: -5,
          sourcePathTokens: [],
          sourceBoxes: [{ mapId: 'Arcanum1-024-fixed', minX: 1234, maxX: 1234, minY: 5678, maxY: 5678 }],
          objectName: 'Vault Hatch',
          targetMapId: 'Iron Clan',
          tileX: 44,
          tileY: 55,
          label: 'Secret Iron Clan Vault',
        },
      ],
    ]),
  })
  assert.equal(api.FOUND_SCHEMATICS.find((s: { id: string }) => s.id === 'found:pyrotechnic-axe')?.outputQuantity, 2)
  const customJump = api.lookupSubMapTransition(
    { map: { id: 'Arcanum1-024-fixed' }, base: { location: { x: 1234, y: 5678 } } },
    'Arcanum1-024-fixed',
  )
  assert.equal(customJump?.targetMapId, 'Iron Clan')
  assert.equal(customJump?.tileX, 44)

  api.setActiveExtendedRules(undefined, undefined, false)
})

test('Phase 4 EditorAutomationDispatcher worlded_database lists, upserts, reads, and reverts extended RPG rule catalogs', async () => {
  assert.equal(api.SPARSE_OVERRIDE_DOMAINS.length, 25)
  assert.equal(api.listExtendedModdableCatalogRecords('spells').length, 80)

  const disk = new Map<string, Record<string, unknown>>()
  const mockBridge = {
    async readJson(rel: string) {
      return disk.get(rel) ?? null
    },
    async writeJson(rel: string, doc: unknown) {
      disk.set(rel, structuredClone(doc as Record<string, unknown>))
    },
    async deleteFile(rel: string) {
      disk.delete(rel)
    },
    async readMergedSparseDomain(domain: string) {
      const prefix = `db-overrides/${domain}/`
      const out: Record<string, Record<string, unknown>> = {}
      for (const [k, v] of disk.entries()) {
        if (k.startsWith(prefix) && k.endsWith('.json')) {
          out[k.slice(prefix.length, -5)] = structuredClone(v)
        }
      }
      return out
    },
    modWorkspaces: {
      async ensureWritable() {
        return { id: 'studio-workspace' }
      },
    },
  }

  const ctrl = new api.EditorController({
    getClient: () => null,
    getDesktopEditor: () => mockBridge,
    sendAuthorityRequest: async () => ({ ok: true }),
  })

  const listRes = await ctrl.executeAutomationTool('database', {
    action: 'list-rules',
    domain: 'spells',
    query: 'fireflash',
  })
  assert.equal(listRes.ok, true)
  assert.equal(listRes.totalCount, 80)
  assert.equal(listRes.returnedCount, 1)

  const upsertRes = await ctrl.executeAutomationTool('database', {
    action: 'upsert-rule',
    domain: 'spells',
    recordKey: '22',
    patch: { fatigueCost: 18 },
  })
  assert.equal(upsertRes.ok, true)
  assert.equal(api.getCollegeSpell(22).fatigueCost, 18)

  const revertRes = await ctrl.executeAutomationTool('database', {
    action: 'revert-rule',
    domain: 'spells',
    recordKey: '22',
  })
  assert.equal(revertRes.ok, true)
  assert.equal(api.getCollegeSpell(22).fatigueCost, 25)

  // Colon vs `__` filename stem canonicalization must never resurrect reverted rules
  const colonUpsert = await ctrl.executeAutomationTool('database', {
    action: 'upsert-rule',
    domain: 'schematics',
    recordKey: 'found:pyrotechnic-axe',
    patch: { outputQuantity: 3 },
  })
  assert.equal(colonUpsert.ok, true)
  assert.equal(api.FOUND_SCHEMATICS.find((s: { id: string }) => s.id === 'found:pyrotechnic-axe')?.outputQuantity, 3)

  const stemRevert = await ctrl.executeAutomationTool('database', {
    action: 'revert-rule',
    domain: 'schematics',
    recordKey: 'found__pyrotechnic-axe',
  })
  assert.equal(stemRevert.ok, true)
  assert.equal(api.FOUND_SCHEMATICS.find((s: { id: string }) => s.id === 'found:pyrotechnic-axe')?.outputQuantity, 1)

  // Empty/whitespace ID strings must never coerce to 0 and overwrite Spell #0 (Disarm)
  api.setActiveExtendedRules(undefined, {
    spells: new Map([['   ', { name: 'Accidental Zero' }]]),
  })
  assert.equal(api.getCollegeSpell(0).name, 'Disarm')
  api.setActiveExtendedRules(undefined, undefined, false)
})
