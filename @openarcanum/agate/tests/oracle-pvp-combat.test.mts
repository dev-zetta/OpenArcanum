// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_MULTIPLAYER_HOST_RULES,
  MultiplayerPartyLedger,
  computeVicinityPartyXpSplit,
  evaluateFriendlyFireSplash,
  evaluateMultiplayerCombatModeSwitch,
  evaluateMultiplayerSpellTarget,
  evaluatePvpDirectAttack,
  sanitizeMultiplayerHostRules,
} from '../src/shared/character/MultiplayerPvpRules.ts'

describe('Oracle Arcanum 1.0.7.4 Multiplayer PvP, Party, Friendly Fire & Vicinity XP Rules', () => {
  it('enforces single-party membership on Join and dissolves singleton parties on Disband', () => {
    const parties = new MultiplayerPartyLedger()
    const j1 = parties.joinParty('p1', 'p2')
    assert.equal(j1.ok, true)
    assert.deepEqual(parties.partyMembersFor('p1'), ['p1', 'p2'])
    assert.equal(parties.areInSameParty('p1', 'p2'), true)

    // p3 invites p2 -> p2 leaves p1's party (Manual p. 112: max 1 party at a time), dissolving p1's 1-person party
    const j2 = parties.joinParty('p3', 'p2')
    assert.equal(j2.ok, true)
    assert.equal(parties.areInSameParty('p1', 'p2'), false)
    assert.equal(parties.areInSameParty('p3', 'p2'), true)
    assert.deepEqual(parties.partyMembersFor('p1'), ['p1'])

    const d = parties.disbandMember('p3', 'p2')
    assert.equal(d.ok, true)
    assert.equal(parties.areInSameParty('p3', 'p2'), false)
  })

  it('gates direct PvP attacks on allowPlayerKilling and blocks party teammates outside Free-for-All', () => {
    const coopNoPk = DEFAULT_MULTIPLAYER_HOST_RULES
    const blockedHost = evaluatePvpDirectAttack({
      attackerId: 'p1',
      targetId: 'p2',
      attackerAlive: true,
      targetAlive: true,
      sameParty: false,
      hostRules: coopNoPk,
      rawDamage: 20,
      roll0to99: 15,
    })
    assert.equal(blockedHost.allowed, false)
    assert.equal(blockedHost.code, 'PVP_DISABLED_BY_HOST')

    const coopPkEnabled = sanitizeMultiplayerHostRules(coopNoPk, { allowPlayerKilling: true })
    const blockedTeammate = evaluatePvpDirectAttack({
      attackerId: 'p1',
      targetId: 'p2',
      attackerAlive: true,
      targetAlive: true,
      sameParty: true,
      hostRules: coopPkEnabled,
      rawDamage: 20,
      roll0to99: 15,
    })
    assert.equal(blockedTeammate.allowed, false)
    assert.equal(blockedTeammate.code, 'SAME_PARTY_NO_PVP')

    const allowedRival = evaluatePvpDirectAttack({
      attackerId: 'p1',
      targetId: 'p3',
      attackerAlive: true,
      targetAlive: true,
      sameParty: false,
      hostRules: coopPkEnabled,
      rawDamage: 20,
      targetResistancePct: 25,
      roll0to99: 20,
    })
    assert.equal(allowedRival.allowed, true)
    assert.equal(allowedRival.hit, true)
    assert.equal(allowedRival.finalHpDamage, 15)

    // Free-for-All automatically enables Player Killing and permits attacking anyone
    const ffaRules = sanitizeMultiplayerHostRules(coopNoPk, { gameType: 'free-for-all' })
    assert.equal(ffaRules.allowPlayerKilling, true)
    const ffaHit = evaluatePvpDirectAttack({
      attackerId: 'p1',
      targetId: 'p2',
      attackerAlive: true,
      targetAlive: true,
      sameParty: true,
      hostRules: ffaRules,
      rawDamage: 18,
      roll0to99: 25,
    })
    assert.equal(ffaHit.allowed, true)
    assert.equal(ffaHit.hit, true)
  })

  it('applies Friendly Fire splash to party teammates ONLY when friendlyFireDamage is enabled', () => {
    const noFf = sanitizeMultiplayerHostRules(DEFAULT_MULTIPLAYER_HOST_RULES, {
      allowPlayerKilling: true,
      friendlyFireDamage: false,
    })
    assert.equal(
      evaluateFriendlyFireSplash({
        attackerId: 'p1',
        targetId: 'p2',
        sameParty: true,
        hostRules: noFf,
        rawSplashDamage: 24,
      }).affectsTarget,
      false,
    )

    const withFf = sanitizeMultiplayerHostRules(noFf, { friendlyFireDamage: true })
    const splash = evaluateFriendlyFireSplash({
      attackerId: 'p1',
      targetId: 'p2',
      sameParty: true,
      hostRules: withFf,
      rawSplashDamage: 24,
      targetResistancePct: 50,
    })
    assert.equal(splash.affectsTarget, true)
    assert.equal(splash.finalDamage, 12)
  })

  it('enforces multiplayer mind-control spell immunities while allowing ally healing/resurrection', () => {
    const pkRules = sanitizeMultiplayerHostRules(DEFAULT_MULTIPLAYER_HOST_RULES, { allowPlayerKilling: true })
    const charmRes = evaluateMultiplayerSpellTarget({
      spellName: 'Dominate Will',
      effectCategory: 'control',
      multiplayerPlayerTargetAllowed: false,
      casterId: 'p1',
      targetId: 'p2',
      sameParty: false,
      hostRules: pkRules,
    })
    assert.equal(charmRes.allowed, false)
    assert.equal(charmRes.code, 'PLAYER_IMMUNE_MIND_CONTROL')

    const healRes = evaluateMultiplayerSpellTarget({
      spellName: 'Major Healing',
      effectCategory: 'heal',
      multiplayerPlayerTargetAllowed: true,
      casterId: 'p1',
      targetId: 'p2',
      sameParty: true,
      hostRules: DEFAULT_MULTIPLAYER_HOST_RULES,
    })
    assert.equal(healRes.allowed, true)
  })

  it('divides party XP equally among living party members in vicinity (Manual p. 112: 1000 / 4 = 250 each)', () => {
    const awards = computeVicinityPartyXpSplit({
      totalXp: 1000,
      earnerActorId: 'p1',
      earnerMapId: 'Shrouded Hills',
      earnerLocation: [100, 100],
      partyMemberIds: ['p1', 'p2', 'p3', 'p4', 'p5-far'],
      actorPoses: [
        { actorId: 'p1', mapId: 'Shrouded Hills', location: [100, 100], alive: true },
        { actorId: 'p2', mapId: 'Shrouded Hills', location: [105, 108], alive: true },
        { actorId: 'p3', mapId: 'Shrouded Hills', location: [118, 110], alive: true },
        { actorId: 'p4', mapId: 'Shrouded Hills', location: [92, 95], alive: true },
        { actorId: 'p5-far', mapId: 'Shrouded Hills', location: [200, 200], alive: true },
        { actorId: 'stranger', mapId: 'Shrouded Hills', location: [101, 101], alive: true },
      ],
    })
    assert.deepEqual(awards, {
      p1: 250,
      p2: 250,
      p3: 250,
      p4: 250,
    })
  })

  it('locks combat to Real-Time when realtimeOnly host rule is active with >1 connected players', () => {
    const rtRules = sanitizeMultiplayerHostRules(DEFAULT_MULTIPLAYER_HOST_RULES, { realtimeOnly: true })
    assert.equal(evaluateMultiplayerCombatModeSwitch('turn-based', 2, rtRules).allowed, false)
    assert.equal(evaluateMultiplayerCombatModeSwitch('turn-based', 1, rtRules).allowed, true)
    assert.equal(evaluateMultiplayerCombatModeSwitch('realtime', 4, rtRules).allowed, true)
  })
})
