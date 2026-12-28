// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Autonomous real-time world-tick simulation for companions, summoned allies,
 * and deployed mechanical traps inside GameplayRuntime.tick().
 */
import type { ActorSessionRecord } from '../ActorSessionStateStore'
import { computeOriginalHealRate } from '../../../shared/character/RuntimeLocomotionCalculator'
import type {
  CompanionAiStateRecord,
  DeployedTrapRecord,
  FactionStandingRecord,
  SummonedAllyRecord,
} from './extended-checkpoint'

const actorHourlyRegenMinutes = new WeakMap<ActorSessionRecord, number>()

export interface WorldTickAutonomyHost {
  readonly actors: readonly ActorSessionRecord[]
  readonly inCombat: boolean
  readonly minutesElapsed: number
  readonly companionAiStates: Map<string, CompanionAiStateRecord[]>
  readonly summonedAllies: Map<string, SummonedAllyRecord[]>
  readonly deployedTraps: Map<string, DeployedTrapRecord>
  readonly factionStandings?: Map<string, FactionStandingRecord[]>
  readonly playerPoses?: readonly {
    readonly actorId: string
    readonly mapId: string
    readonly location: readonly [number, number]
  }[]
  readonly listMapNpcs: (mapId: string) => readonly {
    npcId: string
    name: string
    mapId: string
    location: [number, number]
    hp: number
    maxHp: number
    alive: boolean
    hostile: boolean
  }[]
}

export interface WorldTickAutonomySummary {
  readonly changed: boolean
  readonly companionHeals: number
  readonly companionResurrects: number
  readonly summonsDismissed: number
  readonly trapsTriggered: number
  readonly enemyAggroStrikes: number
}

export function runWorldTickAutonomy(host: WorldTickAutonomyHost): WorldTickAutonomySummary {
  let changed = false
  let companionHeals = 0
  let companionResurrects = 0
  let summonsDismissed = 0
  let trapsTriggered = 0
  let enemyAggroStrikes = 0
  const mins = Math.max(1, Math.trunc(host.minutesElapsed))

  for (const actor of host.actors) {
    // 1. Companion auto-resurrect, auto-heal (<60% HP), and passive fatigue regen
    const comps = host.companionAiStates.get(actor.actorId)
    if (comps && comps.length > 0) {
      if (!host.inCombat) {
        for (const c of comps) {
          if (c.manaFatigue < 60) {
            c.manaFatigue = Math.min(60, c.manaFatigue + 2 * mins)
            changed = true
          }
        }
      }
      if (!actor.alive || actor.hitPoints <= 0) {
        const reviver = comps.find(c => c.aptitude >= 10 && c.manaFatigue >= 25)
        if (reviver) {
          reviver.manaFatigue -= 25
          reviver.resurrectCount += 1
          actor.hitPoints = Math.max(1, Math.round(actor.maxHitPoints * 0.5))
          actor.alive = true
          actor.unconscious = false
          companionResurrects += 1
          changed = true
        }
      } else if (actor.maxHitPoints > 0 && actor.hitPoints / actor.maxHitPoints < 0.6) {
        for (const c of comps) {
          if (!c.autoHealEnabled) continue
          if (c.aptitude >= 0 && c.manaFatigue >= 10 && actor.aptitude > -50) {
            const cost = c.aptitude >= 40 ? 15 : 10
            if (c.manaFatigue >= cost) {
              c.manaFatigue -= cost
              c.healsPerformed += 1
              const heal = Math.max(5, Math.round((c.aptitude >= 40 ? 36 : 20) * (1 + c.aptitude / 150)))
              actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + heal)
              companionHeals += 1
              changed = true
              break
            }
          } else if (c.aptitude < 0 && c.salvesRemaining > 0) {
            c.salvesRemaining -= 1
            c.healsPerformed += 1
            const heal = Math.max(12, Math.round(18 + Math.abs(c.aptitude) / 5))
            actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + heal)
            companionHeals += 1
            changed = true
            break
          }
        }
      }
    }

    // 2. Active summoned ally upkeep fatigue (mechanical constructs cost 0 FT)
    const allies = host.summonedAllies.get(actor.actorId)
    let summonUpkeep = 0
    if (allies && allies.length > 0) {
      for (const ally of allies) {
        if (!ally.active || ally.upkeepFatigue <= 0) continue
        if (actor.fatiguePoints < ally.upkeepFatigue) {
          ally.active = false
          summonsDismissed += 1
          changed = true
        } else {
          actor.fatiguePoints = Math.max(0, actor.fatiguePoints - ally.upkeepFatigue)
          summonUpkeep += ally.upkeepFatigue
          changed = true
        }
      }
    }

    // 2b. Authentic Arcanum 0x45E610 / 0x434DE0 / 0x45EA00 natural out-of-combat Fatigue & hourly HP regeneration
    if (!host.inCombat && actor.alive && actor.hitPoints > 0) {
      const healRate = computeOriginalHealRate(actor.attributes.constitution ?? 8)
      const spellUpkeep = (actor.maintainedSpells ?? []).reduce(
        (sum, ms) => sum + Math.max(0, Math.round(ms.fatiguePerTick ?? 0)),
        0,
      )
      if (summonUpkeep === 0 && spellUpkeep === 0 && actor.fatiguePoints < actor.maxFatigue) {
        const nextFt = Math.min(actor.maxFatigue, actor.fatiguePoints + healRate * mins)
        if (nextFt !== actor.fatiguePoints) {
          actor.fatiguePoints = nextFt
          changed = true
        }
      }
      if (actor.unconscious && actor.fatiguePoints >= 5) {
        actor.unconscious = false
        changed = true
      }
      if (actor.hitPoints < actor.maxHitPoints) {
        const acc = (actorHourlyRegenMinutes.get(actor) ?? 0) + mins
        if (acc >= 60) {
          const hours = Math.trunc(acc / 60)
          actorHourlyRegenMinutes.set(actor, acc % 60)
          const nextHp = Math.min(actor.maxHitPoints, actor.hitPoints + healRate * hours)
          if (nextHp !== actor.hitPoints) {
            actor.hitPoints = nextHp
            changed = true
          }
        } else {
          actorHourlyRegenMinutes.set(actor, acc)
        }
      } else {
        actorHourlyRegenMinutes.set(actor, 0)
      }
    }
  }

  // 3. Armed deployed traps trigger on nearby alive hostile NPCs (<= 1.5 tiles)
  for (const trap of host.deployedTraps.values()) {
    if (!trap.armed) continue
    const npcs = host.listMapNpcs(trap.mapId)
    const victim = npcs.find(
      n =>
        n.alive &&
        n.hostile &&
        Math.hypot(n.location[0] - trap.tile[0], n.location[1] - trap.tile[1]) <= 1.5,
    )
    if (victim) {
      trap.armed = false
      victim.hp = Math.max(0, victim.hp - trap.damage)
      if (victim.hp <= 0) {
        victim.alive = false
      }
      trapsTriggered += 1
      changed = true
    }
  }

  // 4. Live enemy sight-range aggro & faction hostility propagation on player poses
  if (host.playerPoses && host.playerPoses.length > 0) {
    for (const pose of host.playerPoses) {
      const actor = host.actors.find(a => a.actorId === pose.actorId)
      if (!actor || !actor.alive || actor.prowling) continue
      const hostileFactions = (host.factionStandings?.get(actor.actorId) ?? [])
        .filter(f => f.hostile)
        .map(f => f.factionName.toLowerCase())
      const npcs = host.listMapNpcs(pose.mapId)
      for (const npc of npcs) {
        if (!npc.alive) continue
        if (
          !npc.hostile &&
          hostileFactions.some(fn => {
            const stem = (fn.split(' ')[0] ?? '').replace(/s$/, '')
            return stem.length >= 4 && npc.name.toLowerCase().includes(stem)
          })
        ) {
          npc.hostile = true
          changed = true
        }
        if (!npc.hostile) continue
        const dist = Math.hypot(npc.location[0] - pose.location[0], npc.location[1] - pose.location[1])
        if (dist <= 6) {
          const dmg = Math.max(1, Math.min(8, Math.round((npc.maxHp || 20) / 8)))
          actor.hitPoints = Math.max(0, actor.hitPoints - dmg)
          if (actor.hitPoints <= 0) {
            actor.alive = false
          }
          enemyAggroStrikes += 1
          changed = true
        }
      }
    }
  }

  return { changed, companionHeals, companionResurrects, summonsDismissed, trapsTriggered, enemyAggroStrikes }
}
