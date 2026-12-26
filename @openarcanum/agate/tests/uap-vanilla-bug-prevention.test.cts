// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const srcRoot = path.join(root, '@openarcanum/agate/src')

let neutralStats: typeof import('../dist-types/shared/character/NeutralStats')
let hostPolicy: typeof import('../dist-types/server/authority/DedicatedHostPolicy')
let partyMod: typeof import('../dist-types/server/combat/PartyCombatAndAiCoordinator')
let magicMod: typeof import('../dist-types/shared/magic/MagickCollegesMatrix')
let GeneralNpcAiAndTravelCoordinator: typeof import('../dist-types/server/ai/GeneralNpcAiAndTravelCoordinator').default
let ActorSessionStateStore: typeof import('../dist-types/server/authority/ActorSessionStateStore').ActorSessionStateStore

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export * as neutralStats from './shared/character/NeutralStats.ts';
        export * as hostPolicy from './server/authority/DedicatedHostPolicy.ts';
        export * as partyMod from './server/combat/PartyCombatAndAiCoordinator.ts';
        export * as magicMod from './shared/magic/MagickCollegesMatrix.ts';
        export { default as GeneralNpcAiAndTravelCoordinator } from './server/ai/GeneralNpcAiAndTravelCoordinator.ts';
        export { ActorSessionStateStore } from './server/authority/ActorSessionStateStore.ts';
      `,
      resolveDir: srcRoot,
      sourcefile: 'uap-vanilla-bug-prevention-entry.ts',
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
  const compiled = new ModCtor(path.join(root, 'local-tmp/uap-vanilla-bug-prevention.cjs'))
  compiled.filename = path.join(root, 'local-tmp/uap-vanilla-bug-prevention.cjs')
  compiled.paths = ModCtor._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  neutralStats = compiled.exports.neutralStats as typeof neutralStats
  hostPolicy = compiled.exports.hostPolicy as typeof hostPolicy
  partyMod = compiled.exports.partyMod as typeof partyMod
  magicMod = compiled.exports.magicMod as typeof magicMod
  GeneralNpcAiAndTravelCoordinator = compiled.exports
    .GeneralNpcAiAndTravelCoordinator as typeof GeneralNpcAiAndTravelCoordinator
  ActorSessionStateStore = compiled.exports.ActorSessionStateStore as typeof ActorSessionStateStore
})

test('Vanilla bug prevention: UAP level cap toggle preserves vanilla 50 default and supports optional 100 cap', () => {
  const attrs = {
    strength: 10,
    dexterity: 10,
    constitution: 10,
    beauty: 10,
    intelligence: 10,
    perception: 10,
    willpower: 10,
    charisma: 10,
  }
  assert.equal(neutralStats.VANILLA_MAX_LEVEL, 50)
  assert.equal(neutralStats.UAP_MAX_LEVEL, 100)
  assert.throws(() => neutralStats.deriveNeutralStats(attrs, 51))
  const lvl100 = neutralStats.deriveNeutralStats(attrs, 100, neutralStats.UAP_MAX_LEVEL)
  assert.equal(lvl100.maxHealth, 10 + 2 * (10 + 100) + 4)
  assert.equal(lvl100.maxFatigue, 2 * (100 + 10) + 10 + 4)
  assert.throws(() => neutralStats.deriveNeutralStats(attrs, 101, 100))
})

test('Vanilla bug prevention: DedicatedHostPolicy defaults friendlyFire=false and supports UAP QoL toggles', () => {
  const defaults = hostPolicy.createDedicatedHostPolicy()
  assert.equal(defaults.friendlyFire, false)
  assert.equal(defaults.maxLevel, 50)
  assert.equal(defaults.noXpPerHit, false)
  assert.equal(defaults.masterEducator, false)
  assert.equal(defaults.manualFollowerLeveling, false)

  const uap = hostPolicy.createDedicatedHostPolicy({
    maxLevel: 100,
    noXpPerHit: true,
    masterEducator: true,
    manualFollowerLeveling: true,
  })
  assert.equal(uap.maxLevel, 100)
  assert.equal(uap.noXpPerHit, true)
  assert.equal(uap.masterEducator, true)
  assert.equal(uap.manualFollowerLeveling, true)
  assert.throws(() => hostPolicy.createDedicatedHostPolicy({ maxLevel: 101 }))
  assert.throws(() => hostPolicy.createDedicatedHostPolicy({ maxLevel: 49 }))
})

test('Vanilla bug prevention: Follower attack vs walk, equipment lock, manual leveling, Master Educator, and non-leaking party crafting', () => {
  const follower: import('../dist-types/server/combat/PartyCombatAndAiCoordinator').OwnedFollowerRecord = {
    followerId: 'magnus',
    ownerActorId: 'pc-1',
    delegatedToActorId: null,
    skills: { repair: 4 },
    knownSchematics: ['balanced-sword', 'pyrotechnic-axe'],
    order: 'follow',
    orderTargetId: null,
    orderLocation: null,
  }

  // UAP fix: attack order must set orderTargetId and never silently turn into walk-to
  assert.throws(() => partyMod.issueFollowerOrder(follower, 'pc-1', 'attack'))
  const attacking = partyMod.issueFollowerOrder(follower, 'pc-1', 'attack', { targetId: 'ogre-1' })
  assert.equal(attacking.order, 'attack')
  assert.equal(attacking.orderTargetId, 'ogre-1')
  assert.equal(attacking.orderLocation, null)

  // Follower equipment lock stops unwanted autonomous gear swaps
  assert.equal(partyMod.shouldFollowerAutoEquip(follower), true)
  const locked = partyMod.setFollowerEquipmentLock(follower, 'pc-1', true)
  assert.equal(partyMod.shouldFollowerAutoEquip(locked), false)
  assert.throws(() => partyMod.setFollowerEquipmentLock(follower, 'stranger', true))

  // Manual follower leveling toggle
  const manual = partyMod.setFollowerManualLeveling(locked, 'pc-1', true)
  assert.equal(manual.manualLeveling, true)

  // UAP party schematic crafting: accesses follower schematic WITHOUT leaking into playerSchematics
  const playerSchematics = ['healing-salve']
  const access = partyMod.resolvePartySchematicAccess('pyrotechnic-axe', 'pc-1', playerSchematics, [manual])
  assert.equal(access.crafterActorId, 'magnus')
  assert.equal(access.viaFollower, true)
  assert.deepEqual(playerSchematics, ['healing-salve'])

  // UAP 2.0.2 Master Educator global training rank resolution
  assert.equal(partyMod.resolveMasterEducatorTrainingRank(3, 5, false), 0)
  assert.equal(partyMod.resolveMasterEducatorTrainingRank(3, 5, true), 3)
  assert.equal(partyMod.resolveMasterEducatorTrainingRank(3, 3, true), 2)
  assert.equal(partyMod.resolveMasterEducatorTrainingRank(3, 1, true), 1)
  assert.equal(partyMod.resolveMasterEducatorTrainingRank(3, 0, true), 0)
})

test('Vanilla bug prevention: Maintained spells cannot orphan on cancel or incapacitation (Reflection/Dweomer guard)', () => {
  const engine = new magicMod.default()
  const buff = magicMod.ALL_COLLEGE_SPELLS.find(s => s.maintained)
  assert.ok(buff, 'Expected at least one maintained spell in MagickCollegesMatrix')

  const castRes = engine.castSpell({
    casterActorId: 'pc-1',
    spellId: buff!.spellId,
    casterIntelligence: 16,
    casterWillpower: 16,
    casterFatigue: 50,
    casterAptitude: 50,
    targetId: 'pc-1',
    targetIsHumanPlayer: false,
    viaScroll: true,
    roll0to99: 99,
  })
  assert.equal(castRes.succeeded, true)
  assert.ok(castRes.maintainedInstanceId)
  assert.equal(engine.maintainedSpells('pc-1').length, 1)

  // Canceling removes the maintained spell cleanly; double-cancel is safe/false
  assert.equal(engine.cancelMaintained('pc-1', castRes.maintainedInstanceId!), true)
  assert.equal(engine.maintainedSpells('pc-1').length, 0)
  assert.equal(engine.cancelMaintained('pc-1', castRes.maintainedInstanceId!), false)

  // Incapacitation drops all maintained spells immediately
  const cast2 = engine.castSpell({
    casterActorId: 'pc-1',
    spellId: buff!.spellId,
    casterIntelligence: 16,
    casterWillpower: 16,
    casterFatigue: 50,
    casterAptitude: 50,
    targetId: 'pc-1',
    targetIsHumanPlayer: false,
    viaScroll: true,
    roll0to99: 99,
  })
  assert.equal(cast2.succeeded, true)
  assert.equal(engine.dropAllMaintained('pc-1'), 1)
  assert.equal(engine.maintainedSpells('pc-1').length, 0)
})

test('Vanilla bug prevention: Hostile NPC AI ignores prowling players during aggro scans', () => {
  const ai = new GeneralNpcAiAndTravelCoordinator()
  ai.registerNpc({
    npcId: 'bandit-1',
    name: 'Bandit',
    mapId: 'shrouded-hills',
    location: [10, 10],
    dayStandpoint: [10, 10],
    nightStandpoint: [10, 10],
    hp: 30,
    maxHp: 30,
    alive: true,
    hostile: true,
    isShopkeeper: false,
    openHour: 7,
    closeHour: 20,
    sightRangeTiles: 12,
    hasRangedWeapon: false,
    fleeHpRatio: 0.1,
    xpReward: 25,
    loot: [],
  })

  const whileProwling = ai.tickAgenda(12, [
    { actorId: 'pc-1', mapId: 'shrouded-hills', location: [12, 10], alive: true, prowling: true },
  ])
  assert.equal(whileProwling[0]?.kind, 'idle')

  const whenVisible = ai.tickAgenda(12, [
    { actorId: 'pc-1', mapId: 'shrouded-hills', location: [12, 10], alive: true, prowling: false },
  ])
  assert.equal(whenVisible[0]?.kind, 'move-closer')
  assert.equal(whenVisible[0]?.targetActorId, 'pc-1')
})

test('Vanilla bug prevention: ActorSessionStateStore preserves Fate deed idempotency across checkpoint restore', () => {
  const store = new ActorSessionStateStore()
  const rec = store.ensureActor('pc-1')
  rec.fatePoints = 1
  rec.awardedFateDeeds.push('bates-factory-sabotage')
  const snap = store.toCheckpoint()

  const restored = new ActorSessionStateStore()
  restored.fromCheckpoint(snap)
  const after = restored.get('pc-1')
  assert.ok(after)
  assert.equal(after!.fatePoints, 1)
  assert.deepEqual(after!.awardedFateDeeds, ['bates-factory-sabotage'])
})
