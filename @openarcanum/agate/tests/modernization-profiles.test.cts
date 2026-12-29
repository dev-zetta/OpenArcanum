// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')

let api: {
  CLIENT_PRESENTATION_CLASSIC: import('../dist-types/shared/ModernizationProfiles').ClientPresentationProfile
  CLIENT_PRESENTATION_ENHANCED: import('../dist-types/shared/ModernizationProfiles').ClientPresentationProfile
  SERVER_RULESET_ENHANCED: import('../dist-types/shared/ModernizationProfiles').ServerRulesetPolicy
  SERVER_RULESET_PERSISTENT_WORLD: import('../dist-types/shared/ModernizationProfiles').ServerRulesetPolicy
  SERVER_RULESET_VANILLA_1074: import('../dist-types/shared/ModernizationProfiles').ServerRulesetPolicy
  formatClientPresentationLabel: typeof import('../dist-types/shared/ModernizationProfiles').formatClientPresentationLabel
  formatServerRulesetLabel: typeof import('../dist-types/shared/ModernizationProfiles').formatServerRulesetLabel
  parseServerRulesetLabel: typeof import('../dist-types/shared/ModernizationProfiles').parseServerRulesetLabel
  resolveClientPresentationProfile: typeof import('../dist-types/shared/ModernizationProfiles').resolveClientPresentationProfile
  resolveServerRulesetPolicy: typeof import('../dist-types/shared/ModernizationProfiles').resolveServerRulesetPolicy
  toggleClientPresentationPreset: typeof import('../dist-types/shared/ModernizationProfiles').toggleClientPresentationPreset
  DEFAULT_MULTIPLAYER_HOST_RULES: typeof import('../dist-types/shared/character/MultiplayerPvpRules').DEFAULT_MULTIPLAYER_HOST_RULES
  sanitizeMultiplayerHostRules: typeof import('../dist-types/shared/character/MultiplayerPvpRules').sanitizeMultiplayerHostRules
  resolveHotkeyAction: typeof import('../dist-types/client/ArcanumHudController').resolveHotkeyAction
  ClientAudioEngine: typeof import('../dist-types/client/ClientAudioEngine').default
  inferAcousticZoneFromArea: typeof import('../dist-types/client/ClientAudioEngine').inferAcousticZoneFromArea
  classifySceneryEmitterKind: typeof import('../dist-types/client/render/SteampunkParticleLayer').classifySceneryEmitterKind
  annotateHtmlWithLoreCodex: typeof import('../dist-types/shared/ui/LoreCodexAndTacticalTelegraphs').annotateHtmlWithLoreCodex
  extractRetailDialogueCheckTags: typeof import('../dist-types/shared/ui/LoreCodexAndTacticalTelegraphs').extractRetailDialogueCheckTags
  buildTurnBasedApPathPreview: typeof import('../dist-types/shared/ui/LoreCodexAndTacticalTelegraphs').buildTurnBasedApPathPreview
  inferAoeBlastRadiusTiles: typeof import('../dist-types/shared/ui/LoreCodexAndTacticalTelegraphs').inferAoeBlastRadiusTiles
  classifyInventoryItemCategory: typeof import('../dist-types/shared/ui/InventoryCraftingQol').classifyInventoryItemCategory
  filterAndSortBackpackItems: typeof import('../dist-types/shared/ui/InventoryCraftingQol').filterAndSortBackpackItems
  buildAptitudeComparisonTooltip: typeof import('../dist-types/shared/ui/InventoryCraftingQol').buildAptitudeComparisonTooltip
  matchPinnedSchematicIngredient: typeof import('../dist-types/shared/ui/InventoryCraftingQol').matchPinnedSchematicIngredient
  FOLLOWER_GAMBIT_PRESETS: typeof import('../dist-types/shared/combat/EnhancedGameplayRules').FOLLOWER_GAMBIT_PRESETS
  computeEnhancedCraftedBatchQuantity: typeof import('../dist-types/shared/combat/EnhancedGameplayRules').computeEnhancedCraftedBatchQuantity
  computeEnhancedTechDeviceDamage: typeof import('../dist-types/shared/combat/EnhancedGameplayRules').computeEnhancedTechDeviceDamage
  evaluateFollowerGambitDecision: typeof import('../dist-types/shared/combat/EnhancedGameplayRules').evaluateFollowerGambitDecision
  SpatialCombatBubbleLedger: typeof import('../dist-types/shared/network/PersistentWorldSystems').SpatialCombatBubbleLedger
  evaluatePartySpecialistAssist: typeof import('../dist-types/shared/network/PersistentWorldSystems').evaluatePartySpecialistAssist
  ActorSessionStateStore: typeof import('../dist-types/server/authority/ActorSessionStateStore').ActorSessionStateStore
  GameplayRuntime: typeof import('../dist-types/server/authority/GameplayRuntime').default
}

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export * from './shared/ModernizationProfiles.ts';
        export { DEFAULT_MULTIPLAYER_HOST_RULES, sanitizeMultiplayerHostRules } from './shared/character/MultiplayerPvpRules.ts';
        export { resolveHotkeyAction } from './client/ArcanumHudController.ts';
        export { default as ClientAudioEngine, inferAcousticZoneFromArea } from './client/ClientAudioEngine.ts';
        export { classifySceneryEmitterKind } from './client/render/SteampunkParticleLayer.ts';
        export { annotateHtmlWithLoreCodex, extractRetailDialogueCheckTags, buildTurnBasedApPathPreview, inferAoeBlastRadiusTiles } from './shared/ui/LoreCodexAndTacticalTelegraphs.ts';
        export { classifyInventoryItemCategory, filterAndSortBackpackItems, buildAptitudeComparisonTooltip, matchPinnedSchematicIngredient } from './shared/ui/InventoryCraftingQol.ts';
        export { FOLLOWER_GAMBIT_PRESETS, computeEnhancedCraftedBatchQuantity, computeEnhancedTechDeviceDamage, evaluateFollowerGambitDecision } from './shared/combat/EnhancedGameplayRules.ts';
        export { SpatialCombatBubbleLedger, evaluatePartySpecialistAssist } from './shared/network/PersistentWorldSystems.ts';
        export { ActorSessionStateStore } from './server/authority/ActorSessionStateStore.ts';
        export { default as GameplayRuntime } from './server/authority/GameplayRuntime.ts';
      `,
      resolveDir: source,
      sourcefile: 'modernization-profiles-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const ModCtor = Module as unknown as {
    new (id: string, parent?: unknown): { filename: string; paths: string[]; exports: unknown; _compile(code: string, file: string): void }
    _nodeModulePaths(from: string): string[]
  }
  const m = new ModCtor('modernization-profiles-bundle')
  m.filename = path.join(source, 'modernization-profiles-entry.cjs')
  m.paths = ModCtor._nodeModulePaths(source)
  m._compile(result.outputFiles[0]!.text, m.filename)
  api = m.exports as typeof api
})

test('Wave M0: defaults both client presentation and server ruleset to Enhanced out of the box', () => {
  assert.equal(api.CLIENT_PRESENTATION_ENHANCED.preset, 'enhanced-hd2d')
  assert.equal(api.CLIENT_PRESENTATION_ENHANCED.lightingAndShadows, true)
  assert.equal(api.CLIENT_PRESENTATION_ENHANCED.steampunkParticles, true)
  assert.equal(api.CLIENT_PRESENTATION_ENHANCED.tacticalOverlays, true)
  assert.equal(api.CLIENT_PRESENTATION_ENHANCED.inventoryQol, true)

  assert.equal(api.DEFAULT_MULTIPLAYER_HOST_RULES.rulesPreset, 'enhanced')
  assert.deepEqual(api.DEFAULT_MULTIPLAYER_HOST_RULES.ruleset, api.SERVER_RULESET_ENHANCED)
})

test('Wave M0: toggles client presentation cleanly between Enhanced HD-2D and Classic 1:1 via F9/F11', () => {
  assert.deepEqual(api.resolveHotkeyAction('F9'), { kind: 'toggle-presentation-preset' })
  assert.deepEqual(api.resolveHotkeyAction('F11'), { kind: 'toggle-presentation-preset' })

  const toClassic = api.toggleClientPresentationPreset(api.CLIENT_PRESENTATION_ENHANCED)
  assert.equal(toClassic.preset, 'classic-1074')
  assert.deepEqual(toClassic, api.CLIENT_PRESENTATION_CLASSIC)
  assert.equal(api.formatClientPresentationLabel(toClassic.preset), 'Classic 1:1')

  const backToEnhanced = api.toggleClientPresentationPreset(toClassic)
  assert.equal(backToEnhanced.preset, 'enhanced-hd2d')
  assert.deepEqual(backToEnhanced, api.CLIENT_PRESENTATION_ENHANCED)

  const custom = api.resolveClientPresentationProfile({ steampunkParticles: false }, api.CLIENT_PRESENTATION_ENHANCED)
  assert.equal(custom.preset, 'custom')
  assert.equal(custom.lightingAndShadows, true)
  assert.equal(custom.steampunkParticles, false)
})

test('Wave M0: switches server ruleset between Enhanced, Vanilla 1.0.7.4, and Persistent World and persists across checkpoints', () => {
  const vanillaHost = api.sanitizeMultiplayerHostRules(api.DEFAULT_MULTIPLAYER_HOST_RULES, {
    rulesPreset: 'vanilla-1074',
  })
  assert.equal(vanillaHost.rulesPreset, 'vanilla-1074')
  assert.deepEqual(vanillaHost.ruleset, api.SERVER_RULESET_VANILLA_1074)
  assert.equal(api.parseServerRulesetLabel(api.formatServerRulesetLabel('vanilla-1074')), 'vanilla-1074')

  const persistentHost = api.resolveServerRulesetPolicy('persistent-world')
  assert.deepEqual(persistentHost, api.SERVER_RULESET_PERSISTENT_WORLD)

  const rt = new api.GameplayRuntime(new api.ActorSessionStateStore(), false)
  assert.equal(rt._hostRules.rulesPreset, 'enhanced')

  const res = rt.executeCommand(
    'mp-set-host-rules',
    { rulesPreset: 'vanilla-1074' },
    {
      actorId: '0',
      mapId: 'Shrouded Hills',
      location: [10, 10],
      activePlayerIds: ['0'],
      activePlayerPositions: new Map([['0', { mapId: 'Shrouded Hills', location: [10, 10] }]]),
      isMultiplayer: false,
      nowMs: 1000,
    },
  )
  assert.equal(res.ok, true)
  assert.equal(rt._hostRules.rulesPreset, 'vanilla-1074')
  assert.equal(rt._hostRules.ruleset?.enhancedTechScaling, false)

  const cp = rt.toCheckpoint()
  const restored = new api.GameplayRuntime(new api.ActorSessionStateStore(), false)
  restored.fromCheckpoint(cp)
  assert.equal(restored._hostRules.rulesPreset, 'vanilla-1074')
  assert.equal(restored._hostRules.ruleset?.followerGambits, false)
})

test('Wave M1: classifies steampunk emitters, acoustic reverb zones, and isometric stereo panning', async () => {
  assert.equal(api.classifySceneryEmitterKind('scenery/tarant_steam_engine_01.art'), 'industrial')
  assert.equal(api.classifySceneryEmitterKind('scenery/factory_chimney_tall.art'), 'industrial')
  assert.equal(api.classifySceneryEmitterKind('scenery/StreetLamp_gas.art'), 'fire')
  assert.equal(api.classifySceneryEmitterKind('scenery/oak_tree.art'), null)

  assert.equal(api.inferAcousticZoneFromArea('Tarant Sewers', true), 'cave-sewer')
  assert.equal(api.inferAcousticZoneFromArea('Bates Mansion Lev 2', false), 'stone-mansion')
  assert.equal(api.inferAcousticZoneFromArea('Roseborough Inn', false), 'wooden-interior')
  assert.equal(api.inferAcousticZoneFromArea('Shrouded Hills', false), 'outdoor-street')

  const reverbUpdates: Array<{ enabled: boolean; zone: string }> = []
  const audio = new api.ClientAudioEngine({
    backend: {
      async unlock() {},
      setSpatialReverb(opts) {
        reverbUpdates.push(opts)
      },
      async playToneOrBuffer() {
        return true
      },
      setCategoryGain() {},
      dispose() {},
    },
    resolveSoundUrl: () => 'serve://sfx/gun.opus',
  })
  await audio.unlock()
  audio.setAcousticZone('stone-mansion')
  audio.setSpatialReverbEnabled(false)
  assert.equal(reverbUpdates[reverbUpdates.length - 1]?.enabled, false)
  assert.equal(reverbUpdates[reverbUpdates.length - 1]?.zone, 'stone-mansion')

  // Isometric screen-space horizontal stereo pan: (dx - dy) / 14
  audio.setListenerTile([10, 10])
  const rightCue = await audio.handleCue({ version: 53, category: 'sfx', soundId: 'sfx:gun', sourceTile: [17, 10] })
  const leftCue = await audio.handleCue({ version: 53, category: 'sfx', soundId: 'sfx:gun', sourceTile: [10, 17] })
  assert.equal(rightCue.pan, 0.5)
  assert.equal(leftCue.pan, -0.5)
})

test('Wave M2: extracts Troika .dlg skill-check tags, annotates Lore Codex terms, and segments AP paths', () => {
  const tags = api.extractRetailDialogueCheckTags('ps 12, ch 15, ma 40, $$ 500', 14)
  assert.deepEqual(tags, ['INT 14', 'Persuasion 3', 'CHA 15', 'Magick +40', '500g'])

  const annotated = api.annotateHtmlWithLoreCodex('Gilbert Bates fled to Tarant after Vendigroth.', true)
  assert.equal(annotated.includes('class="oa-lore-term"'), true)
  assert.equal(annotated.includes('Gilbert Bates'), true)
  assert.equal(annotated.includes('Vendigroth'), true)

  const classicPlain = api.annotateHtmlWithLoreCodex('Gilbert Bates fled to Tarant.', false)
  assert.equal(classicPlain, 'Gilbert Bates fled to Tarant.')

  const pathSteps = api.buildTurnBasedApPathPreview({
    fromTile: [10, 10],
    toTile: [16, 10],
    remainingAp: 5,
    attackApCost: 4,
  })
  assert.equal(pathSteps.length, 6)
  assert.equal(pathSteps[0]?.status, 'can-attack') // 1 AP spent, 4 AP left >= 4
  assert.equal(pathSteps[1]?.status, 'move-only') // 2 AP spent, 3 AP left < 4
  assert.equal(pathSteps[5]?.status, 'exceeds-ap') // 6 AP > 5 AP

  assert.equal(api.inferAoeBlastRadiusTiles('Molotov Cocktail'), 2)
  assert.equal(api.inferAoeBlastRadiusTiles('Fireflash'), 3)
  assert.equal(api.inferAoeBlastRadiusTiles('Balanced Sword'), 0)
})

test('Wave M3: filters/auto-sorts inventory with virtual Keyring, computes Aptitude gear diffs, and highlights pinned schematic components', () => {
  const sampleItems = [
    { id: 'k1', label: 'Bates Safe Key', type: 'Key' },
    { id: 'k2', label: 'Mine Gate Key', type: 'Key' },
    { id: 'h1', label: 'Healing Salve', type: 'Food' },
    { id: 'w1', label: 'Looking Glass Rifle', type: 'Weapon' },
  ]
  const collapsed = api.filterAndSortBackpackItems(sampleItems, {
    enabled: true,
    collapseKeyring: true,
    autoSort: true,
    makeVirtualKeyringItem: count => ({ id: '__virtual_keyring__', label: `Keyring (${count})`, type: 'Key' }),
  })
  assert.equal(collapsed.length, 3)
  assert.equal(collapsed[0]?.id, '__virtual_keyring__')
  assert.equal(collapsed[1]?.id, 'w1')

  const mageGunCmp = api.buildAptitudeComparisonTooltip({
    itemLabel: 'Fine Revolver',
    wearerAptitude: 70,
    candidateAvgDamage: 12,
    equippedWeaponLabel: 'Rusty Dagger',
    equippedAvgDamage: 3.5,
  })
  assert.equal(mageGunCmp.includes('+8.5 Avg Dmg'), true)
  assert.equal(mageGunCmp.includes('Magick Malfunction Risk:'), true)

  const matchName = api.matchPinnedSchematicIngredient('Electrolyte Solution', [
    {
      schematicId: 'charged-ring',
      schematicName: 'Charged Ring',
      ingredientA: 'Copper Ring',
      ingredientB: 'Electrolyte Solution',
    },
  ])
  assert.equal(matchName, 'Charged Ring')
})

test('Wave M4: enforces Follower Gambits, Tech scaling/pack-up, Martial Maneuvers, and Respec strictly on Enhanced rules', () => {
  // Conservative healer gambit avoids healing at 85% HP and conserves mana when fatigue < 25%
  const conserve = api.evaluateFollowerGambitDecision(
    api.FOLLOWER_GAMBIT_PRESETS['healer-conservative'],
    {
      targetDowned: false,
      targetHpPct: 85,
      selfFatigue: 15,
      selfMaxFatigue: 100,
      targetTechAptitude: 0,
      canResurrect: true,
      canHeal: true,
    },
    api.SERVER_RULESET_ENHANCED,
  )
  assert.equal(conserve.action, 'conserve-mana-and-charges')

  // Tech scaling yields 3x bullets at -80 Tech Aptitude under Enhanced, 1x under Vanilla 1.0.7.4
  assert.equal(api.computeEnhancedCraftedBatchQuantity(20, 'bullets', -80, api.SERVER_RULESET_ENHANCED), 60)
  assert.equal(api.computeEnhancedCraftedBatchQuantity(20, 'bullets', -80, api.SERVER_RULESET_VANILLA_1074), 20)
  assert.equal(api.computeEnhancedTechDeviceDamage(45, -80, 18, api.SERVER_RULESET_ENHANCED) > 45, true)
  assert.equal(api.computeEnhancedTechDeviceDamage(45, -80, 18, api.SERVER_RULESET_VANILLA_1074), 45)

  // Authoritative GameplayRuntime checks for trap pickup & respec under Enhanced vs Vanilla
  const rt = new api.GameplayRuntime(new api.ActorSessionStateStore(), false)
  const ctx = {
    actorId: '0',
    mapId: 'Tarant',
    location: [12, 12] as const,
    activePlayerIds: ['0'],
    activePlayerPositions: new Map([['0', { mapId: 'Tarant', location: [12, 12] as const }]]),
    isMultiplayer: false,
    nowMs: 2000,
  }
  const actor = rt.actorStates.ensureActor('0')
  const baseInvLen = actor.inventory.length
  actor.inventory.push({
    id: 'spike-trap-seed',
    name: 'Spike Trap',
    category: 'tech',
    quantity: 1,
    condition: 100,
    maxCondition: 100,
    weight: 6,
    baseValue: 50,
    identified: true,
  })
  const dep = rt.executeCommand('deploy-mechanical-trap', { action: 'deploy', trapId: 't1', trapName: 'Spike Trap' }, ctx)
  assert.equal(dep.ok, true)
  assert.equal(actor.inventory.length, baseInvLen)
  assert.equal(actor.inventory.some(i => i.name === 'Spike Trap'), false)
  const pick = rt.executeCommand('deploy-mechanical-trap', { action: 'pickup', trapId: 't1' }, ctx)
  assert.equal(pick.ok, true)
  assert.equal(actor.inventory.length, baseInvLen + 1)
  assert.equal(actor.inventory.some(i => i.name === 'Spike Trap'), true)

  // Persisted follower gambit preset round-trips into evaluate-companion-ai-turn
  const cfgGambit = rt.executeCommand(
    'configure-follower-gambits',
    { companionName: 'Virgil', preset: 'healer-conservative' },
    ctx,
  )
  assert.equal(cfgGambit.ok, true)
  const aiTurn = rt.executeCommand(
    'evaluate-companion-ai-turn',
    { companionName: 'Virgil', targetHp: 85, targetMaxHp: 100, manaFatigue: 15 },
    ctx,
  )
  assert.equal(aiTurn.ok, true)
  assert.equal(aiTurn.ok && aiTurn.result.actionTaken, 'conserve-mana-and-charges')

  actor.level = 5
  actor.gold = 1000
  actor.unspentPoints = 0
  actor.baselineAttributes = { ...actor.attributes, intelligence: 10 }
  const respecOk = rt.executeCommand('respec-character', {}, ctx)
  assert.equal(respecOk.ok, true)
  assert.equal(actor.unspentPoints, 10) // 5 base + 4 level-ups + 1 fifth-level bonus
  assert.equal(actor.attributes.intelligence, 10) // preserves racial/background baseline
  assert.equal(actor.respecCount, 1)

  // Switch to Vanilla 1.0.7.4 -> respec is strictly rejected
  rt.executeCommand('mp-set-host-rules', { rulesPreset: 'vanilla-1074' }, ctx)
  const respecVanilla = rt.executeCommand('respec-character', {}, ctx)
  assert.equal(respecVanilla.ok, false)
})

test('Wave M5: merges Spatial Combat Bubbles, runs Clockwork Vendors + escrow, shifts Regional Polarity/Tarantian, and drives Live DM mode', () => {
  // 1. Spatial Combat Bubbles merge when overlapping and leave distant shoppers out of combat
  const bubbles = new api.SpatialCombatBubbleLedger()
  const b1 = bubbles.openOrMergeBubble({ mapId: 'Tarant', centerTile: [10, 10], participantIds: ['p1', 'orc1'], radiusTiles: 12 })
  assert.equal(bubbles.checkActorStepJoin('shopper-far', 'Tarant', [80, 80]), null)
  const merged = bubbles.openOrMergeBubble({ mapId: 'Tarant', centerTile: [18, 12], participantIds: ['p2', 'orc2'], radiusTiles: 12 })
  assert.equal(merged.bubbleId, b1.bubbleId)
  assert.equal(merged.participantIds.length, 4)

  // 2. Co-op Specialist Assist lets earshot Party Diplomat pass check for low-CHA speaker
  const assist = api.evaluatePartySpecialistAssist({
    checkDomain: 'persuasion',
    requiredValue: 14,
    speakerCandidate: {
      actorId: '0',
      displayName: 'Dwarf Gunsmith',
      distanceTiles: 0,
      aptitude: -70,
      charisma: 6,
      intelligence: 16,
      skills: { persuasion: 0 },
    },
    nearbyPartyCandidates: [
      {
        actorId: '1',
        displayName: 'Lady Ariana',
        distanceTiles: 5,
        aptitude: 20,
        charisma: 18,
        intelligence: 14,
        skills: { persuasion: 3 },
      },
    ],
    ruleset: api.SERVER_RULESET_ENHANCED,
  })
  assert.equal(assist.passed, true)
  assert.equal(assist.assistedBy, 'Lady Ariana')

  // 3. Clockwork Vending Automaton deploy -> stock -> remote player purchase -> escrow gold collection + checkpoint roundtrip
  const rt = new api.GameplayRuntime(new api.ActorSessionStateStore(), true)
  const ownerCtx = {
    actorId: '0',
    mapId: 'Tarant',
    location: [30, 30] as const,
    activePlayerIds: ['0', '1'],
    activePlayerPositions: new Map([
      ['0', { mapId: 'Tarant', location: [30, 30] as const }],
      ['1', { mapId: 'Tarant', location: [31, 30] as const }],
    ]),
    isMultiplayer: true,
    nowMs: 5000,
  }
  const buyerCtx = { ...ownerCtx, actorId: '1', location: [31, 30] as const }

  const owner = rt.actorStates.ensureActor('0')
  owner.name = 'Master Magnus'
  owner.gold = 100
  owner.inventory.push({
    id: 'lgr-1',
    name: 'Looking Glass Rifle',
    category: 'weapon',
    quantity: 1,
    condition: 100,
    maxCondition: 100,
    weight: 12,
    baseValue: 500,
    identified: true,
  })
  const buyer = rt.actorStates.ensureActor('1')
  buyer.name = 'Traveler'
  buyer.gold = 200

  assert.equal(rt.executeCommand('clockwork-vendor', { action: 'deploy', stallTitle: 'Magnus Steamworks' }, ownerCtx).ok, true)
  // Another player cannot hijack vendor:0 via deploy or stock unowned items
  assert.equal(
    rt.executeCommand('clockwork-vendor', { action: 'deploy', vendorId: 'vendor:0', stallTitle: 'Hijacked' }, buyerCtx).ok,
    false,
  )
  assert.equal(
    rt.executeCommand('clockwork-vendor', { action: 'stock', itemName: 'Phantom Rifle', quantity: 1, unitPriceGold: 10 }, ownerCtx)
      .ok,
    false,
  )
  const stocked = rt.executeCommand(
    'clockwork-vendor',
    { action: 'stock', itemName: 'Looking Glass Rifle', quantity: 1, unitPriceGold: 120 },
    ownerCtx,
  )
  assert.equal(stocked.ok, true)
  assert.equal(owner.inventory.some(i => i.name === 'Looking Glass Rifle'), false)
  const listingId = (stocked.ok ? (stocked.result.listing as { listingId: string }).listingId : '')
  const bought = rt.executeCommand(
    'clockwork-vendor',
    { action: 'buy', vendorId: 'vendor:0', listingId, quantity: 1 },
    buyerCtx,
  )
  assert.equal(bought.ok, true)
  assert.equal(buyer.gold, 80)

  const collected = rt.executeCommand('clockwork-vendor', { action: 'collect', vendorId: 'vendor:0' }, ownerCtx)
  assert.equal(collected.ok, true)
  assert.equal(owner.gold, 220)

  // 4. Regional Magick/Industrial Polarity + Dynamic Tarantian + Live DM Broadcast
  // Non-host player cannot trigger direct polarity shift
  assert.equal(rt.executeCommand('shift-regional-polarity', { regionName: 'Tarant', delta: -40 }, buyerCtx).ok, false)
  const pol = rt.executeCommand('shift-regional-polarity', { regionName: 'Tarant', delta: -40 }, ownerCtx)
  assert.equal(pol.ok, true)
  const pages = pol.ok ? (pol.result.newspaperPages as string[]) : []
  assert.equal(pages.length, 2)
  assert.equal(pages[0]?.includes('THE TARANTIAN — PERSISTENT WORLD EDITION'), true)

  const dmSpeak = rt.executeCommand(
    'dm-command',
    { action: 'npc-speak', npcName: 'Nasrudin', text: 'The Wheel turns once more.' },
    ownerCtx,
  )
  assert.equal(dmSpeak.ok, true)
  assert.equal(rt.snapshotFor('1', 'Tarant').dmBroadcast?.npcName, 'Nasrudin')

  const cp = rt.toCheckpoint()
  const restored = new api.GameplayRuntime(new api.ActorSessionStateStore(), true)
  restored.fromCheckpoint(cp)
  assert.equal(restored._clockworkVendors.has('vendor:0'), true)
  assert.equal(restored._regionalPolarities.get('tarant')?.dominantFaction, 'industrial-council')
})





