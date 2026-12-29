// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle & Ghidra-validated Arcanum 1.0.7.4 Multiplayer Host Rules, PvP Combat,
 * Friendly Fire, Broadcast Party Formation (`Join` / `Disband`), and Equal Vicinity XP Split.
 *
 * Verified against:
 * - Live Wine Oracle `Arcanum.exe 1.0.7.4` Network Multiplayer HUB (`0x581700` / `0x583200`)
 * - Ghidra `mpPacketType*` handlers (`0x0049de21..0x0049fee2`)
 * - Retail `Arcanum Players Guide` pp. 75, 107 (Figure 5-5), 111–113.
 */

export type ServerRulesPreset = 'enhanced' | 'vanilla-1074' | 'persistent-world'

export interface ServerRulesetPolicy {
  readonly rulesPreset: ServerRulesPreset
  readonly enhancedTechScaling: boolean
  readonly followerGambits: boolean
  readonly directTurnFollowerControl: boolean
  readonly craftFromParty: boolean
  readonly tacticalSlowMoAndAutoPause: boolean
  readonly localizedCombatBubbles: boolean
  readonly coopDialogueSpecialistAssist: boolean
  readonly allowPlayerVendors: boolean
  readonly allowLiveDm: boolean
}

export const SERVER_RULESET_ENHANCED: ServerRulesetPolicy = Object.freeze({
  rulesPreset: 'enhanced',
  enhancedTechScaling: true,
  followerGambits: true,
  directTurnFollowerControl: true,
  craftFromParty: true,
  tacticalSlowMoAndAutoPause: true,
  localizedCombatBubbles: true,
  coopDialogueSpecialistAssist: true,
  allowPlayerVendors: true,
  allowLiveDm: true,
})

export const SERVER_RULESET_VANILLA_1074: ServerRulesetPolicy = Object.freeze({
  rulesPreset: 'vanilla-1074',
  enhancedTechScaling: false,
  followerGambits: false,
  directTurnFollowerControl: false,
  craftFromParty: false,
  tacticalSlowMoAndAutoPause: false,
  localizedCombatBubbles: false,
  coopDialogueSpecialistAssist: false,
  allowPlayerVendors: false,
  allowLiveDm: false,
})

export const SERVER_RULESET_PERSISTENT_WORLD: ServerRulesetPolicy = Object.freeze({
  rulesPreset: 'persistent-world',
  enhancedTechScaling: true,
  followerGambits: true,
  directTurnFollowerControl: true,
  craftFromParty: true,
  tacticalSlowMoAndAutoPause: false,
  localizedCombatBubbles: true,
  coopDialogueSpecialistAssist: true,
  allowPlayerVendors: true,
  allowLiveDm: true,
})

export function presetToServerRulesetPolicy(preset: ServerRulesPreset): ServerRulesetPolicy {
  if (preset === 'vanilla-1074') return SERVER_RULESET_VANILLA_1074
  if (preset === 'persistent-world') return SERVER_RULESET_PERSISTENT_WORLD
  return SERVER_RULESET_ENHANCED
}

export function resolveServerRulesetPolicy(
  patch?: Partial<ServerRulesetPolicy> | ServerRulesPreset | null,
  prev: ServerRulesetPolicy = SERVER_RULESET_ENHANCED,
): ServerRulesetPolicy {
  if (!patch) return prev
  if (typeof patch === 'string') {
    if (patch === 'vanilla-1074' || patch === 'persistent-world' || patch === 'enhanced') {
      return presetToServerRulesetPolicy(patch)
    }
    return prev
  }
  const nextPreset: ServerRulesPreset =
    patch.rulesPreset === 'vanilla-1074' ||
    patch.rulesPreset === 'persistent-world' ||
    patch.rulesPreset === 'enhanced'
      ? patch.rulesPreset
      : prev.rulesPreset
  const base = patch.rulesPreset ? presetToServerRulesetPolicy(nextPreset) : prev

  return Object.freeze({
    rulesPreset: nextPreset,
    enhancedTechScaling:
      typeof patch.enhancedTechScaling === 'boolean' ? patch.enhancedTechScaling : base.enhancedTechScaling,
    followerGambits: typeof patch.followerGambits === 'boolean' ? patch.followerGambits : base.followerGambits,
    directTurnFollowerControl:
      typeof patch.directTurnFollowerControl === 'boolean'
        ? patch.directTurnFollowerControl
        : base.directTurnFollowerControl,
    craftFromParty: typeof patch.craftFromParty === 'boolean' ? patch.craftFromParty : base.craftFromParty,
    tacticalSlowMoAndAutoPause:
      typeof patch.tacticalSlowMoAndAutoPause === 'boolean'
        ? patch.tacticalSlowMoAndAutoPause
        : base.tacticalSlowMoAndAutoPause,
    localizedCombatBubbles:
      typeof patch.localizedCombatBubbles === 'boolean' ? patch.localizedCombatBubbles : base.localizedCombatBubbles,
    coopDialogueSpecialistAssist:
      typeof patch.coopDialogueSpecialistAssist === 'boolean'
        ? patch.coopDialogueSpecialistAssist
        : base.coopDialogueSpecialistAssist,
    allowPlayerVendors:
      typeof patch.allowPlayerVendors === 'boolean' ? patch.allowPlayerVendors : base.allowPlayerVendors,
    allowLiveDm: typeof patch.allowLiveDm === 'boolean' ? patch.allowLiveDm : base.allowLiveDm,
  })
}

export type MultiplayerGameType = 'cooperative' | 'free-for-all' | 'roleplay'

export type PvpDamageChannel = 'normal' | 'fire' | 'electrical' | 'poison' | 'magick'

export interface MultiplayerHostRules {
  readonly gameType: MultiplayerGameType
  readonly allowPlayerKilling: boolean
  readonly friendlyFireDamage: boolean
  readonly realtimeOnly: boolean
  readonly minLevel: number
  readonly maxLevel: number
  readonly maxPlayers: number
  readonly rulesPreset?: ServerRulesPreset
  readonly ruleset?: ServerRulesetPolicy
}

export const DEFAULT_MULTIPLAYER_HOST_RULES: MultiplayerHostRules = Object.freeze({
  gameType: 'cooperative',
  allowPlayerKilling: false,
  friendlyFireDamage: false,
  realtimeOnly: false,
  minLevel: 1,
  maxLevel: 50,
  maxPlayers: 16,
  rulesPreset: 'enhanced',
  ruleset: SERVER_RULESET_ENHANCED,
})

export const PARTY_VICINITY_XP_TILES = 24 as const

const MIND_CONTROL_IMMUNE_SPELLS = new Set([
  'charm',
  'dominate will',
  'charm beast',
  'control beast',
  'polymorph',
])

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

export type MultiplayerHostRulesPatch = Partial<Omit<MultiplayerHostRules, 'ruleset'>> & {
  readonly ruleset?: Partial<ServerRulesetPolicy>
}

export function sanitizeMultiplayerHostRules(
  prev: MultiplayerHostRules,
  patch: MultiplayerHostRulesPatch,
): MultiplayerHostRules {
  const gameType: MultiplayerGameType =
    patch.gameType === 'free-for-all' || patch.gameType === 'roleplay' || patch.gameType === 'cooperative'
      ? patch.gameType
      : prev.gameType
  const allowPlayerKilling =
    typeof patch.allowPlayerKilling === 'boolean'
      ? patch.allowPlayerKilling
      : patch.gameType === 'free-for-all'
        ? true
        : prev.allowPlayerKilling
  const friendlyFireDamage =
    typeof patch.friendlyFireDamage === 'boolean' ? patch.friendlyFireDamage : prev.friendlyFireDamage
  const realtimeOnly = typeof patch.realtimeOnly === 'boolean' ? patch.realtimeOnly : prev.realtimeOnly
  const minLevel =
    typeof patch.minLevel === 'number' && Number.isFinite(patch.minLevel)
      ? clamp(Math.trunc(patch.minLevel), 1, 50)
      : prev.minLevel
  const maxLevel =
    typeof patch.maxLevel === 'number' && Number.isFinite(patch.maxLevel)
      ? clamp(Math.trunc(patch.maxLevel), minLevel, 50)
      : Math.max(minLevel, prev.maxLevel)
  const maxPlayers =
    typeof patch.maxPlayers === 'number' && Number.isFinite(patch.maxPlayers)
      ? clamp(Math.trunc(patch.maxPlayers), 2, 30)
      : prev.maxPlayers

  const prevRuleset = prev.ruleset ?? resolveServerRulesetPolicy(prev.rulesPreset ?? 'enhanced')
  const nextRuleset = resolveServerRulesetPolicy(
    {
      ...(patch.ruleset ?? {}),
      ...(patch.rulesPreset ? { rulesPreset: patch.rulesPreset } : {}),
    },
    prevRuleset,
  )

  return Object.freeze({
    gameType,
    allowPlayerKilling,
    friendlyFireDamage,
    realtimeOnly,
    minLevel,
    maxLevel,
    maxPlayers,
    rulesPreset: nextRuleset.rulesPreset,
    ruleset: nextRuleset,
  })
}

/**
 * Authoritative Multiplayer Party Ledger (`Join` / `Disband` broadcast commands, Manual pp. 75, 112):
 * - A player may belong to at most ONE party at any time.
 * - Joining a player merges them into the inviter's party (leaving any prior party first).
 * - Disbanding removes the target (or caller) and cleans up singleton parties.
 */
export class MultiplayerPartyLedger {
  #nextPartySeq = 1
  readonly #partyByActor = new Map<string, string>()
  readonly #membersByParty = new Map<string, Set<string>>()

  joinParty(inviterId: string, targetId: string): {
    readonly ok: boolean
    readonly partyId?: string
    readonly members: readonly string[]
    readonly error?: string
  } {
    const a = inviterId.trim()
    const b = targetId.trim()
    if (!a || !b) return { ok: false, members: [], error: 'Expected valid inviter and target actor IDs' }
    if (a === b) return { ok: false, members: [a], error: 'Cannot form a multiplayer party with yourself' }

    let partyId = this.#partyByActor.get(a)
    if (!partyId) {
      partyId = `party-${this.#nextPartySeq++}`
      this.#partyByActor.set(a, partyId)
      this.#membersByParty.set(partyId, new Set([a]))
    }

    const prevTargetParty = this.#partyByActor.get(b)
    if (prevTargetParty && prevTargetParty !== partyId) {
      this.#removeActorFromParty(b, prevTargetParty)
    }

    const set = this.#membersByParty.get(partyId)!
    set.add(b)
    this.#partyByActor.set(b, partyId)
    return { ok: true, partyId, members: Object.freeze([...set]) }
  }

  disbandMember(requesterId: string, targetId?: string): {
    readonly ok: boolean
    readonly removedActorId: string
    readonly remainingMembers: readonly string[]
  } {
    const target = (targetId?.trim() || requesterId).trim()
    const partyId = this.#partyByActor.get(target)
    if (!partyId) {
      return { ok: false, removedActorId: target, remainingMembers: [requesterId] }
    }
    // Only self or a member of the same party can disband a member
    if (requesterId !== target && this.#partyByActor.get(requesterId) !== partyId) {
      return { ok: false, removedActorId: target, remainingMembers: this.partyMembersFor(requesterId) }
    }
    const remaining = this.#removeActorFromParty(target, partyId)
    return { ok: true, removedActorId: target, remainingMembers: remaining }
  }

  areInSameParty(actorA: string, actorB: string): boolean {
    if (!actorA || !actorB) return false
    if (actorA === actorB) return true
    const pa = this.#partyByActor.get(actorA)
    return Boolean(pa && pa === this.#partyByActor.get(actorB))
  }

  partyMembersFor(actorId: string): readonly string[] {
    const pid = this.#partyByActor.get(actorId)
    if (!pid) return Object.freeze([actorId])
    const set = this.#membersByParty.get(pid)
    return set && set.size > 0 ? Object.freeze([...set]) : Object.freeze([actorId])
  }

  #removeActorFromParty(actorId: string, partyId: string): readonly string[] {
    this.#partyByActor.delete(actorId)
    const set = this.#membersByParty.get(partyId)
    if (!set) return Object.freeze([])
    set.delete(actorId)
    if (set.size <= 1) {
      for (const lone of set) {
        this.#partyByActor.delete(lone)
      }
      this.#membersByParty.delete(partyId)
      return Object.freeze([...set])
    }
    return Object.freeze([...set])
  }
}

export interface PvpAttackInput {
  readonly attackerId: string
  readonly targetId: string
  readonly attackerAlive: boolean
  readonly targetAlive: boolean
  readonly sameParty: boolean
  readonly hostRules: MultiplayerHostRules
  readonly rawDamage: number
  readonly fatigueDamage?: number
  readonly channel?: PvpDamageChannel
  readonly targetArmorClass?: number
  readonly targetResistancePct?: number
  readonly targetDodgeRanks?: number
  readonly attackerSkillRanks?: number
  readonly roll0to99?: number
}

export interface PvpAttackOutcome {
  readonly allowed: boolean
  readonly code?: 'SELF_ATTACK' | 'ATTACKER_DOWN' | 'TARGET_DEAD' | 'PVP_DISABLED_BY_HOST' | 'SAME_PARTY_NO_PVP'
  readonly reason?: string
  readonly hit: boolean
  readonly criticalHit: boolean
  readonly finalHpDamage: number
  readonly finalFatigueDamage: number
  readonly alignmentPenalty: number
}

export function evaluatePvpDirectAttack(input: PvpAttackInput): PvpAttackOutcome {
  if (input.attackerId === input.targetId) {
    return {
      allowed: false,
      code: 'SELF_ATTACK',
      reason: 'Cannot PvP-attack yourself',
      hit: false,
      criticalHit: false,
      finalHpDamage: 0,
      finalFatigueDamage: 0,
      alignmentPenalty: 0,
    }
  }
  if (!input.attackerAlive) {
    return {
      allowed: false,
      code: 'ATTACKER_DOWN',
      reason: 'Fallen players cannot attack',
      hit: false,
      criticalHit: false,
      finalHpDamage: 0,
      finalFatigueDamage: 0,
      alignmentPenalty: 0,
    }
  }
  if (!input.targetAlive) {
    return {
      allowed: false,
      code: 'TARGET_DEAD',
      reason: 'Target player is already fallen',
      hit: false,
      criticalHit: false,
      finalHpDamage: 0,
      finalFatigueDamage: 0,
      alignmentPenalty: 0,
    }
  }
  if (!input.hostRules.allowPlayerKilling) {
    return {
      allowed: false,
      code: 'PVP_DISABLED_BY_HOST',
      reason: 'Player Killing is disabled in the server Host Options',
      hit: false,
      criticalHit: false,
      finalHpDamage: 0,
      finalFatigueDamage: 0,
      alignmentPenalty: 0,
    }
  }
  if (input.sameParty && input.hostRules.gameType !== 'free-for-all') {
    return {
      allowed: false,
      code: 'SAME_PARTY_NO_PVP',
      reason: 'Cannot directly attack a member of your own party — Disband first',
      hit: false,
      criticalHit: false,
      finalHpDamage: 0,
      finalFatigueDamage: 0,
      alignmentPenalty: 0,
    }
  }

  const skillRanks = clamp(Math.trunc(input.attackerSkillRanks ?? 2), 0, 5)
  const dodgeRanks = clamp(Math.trunc(input.targetDodgeRanks ?? 0), 0, 5)
  const ac = clamp(Math.trunc(input.targetArmorClass ?? 10), 0, 100)
  const toHit = clamp(65 + skillRanks * 10 - dodgeRanks * 8 - Math.floor(ac / 4), 10, 95)
  const roll =
    typeof input.roll0to99 === 'number' && Number.isFinite(input.roll0to99)
      ? clamp(Math.trunc(input.roll0to99), 0, 99)
      : 40
  if (roll >= toHit) {
    return {
      allowed: true,
      hit: false,
      criticalHit: false,
      finalHpDamage: 0,
      finalFatigueDamage: 0,
      alignmentPenalty: 0,
    }
  }
  const criticalHit = roll < Math.max(5, Math.floor(toHit / 10))
  const baseDmg = Math.max(1, Math.trunc(input.rawDamage)) * (criticalHit ? 2 : 1)
  const res = clamp(Math.trunc(input.targetResistancePct ?? 0), -100, 95)
  const finalHpDamage = Math.max(1, baseDmg - Math.trunc((baseDmg * res) / 100))
  const baseFt = Math.max(0, Math.trunc(input.fatigueDamage ?? 2))
  const ftRes = Math.trunc((res * 3) / 4)
  const finalFatigueDamage = baseFt > 0 ? Math.max(0, baseFt - Math.trunc((baseFt * ftRes) / 100)) : 0
  const alignmentPenalty = input.hostRules.gameType === 'free-for-all' ? 0 : -5

  return {
    allowed: true,
    hit: true,
    criticalHit,
    finalHpDamage,
    finalFatigueDamage,
    alignmentPenalty,
  }
}

export function evaluateFriendlyFireSplash(options: {
  readonly attackerId: string
  readonly targetId: string
  readonly sameParty: boolean
  readonly hostRules: MultiplayerHostRules
  readonly rawSplashDamage: number
  readonly targetResistancePct?: number
}): { readonly affectsTarget: boolean; readonly finalDamage: number } {
  if (options.attackerId === options.targetId || options.rawSplashDamage <= 0) {
    return { affectsTarget: false, finalDamage: 0 }
  }
  if (options.sameParty) {
    if (!options.hostRules.friendlyFireDamage) {
      return { affectsTarget: false, finalDamage: 0 }
    }
  } else if (!options.hostRules.allowPlayerKilling) {
    return { affectsTarget: false, finalDamage: 0 }
  }
  const res = clamp(Math.trunc(options.targetResistancePct ?? 0), -100, 95)
  const dmg = Math.max(1, Math.trunc(options.rawSplashDamage))
  const finalDamage = Math.max(1, dmg - Math.trunc((dmg * res) / 100))
  return { affectsTarget: true, finalDamage }
}

export function evaluateMultiplayerSpellTarget(options: {
  readonly spellName: string
  readonly effectCategory: string
  readonly multiplayerPlayerTargetAllowed: boolean
  readonly casterId: string
  readonly targetId: string
  readonly sameParty: boolean
  readonly hostRules: MultiplayerHostRules
}): { readonly allowed: boolean; readonly code?: string; readonly reason?: string } {
  if (options.casterId === options.targetId) return { allowed: true }
  const lower = options.spellName.trim().toLowerCase()
  if (!options.multiplayerPlayerTargetAllowed || MIND_CONTROL_IMMUNE_SPELLS.has(lower)) {
    return {
      allowed: false,
      code: 'PLAYER_IMMUNE_MIND_CONTROL',
      reason: `Human players are immune to ${options.spellName} in multiplayer`,
    }
  }
  if (
    options.effectCategory === 'heal' ||
    options.effectCategory === 'buff' ||
    options.effectCategory === 'resurrect' ||
    options.effectCategory === 'utility'
  ) {
    return { allowed: true }
  }
  if (!options.hostRules.allowPlayerKilling) {
    return {
      allowed: false,
      code: 'PVP_DISABLED_BY_HOST',
      reason: `Cannot cast offensive spell ${options.spellName} on another player while Player Killing is disabled`,
    }
  }
  if (options.sameParty && options.hostRules.gameType !== 'free-for-all') {
    return {
      allowed: false,
      code: 'SAME_PARTY_NO_PVP',
      reason: `Cannot cast offensive spell ${options.spellName} directly on a party teammate`,
    }
  }
  return { allowed: true }
}

export function computeVicinityPartyXpSplit(options: {
  readonly totalXp: number
  readonly earnerActorId: string
  readonly earnerMapId: string
  readonly earnerLocation: readonly [number, number]
  readonly partyMemberIds: readonly string[]
  readonly actorPoses: ReadonlyArray<{
    readonly actorId: string
    readonly mapId: string
    readonly location: readonly [number, number]
    readonly alive: boolean
  }>
}): Readonly<Record<string, number>> {
  const xp = Math.trunc(options.totalXp)
  if (!Number.isFinite(xp) || xp <= 0) return Object.freeze({})
  const partySet = new Set(options.partyMemberIds.length > 0 ? options.partyMemberIds : [options.earnerActorId])
  partySet.add(options.earnerActorId)

  const nearbyIds: string[] = []
  for (const pose of options.actorPoses) {
    if (!partySet.has(pose.actorId) || !pose.alive) continue
    if (pose.mapId !== options.earnerMapId) continue
    const dist = Math.max(
      Math.abs(pose.location[0] - options.earnerLocation[0]),
      Math.abs(pose.location[1] - options.earnerLocation[1]),
    )
    if (dist <= PARTY_VICINITY_XP_TILES) {
      nearbyIds.push(pose.actorId)
    }
  }
  if (!nearbyIds.includes(options.earnerActorId)) {
    const earnerPose = options.actorPoses.find(p => p.actorId === options.earnerActorId)
    if (!earnerPose || earnerPose.alive) nearbyIds.unshift(options.earnerActorId)
  }
  if (nearbyIds.length === 0) return Object.freeze({})

  const perMember = Math.max(1, Math.floor(xp / nearbyIds.length))
  const awards: Record<string, number> = {}
  for (const id of nearbyIds) {
    awards[id] = perMember
  }
  return Object.freeze(awards)
}

export function evaluateMultiplayerCombatModeSwitch(
  requestedMode: 'realtime' | 'turn-based' | 'fast-turn-based',
  connectedHumanCount: number,
  hostRules: MultiplayerHostRules,
): { readonly allowed: boolean; readonly code?: string; readonly reason?: string } {
  if (requestedMode !== 'realtime' && connectedHumanCount > 1 && hostRules.realtimeOnly) {
    return {
      allowed: false,
      code: 'MULTIPLAYER_REALTIME_ONLY',
      reason: 'Turn-Based Combat is disabled while multiple players are connected in Real-Time Multiplayer mode',
    }
  }
  return { allowed: true }
}
