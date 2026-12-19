// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')

let GeneralNpcAiAndTravelCoordinator: typeof import('../dist-types/server/ai/GeneralNpcAiAndTravelCoordinator').default
let ARCANUM_FAST_TRAVEL_ROUTES: typeof import('../dist-types/server/ai/GeneralNpcAiAndTravelCoordinator').ARCANUM_FAST_TRAVEL_ROUTES

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { default, ARCANUM_FAST_TRAVEL_ROUTES } from './server/ai/GeneralNpcAiAndTravelCoordinator.ts';
      `,
      resolveDir: source,
      sourcefile: 'general-npc-ai-campaign-c5-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const ModCtor = Module as unknown as {
    new (
      id: string,
    ): {
      filename: string
      paths: string[]
      _compile(code: string, filename: string): void
      exports: Record<string, unknown>
    }
    _nodeModulePaths(from: string): string[]
  }
  const mod = new ModCtor(path.join(root, 'local-tmp/general-npc-ai-campaign-c5.cjs'))
  mod.filename = path.join(root, 'local-tmp/general-npc-ai-campaign-c5.cjs')
  mod.paths = ModCtor._nodeModulePaths(root)
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  GeneralNpcAiAndTravelCoordinator = mod.exports.default as typeof GeneralNpcAiAndTravelCoordinator
  ARCANUM_FAST_TRAVEL_ROUTES = mod.exports.ARCANUM_FAST_TRAVEL_ROUTES as typeof ARCANUM_FAST_TRAVEL_ROUTES
})

test('GeneralNpcAiAndTravelCoordinator handles arbitrary NPC agendas, stealth aggro, death/proximity XP, atomic corpse loot, and fast travel', () => {
  const ai = new GeneralNpcAiAndTravelCoordinator()
  ai.registerNpc({
    npcId: 'shrouded-blacksmith',
    name: 'Lloyd Gurloes',
    mapId: 'Arcanum1-024-fixed',
    location: [1410, 1317],
    dayStandpoint: [1410, 1317],
    nightStandpoint: [1414, 1322],
    isShopkeeper: true,
    openHour: 8,
    closeHour: 20,
    sightRangeTiles: 15,
    hasRangedWeapon: false,
    fleeHpRatio: 0.2,
    xpReward: 120,
    hostile: false,
    maxHp: 60,
    loot: [{ itemId: 'smithy-key', name: 'Smithy Key' }],
  })
  ai.registerNpc({
    npcId: 'void-kerghan',
    name: 'Kerghan the Terrible',
    mapId: 'Void',
    location: [100, 100],
    dayStandpoint: [100, 100],
    nightStandpoint: [100, 100],
    isShopkeeper: false,
    openHour: 0,
    closeHour: 24,
    sightRangeTiles: 20,
    hasRangedWeapon: true,
    fleeHpRatio: 0.0,
    xpReward: 5000,
    hostile: true,
    maxHp: 300,
    loot: [{ itemId: 'vendigroth-device', name: 'Vendigroth Device' }],
  })

  // Nighttime moves shopkeeper to night standpoint & closes shop
  const nightTick = ai.tickAgenda(22, [
    { actorId: '0', mapId: 'Arcanum1-024-fixed', location: [1412, 1317], alive: true },
  ])
  const smithAction = nightTick.find(a => a.npcId === 'shrouded-blacksmith')
  assert.equal(smithAction?.kind, 'standpoint')
  assert.equal(smithAction?.shopOpen, false)

  // Prowling player avoids hostile Void aggro; visible player triggers ranged combat decision
  const stealthVoid = ai.tickAgenda(12, [
    { actorId: '0', mapId: 'Void', location: [108, 100], alive: true, prowling: true },
  ])
  assert.equal(stealthVoid.find(a => a.npcId === 'void-kerghan')?.kind, 'idle')

  const visibleVoid = ai.tickAgenda(12, [
    { actorId: '0', mapId: 'Void', location: [108, 100], alive: true, prowling: false },
    { actorId: 'player-2', mapId: 'Void', location: [106, 102], alive: true, prowling: false },
  ])
  assert.equal(visibleVoid.find(a => a.npcId === 'void-kerghan')?.kind, 'attack-ranged')

  // Defeating arbitrary NPC grants 20-tile proximity XP to both co-op players and unlocks atomic once-only corpse loot
  const kill = ai.damageNpc('void-kerghan', 300, [
    { actorId: '0', mapId: 'Void', location: [108, 100], alive: true },
    { actorId: 'player-2', mapId: 'Void', location: [106, 102], alive: true },
  ])
  assert.equal(kill.killedNow, true)
  assert.equal(kill.xpAwards['0'], 2500)
  assert.equal(kill.xpAwards['player-2'], 2500)

  const looted = ai.lootCorpse('void-kerghan', 'vendigroth-device')
  assert.equal(looted.itemId, 'vendigroth-device')
  assert.throws(() => ai.lootCorpse('void-kerghan', 'vendigroth-device'))

  // Train & Ship fast travel routes
  assert.ok(ARCANUM_FAST_TRAVEL_ROUTES.length >= 8)
  const ticket = ai.bookFastTravel('train:tarant-black-root', 120)
  assert.equal(ticket.remainingGold, 70)
  assert.throws(() => ai.bookFastTravel('ship:black-root-isle-of-despair', 50))
  assert.equal(ai.selectRandomEncounter('mountains').id, 'enc:automaton')
})
