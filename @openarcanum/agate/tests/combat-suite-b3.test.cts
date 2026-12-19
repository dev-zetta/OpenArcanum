// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src/server/combat')

let TurnScheduler: typeof import('../dist-types/server/combat/TurnBasedCombatScheduler').default
let rangedMod: typeof import('../dist-types/server/combat/RangedAndDurabilityCombat')
let critMod: typeof import('../dist-types/server/combat/CalledShotsCriticalsAndDeath')
let partyMod: typeof import('../dist-types/server/combat/PartyCombatAndAiCoordinator')

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { default as TurnScheduler } from './TurnBasedCombatScheduler.ts';
        export * as rangedMod from './RangedAndDurabilityCombat.ts';
        export * as critMod from './CalledShotsCriticalsAndDeath.ts';
        export * as partyMod from './PartyCombatAndAiCoordinator.ts';
      `,
      resolveDir: source,
      sourcefile: 'combat-suite-b3-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'combat-suite-b3-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'combat-suite-b3-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  TurnScheduler = compiled.exports.TurnScheduler
  rangedMod = compiled.exports.rangedMod
  critMod = compiled.exports.critMod
  partyMod = compiled.exports.partyMod
})

test('TurnBasedCombatScheduler enforces initiative, AP spend, fatigue overreach, fast-TB parity and co-op turn timeout', () => {
  const tb = new TurnScheduler({ initialMode: 'turn-based', allowTurnBased: true, turnTimeoutMs: 15_000 })
  const ftb = new TurnScheduler({ initialMode: 'fast-turn-based', allowTurnBased: true, turnTimeoutMs: 15_000 })
  const roster = [
    { actorId: '0', speed: 8, dexterity: 10, isPlayer: true, fatigue: 5, maxFatigue: 20 },
    { actorId: 'pc-2', speed: 12, dexterity: 14, isPlayer: true, fatigue: 10, maxFatigue: 20 },
    { actorId: 'npc-1', speed: 6, dexterity: 8, isPlayer: false, fatigue: 15, maxFatigue: 15 },
  ]
  tb.startEncounter(roster, 1000)
  ftb.startEncounter(roster, 1000)

  // Highest speed acts first identically in TB and Fast-TB.
  assert.equal(tb.activeActor()?.actorId, 'pc-2')
  assert.equal(ftb.activeActor()?.actorId, 'pc-2')
  assert.throws(() => tb.spendAction('0', 2), { code: 'NOT_YOUR_TURN' })

  // Spend 10 AP then overreach 4 AP into fatigue (2 AP left + 2 fatigue).
  const first = tb.spendAction('pc-2', 10)
  assert.equal(first.remainingAp, 2)
  assert.equal(first.fatigueOverreach, 0)
  const over = tb.spendAction('pc-2', 4)
  assert.equal(over.apSpent, 2)
  assert.equal(over.fatigueOverreach, 2)
  assert.equal(over.remainingFatigue, 8)
  assert.equal(over.collapsedUnconscious, false)

  // Fast-TB produces identical authoritative numbers.
  ftb.spendAction('pc-2', 10)
  assert.deepEqual(ftb.spendAction('pc-2', 4), over)

  // Timeout auto-advances idle multiplayer turn.
  assert.equal(tb.tickTimeout(10_000), false)
  assert.equal(tb.tickTimeout(17_000), true)
  assert.equal(tb.activeActor()?.actorId, '0')

  // Exhausting fatigue via overreach collapses actor unconscious.
  const collapse = tb.spendAction('0', 13) // 8 AP + 5 fatigue -> 0 fatigue
  assert.equal(collapse.collapsedUnconscious, true)
  tb.endTurn('0', 18_000)
  assert.equal(tb.activeActor()?.actorId, 'npc-1')

  // Host policy can disable turn-based mode in co-op.
  assert.throws(() => new TurnScheduler({ initialMode: 'turn-based', allowTurnBased: false }), {
    code: 'TURN_BASED_DISABLED',
  })
})

test('Ranged combat evaluates bow/firearm/thrown perks, ammo, breakage and Master Repair zero-loss', () => {
  const bow = {
    itemId: 'bow-1',
    kind: 'bow' as const,
    maxRangeTiles: 12,
    ammoPerShot: 1,
    ammoType: 'arrows' as const,
    minDamage: 4,
    maxDamage: 12,
    apCost: 4,
  }
  // Expert bow fires 2 arrows/shot and needs 2 arrows.
  const expertBow = rangedMod.evaluateRangedAttack(bow, {
    baseHitChance: 70,
    distanceTiles: 8,
    lightLevel: 100,
    targetInCover: false,
    trainingTier: 2,
    ammoAvailable: 10,
    weaponBroken: false,
  })
  assert.equal(expertBow.allowed, true)
  assert.equal(expertBow.projectilesFired, 2)
  assert.equal(expertBow.ammoConsumed, 2)

  // Master bow eliminates range penalty.
  const masterBow = rangedMod.evaluateRangedAttack(bow, {
    baseHitChance: 70,
    distanceTiles: 12,
    lightLevel: 100,
    targetInCover: false,
    trainingTier: 3,
    ammoAvailable: 10,
    weaponBroken: false,
  })
  assert.equal(masterBow.effectiveHitChance, 70)

  // Broken weapon rejected; Master Repair restores full maxCondition without loss.
  let dur = { itemId: 'bow-1', condition: 50, maxCondition: 50, broken: false }
  dur = rangedMod.applyItemWear(dur, 50)
  assert.equal(dur.broken, true)
  assert.equal(
    rangedMod.evaluateRangedAttack(bow, {
      baseHitChance: 70,
      distanceTiles: 4,
      lightLevel: 100,
      targetInCover: false,
      trainingTier: 0,
      ammoAvailable: 10,
      weaponBroken: dur.broken,
    }).code,
    'WEAPON_BROKEN',
  )

  const untrainedRepair = rangedMod.repairItemDurability(dur, 0, 0)
  assert.ok(untrainedRepair.maxCondition < 50 && !untrainedRepair.broken)
  const masterRepair = rangedMod.repairItemDurability(dur, 20, 3)
  assert.equal(masterRepair.maxCondition, 50)
  assert.equal(masterRepair.condition, 50)
})

test('Called shots, criticals, poison, medical healing and multiplayer resurrection obey rules', () => {
  assert.equal(critMod.calledShotHitPenalty('head', false), 30)
  assert.equal(critMod.calledShotHitPenalty('head', true), 0)
  assert.equal(critMod.resolveCriticalSuccess('leg', 75).effect, 'knockdown')
  assert.equal(critMod.resolveCriticalFailure(90, false).effect, 'weapon-break')
  assert.equal(critMod.resolveCriticalFailure(90, true).effect, 'none')

  let vitals = {
    actorId: 'pc-2',
    hp: 5,
    maxHp: 40,
    fatigue: 20,
    maxFatigue: 40,
    poisonLevel: 30,
    alive: true,
    conscious: true,
  }
  vitals = critMod.tickPoison(vitals) // 3 damage -> hp 2
  assert.equal(vitals.hp, 2)
  const healed = critMod.applyMedicalHeal(vitals, 12, 2)
  assert.equal(healed.curesScars, true)
  assert.ok(healed.vitals.hp > 2)

  const dead = { ...vitals, hp: 0, alive: false, conscious: false }
  assert.throws(() => critMod.applyMedicalHeal(dead, 20, 3), { code: 'TARGET_DEAD' })
  const revived = critMod.resurrectActor(dead, 'spell:resurrect')
  assert.equal(revived.alive, true)
  assert.equal(revived.hp, 20)
})

test('Multi-player proximity XP, follower orders/delegation/skill substitution and NPC combat AI work across actors', () => {
  const xp = partyMod.distributeCombatXp(
    100,
    'Town',
    [10, 10],
    [
      { actorId: '0', mapId: 'Town', location: [12, 12], alive: true },
      { actorId: 'pc-2', mapId: 'Town', location: [25, 10], alive: true }, // within 20 tiles
      { actorId: 'pc-3', mapId: 'Town', location: [80, 80], alive: true }, // too far
      { actorId: 'pc-4', mapId: 'Temple', location: [10, 10], alive: true }, // different map
    ],
  )
  assert.deepEqual(xp, { '0': 50, 'pc-2': 50 })

  const sogg = {
    followerId: 'npc:sogg',
    ownerActorId: '0',
    delegatedToActorId: null as string | null,
    skills: { 'pick-locks': 14 },
    order: 'follow' as const,
    orderTargetId: null,
    orderLocation: null,
  }
  assert.throws(() => partyMod.issueFollowerOrder(sogg, 'pc-2', 'wait'), { code: 'FORBIDDEN_FOLLOWER_ORDER' })
  const ordered = partyMod.issueFollowerOrder(sogg, '0', 'attack', { targetId: 'npc:lukan' })
  assert.equal(ordered.order, 'attack')
  assert.equal(ordered.orderTargetId, 'npc:lukan')

  const sub = partyMod.resolvePartySkillSubstitution('pick-locks', '0', 4, [sogg])
  assert.equal(sub.substituted, true)
  assert.equal(sub.performerActorId, 'npc:sogg')
  assert.equal(sub.effectiveRank, 14)

  // NPC AI flees when below threshold, shoots ranged when in range, approaches otherwise.
  assert.equal(
    partyMod.decideNpcCombatAction({
      hp: 4,
      maxHp: 40,
      fleeHealthPercent: 15,
      preferredRangeTiles: 8,
      hasAmmo: true,
      visibleHostiles: [{ actorId: '0', distanceTiles: 5, alive: true }],
    }).action,
    'flee',
  )
  assert.equal(
    partyMod.decideNpcCombatAction({
      hp: 30,
      maxHp: 40,
      fleeHealthPercent: 15,
      preferredRangeTiles: 8,
      hasAmmo: true,
      visibleHostiles: [{ actorId: '0', distanceTiles: 6, alive: true }],
    }).action,
    'attack-ranged',
  )
})
