// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Live Real-Time Combat Loop, Animated Enemy Counterattacks, & Active Follower Combat/Healing AI.
 */
import {
  computeRuntimeAttackCadenceMs,
  computeRuntimeLocomotionMetrics,
} from '@openarcanum/agate/browser'
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import {
  flashActorSprite,
  getHeroTile,
  playWorldSfx,
  spawnFloatingCombatText,
  spawnImpactBurst,
  spawnProjectileTracer,
} from './combat-vfx-overlay'
import {
  compassDirectionForDelta,
  getSummonedAllyWorldHandles,
  playSummonedAllyAttackAnim,
  resolveNpcEntityLocomotionMetrics,
  syncSummonedAllySprites,
  type SummonedAllyWorldRef,
} from '../data/retail-entity-helpers'
import { resolveWeaponCombatProfile } from './weapon-combat-profiles'
import { computeOraclePlayerDefense, oracleMeleeEffectiveness } from './oracle-combat-math'
import {
  buildTurnBasedInitiativeQueue,
  classifyNpcCombatProfile,
  computeFleeStepTile,
  evaluateOracleProwlDetection,
  shouldNpcFlee,
} from './oracle-npc-ai'
import { evaluateOracleTrapSpot } from './oracle-trap-los'
import { evaluateFatigueUnconsciousness } from './oracle-combat-mechanics'
import {
  computeOracleFollowerProgression,
  shouldFollowerAttack,
  shouldFollowerHeal,
} from './oracle-follower-progression'
import { computePursuitStepTile, evaluateOracleNpcHostility } from './oracle-npc-hostility'
import { resolveOracleCreatureAttackSfx, resolveOracleCreatureDeathSfx } from './oracle-audio-dialogue-rules'
import {
  resolveOamodEntityCombatRecord,
  resolveOamodItemCombatStats,
  resolveOamodWeaponCombatProfile,
  rollOamodMultiChannelDamage,
} from '../data/archive-prototype-catalog'

function getRecruitedFollowerStat(
  b: AuthoritativeGuiBridge,
  name: string,
): { hp: number; maxHp: number } {
  const key = `follower:${name}`
  let stat = b.retailCombatStats.get(key)
  if (!stat) {
    const fEnt = b.recruitedFollowerEntities.get(name)
    if (fEnt) {
      const rec = resolveOamodEntityCombatRecord(b, fEnt, name)
      stat = { hp: rec.initialHp, maxHp: rec.maxHp }
    } else {
      const low = name.toLowerCase()
      const maxHp =
        low.includes('sogg') || low.includes('chukka') || low.includes('gorgoth')
          ? 56
          : low.includes('virgil')
            ? 38
            : 44
      stat = { hp: maxHp, maxHp }
    }
    b.retailCombatStats.set(key, stat)
  }
  return stat
}

function estimatePlayerResistanceProfile(b: AuthoritativeGuiBridge): {
  readonly normal: number
  readonly fire: number
  readonly electrical: number
  readonly poison: number
  readonly magic: number
} {
  const aptitude = b.controller.viewModel.snapshot?.actor?.aptitude ?? 0
  let normal = 0
  let fire = 0
  let electrical = 0
  let poison = 0
  let magic = 0
  for (const slot of ['torso', 'shield', 'helmet', 'boots', 'gauntlets', 'ring1', 'ring2', 'medallion'] as const) {
    const it = b.localEquippedSlots.get(slot)
    if (!it || (b.getItemDurability(it)?.condition ?? 100) <= 0) continue
    const oamod = resolveOamodItemCombatStats(b, it, aptitude)
    if (oamod) {
      normal += oamod.resistanceAdj.normal
      fire += oamod.resistanceAdj.fire
      electrical += oamod.resistanceAdj.electrical
      poison += oamod.resistanceAdj.poison
      magic += oamod.resistanceAdj.magic
      continue
    }
    const protoStats = b.getPrototypeCombatStats(it.prototypeId, it)
    if (typeof protoStats?.drAdj === 'number' && protoStats.drAdj > 0) {
      normal += protoStats.drAdj
    }
  }
  return {
    normal: Math.min(95, normal),
    fire: Math.min(95, fire),
    electrical: Math.min(95, electrical),
    poison: Math.min(95, poison),
    magic: Math.min(95, magic),
  }
}

/**
 * Estimates Player Armor Class (`AC`) following Ghidra `0x43D880` + `0x4B0740` (`OriginalArmorClass.ts`):
 * sums worn `.oamod` armor/shield/helm/boots/gauntlets/ring/medallion AC adjustments plus `clamp(DX - 10, -9, 95)`.
 */
function estimatePlayerArmorClass(b: AuthoritativeGuiBridge): number {
  const snapActor = b.controller.viewModel.snapshot?.actor
  const dx = Math.max(1, Math.min(40, Math.round(snapActor?.attributes.dexterity ?? 8)))
  const aptitude = snapActor?.aptitude ?? 0
  let ac = Math.max(-9, Math.min(95, dx - 10))
  for (const slot of ['torso', 'shield', 'helmet', 'boots', 'gauntlets', 'ring1', 'ring2', 'medallion'] as const) {
    const it = b.localEquippedSlots.get(slot)
    if (!it || (b.getItemDurability(it)?.condition ?? 100) <= 0) continue
    const oamod = resolveOamodItemCombatStats(b, it, aptitude)
    if (oamod && typeof oamod.acAdj === 'number') {
      ac += oamod.acAdj
      continue
    }
    const protoStats = b.getPrototypeCombatStats(it.prototypeId, it)
    if (typeof protoStats?.acAdj === 'number') {
      ac += protoStats.acAdj
    }
  }
  return Math.max(0, Math.min(95, ac))
}

interface ActiveGroundHazard {
  readonly id: string
  readonly tile: readonly [number, number]
  readonly radiusTiles: number
  readonly dotDamage: number
  readonly rootOnly: boolean
  readonly expiresAt: number
  readonly label: string
}

interface DeployedPlayerTrap {
  readonly id: string
  readonly name: string
  readonly tile: readonly [number, number]
  readonly radiusTiles: number
  readonly hpDamage: number
  readonly immobilizeMs: number
  armed: boolean
}

interface LiveCombatState {
  timerId: number | null
  autoAttackTargetId: string | null
  autoAttackBusy: boolean
  lastAutoSwingAt: number
  lastEnemyAttackAt: Map<string, number>
  lastFollowerAttackAt: Map<string, number>
  lastFollowerHealAt: number
  fleeingEnemies: Set<string>
  lastSpottedAlertAt: Map<string, number>
  charmedEnemies: Map<string, number>
  provokedNpcIds: Set<string>
  alertedOrigins: Set<string>
  alertedFactions: Set<string>
  aggroAlertedIds: Set<string>
  lastPursuitAt: Map<string, number>
  groundHazards: ActiveGroundHazard[]
  deployedPlayerTraps: DeployedPlayerTrap[]
  heroUnconscious: boolean
  invisibilityUntil: number
  hasteUntil: number
  reflectiveShieldUntil: number
}

const liveCombatStates = new WeakMap<AuthoritativeGuiBridge, LiveCombatState>()

function getState(b: AuthoritativeGuiBridge): LiveCombatState {
  let st = liveCombatStates.get(b)
  if (!st) {
    st = {
      timerId: null,
      autoAttackTargetId: null,
      autoAttackBusy: false,
      lastAutoSwingAt: 0,
      lastEnemyAttackAt: new Map(),
      lastFollowerAttackAt: new Map(),
      lastFollowerHealAt: 0,
      fleeingEnemies: new Set(),
      lastSpottedAlertAt: new Map(),
      charmedEnemies: new Map(),
      provokedNpcIds: new Set(),
      alertedOrigins: new Set(),
      alertedFactions: new Set(),
      aggroAlertedIds: new Set(),
      lastPursuitAt: new Map(),
      groundHazards: [],
      deployedPlayerTraps: [],
      heroUnconscious: false,
      invisibilityUntil: 0,
      hasteUntil: 0,
      reflectiveShieldUntil: 0,
    }
    liveCombatStates.set(b, st)
  }
  return st
}

export function registerSpellGroundHazard(
  b: AuthoritativeGuiBridge,
  hazard: Omit<ActiveGroundHazard, 'expiresAt'> & { readonly durationMs: number },
): void {
  const st = getState(b)
  st.groundHazards.push({
    id: hazard.id,
    tile: hazard.tile,
    radiusTiles: hazard.radiusTiles,
    dotDamage: hazard.dotDamage,
    rootOnly: hazard.rootOnly,
    label: hazard.label,
    expiresAt: performance.now() + hazard.durationMs,
  })
}

export function markEnemyCharmed(b: AuthoritativeGuiBridge, enemyId: string, durationMs = 20000): void {
  const st = getState(b)
  st.charmedEnemies.set(enemyId, performance.now() + durationMs)
}

export function registerDeployedPlayerTrap(
  b: AuthoritativeGuiBridge,
  trap: {
    readonly id: string
    readonly name: string
    readonly tile: readonly [number, number]
    readonly radiusTiles: number
    readonly hpDamage: number
    readonly immobilizeMs: number
  },
): void {
  const st = getState(b)
  st.deployedPlayerTraps.push({ ...trap, armed: true })
  startLiveCombatLoop(b)
}

export function triggerNearestTrapWithSpringer(
  b: AuthoritativeGuiBridge,
  originTile: readonly [number, number],
  maxRadiusTiles = 6,
): { readonly triggered: boolean; readonly label?: string } {
  const st = getState(b)
  for (const pt of st.deployedPlayerTraps) {
    if (!pt.armed) continue
    if (Math.hypot(pt.tile[0] - originTile[0], pt.tile[1] - originTile[1]) <= maxRadiusTiles) {
      pt.armed = false
      return { triggered: true, label: pt.name }
    }
  }
  for (const tid of [...b.spottedWorldTrapIds]) {
    b.spottedWorldTrapIds.delete(tid)
    b.disarmedWorldTrapIds.add(tid)
    return { triggered: true, label: 'Spotted Floor Trap' }
  }
  return { triggered: false }
}

export function setHeroTacticalBuff(
  b: AuthoritativeGuiBridge,
  kind: 'invisibility' | 'haste' | 'reflective-shield',
  durationMs = 20000,
): void {
  const st = getState(b)
  const until = performance.now() + durationMs
  if (kind === 'invisibility') st.invisibilityUntil = until
  else if (kind === 'haste') st.hasteUntil = until
  else if (kind === 'reflective-shield') st.reflectiveShieldUntil = until
}

interface ActiveEnemyStepTween {
  rafId: number
  curX: number
  curY: number
}

const activeEnemyStepTweens = new Map<object, ActiveEnemyStepTween>()

export function cancelEntityStepTween(entity: Record<string, unknown> | null | undefined): boolean {
  if (!entity) return false
  const tween = activeEnemyStepTweens.get(entity)
  if (tween === undefined) return false
  if (typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(tween.rafId)
  }
  activeEnemyStepTweens.delete(entity)
  const base = entity.base as { location?: { x?: number; y?: number } } | undefined
  const sprite = (
    entity.visual as {
      classes?: {
        current?: {
          animation?: string
          sprite?: { setPosition?: (x: number, y: number) => void; iso?: { x?: number; y?: number }; change?: (v: unknown) => Promise<void> }
        }
      }
    } | undefined
  )?.classes?.current
  const rx = Math.round(tween.curX)
  const ry = Math.round(tween.curY)
  if (base?.location) {
    base.location.x = rx
    base.location.y = ry
  }
  if (sprite?.sprite) {
    if (typeof sprite.sprite.setPosition === 'function') {
      sprite.sprite.setPosition(rx * 40, ry * 40)
    } else if (sprite.sprite.iso) {
      sprite.sprite.iso.x = (rx - ry) * 40
      sprite.sprite.iso.y = (rx + ry) * 20
    }
    if (sprite.animation === 'Run' || sprite.animation === 'Walk') {
      sprite.animation = 'Stand'
      void sprite.sprite.change?.(sprite)?.catch?.(() => {})
    }
  }
  return true
}

export function cancelAllEntityStepTweens(): void {
  for (const ent of [...activeEnemyStepTweens.keys()]) {
    cancelEntityStepTween(ent as Record<string, unknown>)
  }
}

function stepEntityToTile(
  b: AuthoritativeGuiBridge,
  entity: Record<string, unknown>,
  targetTile: readonly [number, number],
  durationMs = 360,
): void {
  const base = entity.base as { location?: { x?: number; y?: number } } | undefined
  if (!base?.location) return
  const fromX = Math.round(base.location.x ?? targetTile[0])
  const fromY = Math.round(base.location.y ?? targetTile[1])
  const clientAny = b.client as unknown as {
    map?: { isTileBlocked?: (x: number, y: number) => boolean; objectGroup?: unknown }
    scene?: { sortGroup?: (group: unknown) => void }
  }
  let destX = targetTile[0]
  let destY = targetTile[1]
  if (clientAny.map?.isTileBlocked?.(destX, destY)) {
    const dx = Math.sign(destX - fromX)
    const dy = Math.sign(destY - fromY)
    const candidates: Array<readonly [number, number]> = [
      [fromX + dx, fromY],
      [fromX, fromY + dy],
      [fromX + dx, fromY - dy],
      [fromX - dx, fromY + dy],
    ]
    const alt = candidates.find(([cx, cy]) => (cx !== fromX || cy !== fromY) && !clientAny.map?.isTileBlocked?.(cx, cy))
    if (!alt) return
    destX = alt[0]
    destY = alt[1]
  }
  base.location.x = destX
  base.location.y = destY
  const sprite = (
    entity.visual as {
      classes?: {
        current?: {
          sprite?: { setPosition?: (x: number, y: number) => void; iso?: { x?: number; y?: number } }
        }
      }
    } | undefined
  )?.classes?.current?.sprite
  if (!sprite) return
  const prevTween = activeEnemyStepTweens.get(entity)
  if (prevTween !== undefined && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(prevTween.rafId)
  }
  if (typeof requestAnimationFrame !== 'function') {
    if (typeof sprite.setPosition === 'function') sprite.setPosition(destX * 40, destY * 40)
    else if (sprite.iso) {
      sprite.iso.x = (destX - destY) * 40
      sprite.iso.y = (destX + destY) * 20
    }
    return
  }
  const tweenState: ActiveEnemyStepTween = { rafId: 0, curX: fromX, curY: fromY }
  const startAt = performance.now()
  const tick = (now: number) => {
    const t = Math.min(1, (now - startAt) / Math.max(80, durationMs))
    const curX = fromX + (destX - fromX) * t
    const curY = fromY + (destY - fromY) * t
    tweenState.curX = curX
    tweenState.curY = curY
    if (typeof sprite.setPosition === 'function') {
      sprite.setPosition(curX * 40, curY * 40)
    } else if (sprite.iso) {
      sprite.iso.x = (curX - curY) * 40
      sprite.iso.y = (curX + curY) * 20
    }
    if (clientAny.map?.objectGroup) clientAny.scene?.sortGroup?.(clientAny.map.objectGroup)
    if (t < 1) {
      tweenState.rafId = requestAnimationFrame(tick)
      activeEnemyStepTweens.set(entity, tweenState)
    } else {
      activeEnemyStepTweens.delete(entity)
    }
  }
  tweenState.rafId = requestAnimationFrame(tick)
  activeEnemyStepTweens.set(entity, tweenState)
}

function playTransientAnim(
  entity: Record<string, unknown>,
  animName: string,
  dir: string,
  durationMs = 380,
): void {
  const visualCur = (
    entity.visual as
      | {
          classes?: {
            current?: {
              animation?: string
              stage?: string
              sprite?: {
                change?: (visual: unknown) => Promise<void>
                setStage?: (stage: string) => void
                stages?: Record<string, unknown>
                loading?: boolean
              }
            }
          }
        }
      | undefined
  )?.classes?.current
  const sprite = visualCur?.sprite
  if (!visualCur || !sprite) return
  const prevAnim = visualCur.animation ?? 'Stand'
  if (prevAnim === 'FallDown' || prevAnim === 'Death') return
  visualCur.animation = animName
  visualCur.stage = dir
  if (typeof sprite.change === 'function') {
    void sprite.change(visualCur).catch(() => {})
  }
  window.setTimeout(() => {
    if (visualCur.animation === animName) {
      visualCur.animation = 'Stand'
      visualCur.stage = dir
      if (typeof sprite.change === 'function') {
        void sprite.change(visualCur).catch(() => {})
      }
    }
  }, durationMs)
}

function isEntityDead(ent: Record<string, unknown>, b: AuthoritativeGuiBridge): boolean {
  const sp = String(ent.sourcePath ?? ent.id ?? '')
  const stat = sp ? b.retailCombatStats.get(sp) : undefined
  if (stat && stat.hp <= 0) return true
  const base = ent.base as { flags?: { has?: (f: string) => boolean }; health?: { damage?: number } } | undefined
  if (base?.flags?.has?.('Off') || base?.flags?.has?.('Destroyed')) return true
  if ((base?.health?.damage ?? 0) >= 1000) return true
  const critter = ent.critter as { deathTime?: number } | undefined
  if ((critter?.deathTime ?? 0) > 0) return true
  const anim = (ent.visual as { classes?: { current?: { animation?: string } } } | undefined)?.classes?.current?.animation
  return anim === 'FallDown' || anim === 'Death'
}

export function isWorldNpcCurrentlyHostile(
  b: AuthoritativeGuiBridge,
  ent: Record<string, unknown>,
  entityId: string,
): boolean {
  if (!ent || !entityId) return false
  const base = ent.base as { type?: string } | undefined
  if (!base || base.type !== 'Npc') return false
  if (isEntityDead(ent, b)) return false
  const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
  if (followers.has(ent)) return false
  const name = b.resolveEntityDisplayName(ent)
  if (b.recruitedNpcNames.has(name)) return false
  const snap = b.controller.viewModel.snapshot as {
    actor?: {
      race?: string
      attributes?: { beauty?: number }
      reputations?: readonly string[]
    }
    npcs?: Array<{ id: string; alive?: boolean; hostile?: boolean }>
  } | null
  const serverHostile = Boolean(
    (snap?.npcs ?? []).some(n => n.id === entityId && n.alive !== false && n.hostile === true),
  )
  const st = getState(b)
  const now = performance.now()
  const pcBeauty = b.getEffectiveAttribute('beauty')
  const pcRace = snap?.actor?.race
  const pcWearingFormalAttire = b
    .getUnifiedInventoryItems()
    .some(it => Boolean(it.equippedSlot) && /smoking jacket|fine suit|elegant dress|fancy dress/i.test(it.label))
  const pcReputationDelta = (snap?.actor?.reputations ?? []).reduce((sum, r) => {
    const s = typeof r === 'string' ? r.toLowerCase() : ''
    if (/hero|savior|champion|friend|blessed/i.test(s)) return sum + 5
    if (/butcher|murder|criminal|thief|villain|cursed/i.test(s)) return sum - 10
    return sum
  }, 0)
  const critter = ent.critter as
    | {
        flags?: { has?: (f: string) => boolean } | string[]
        stats?: { alignment?: number }
        race?: string
      }
    | undefined
  const hasCritterFlag = (flag: string): boolean =>
    Array.isArray(critter?.flags) ? critter!.flags.includes(flag) : Boolean(critter?.flags?.has?.(flag))
  const npcMeta = ent.npc as
    | {
        reactionBase?: number
        faction?: string | number
        origin?: string | number
        socialClass?: string | number
      }
    | undefined
  const hostEval = evaluateOracleNpcHostility({
    name,
    serverHostile,
    isFollower: false,
    isCharmed: (st.charmedEnemies.get(entityId) ?? 0) > now,
    killOnSight: hasCritterFlag('KillOnSight') || hasCritterFlag('Kos'),
    kosOverride: hasCritterFlag('KosOverride'),
    provoked: st.provokedNpcIds.has(entityId),
    reactionBase: npcMeta?.reactionBase,
    npcAlignment: critter?.stats?.alignment,
    npcRace: critter?.race,
    npcFaction: npcMeta?.faction !== undefined ? String(npcMeta.faction) : undefined,
    npcOrigin: npcMeta?.origin !== undefined ? String(npcMeta.origin) : undefined,
    npcSocialClass: npcMeta?.socialClass !== undefined ? String(npcMeta.socialClass) : undefined,
    alertedOrigins: st.alertedOrigins,
    alertedFactions: st.alertedFactions,
    pcBeauty,
    pcWearingFormalAttire,
    pcAlignment: b.pcAlignment,
    pcRace,
    pcReputationDelta,
  })
  return hostEval.hostile
}

export function provokeNpcAndWitnesses(
  b: AuthoritativeGuiBridge,
  entityId: string,
  ent?: Record<string, unknown>,
): void {
  if (!entityId) return
  const st = getState(b)
  st.provokedNpcIds.add(entityId)
  const npcMeta = ent?.npc as { origin?: string; faction?: string } | undefined
  const origin = String(npcMeta?.origin ?? '').trim()
  const faction = String(npcMeta?.faction ?? '').trim()
  if (origin && origin !== '0') st.alertedOrigins.add(origin)
  if (faction && faction !== '0') st.alertedFactions.add(faction)
}

function findHostileMapEntities(
  b: AuthoritativeGuiBridge,
  heroTile: readonly [number, number],
  maxDist: number,
): Array<{ readonly ent: Record<string, unknown>; readonly id: string; readonly name: string; readonly tile: readonly [number, number]; readonly dist: number }> {
  const clientAny = b.client as unknown as {
    map?: { entities?: Array<Record<string, unknown>>; objects?: Array<Record<string, unknown>> }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
  }
  const mapEntities: Array<Record<string, unknown>> = clientAny.world?.entityManager?.entities
    ? [...clientAny.world.entityManager.entities.values()].map(v => v as Record<string, unknown>)
    : ((clientAny.map?.entities ?? clientAny.map?.objects ?? []) as Array<Record<string, unknown>>)
  const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
  const snap = b.controller.viewModel.snapshot as {
    actor?: {
      race?: string
      attributes?: { beauty?: number }
      reputations?: readonly string[]
    }
    npcs?: Array<{ id: string; alive?: boolean; hostile?: boolean }>
  } | null
  const serverHostileIds = new Set(
    (snap?.npcs ?? []).filter(n => n.alive !== false && n.hostile === true).map(n => n.id),
  )
  const st = getState(b)
  const now = performance.now()
  const pcBeauty = snap?.actor?.attributes?.beauty ?? 8
  const pcRace = snap?.actor?.race
  const pcWearingFormalAttire = b
    .getUnifiedInventoryItems()
    .some(it => Boolean(it.equippedSlot) && /smoking jacket|fine suit|elegant dress|fancy dress/i.test(it.label))
  const pcReputationDelta = (snap?.actor?.reputations ?? []).reduce((sum, r) => {
    const s = typeof r === 'string' ? r.toLowerCase() : ''
    if (/hero|savior|champion|friend|blessed/i.test(s)) return sum + 5
    if (/butcher|murder|criminal|thief|villain|cursed/i.test(s)) return sum - 10
    return sum
  }, 0)

  const out: Array<{ readonly ent: Record<string, unknown>; readonly id: string; readonly name: string; readonly tile: readonly [number, number]; readonly dist: number }> = []
  for (const ent of mapEntities) {
    if (clientAny.map && ent.map && ent.map !== clientAny.map) continue
    if (followers.has(ent)) continue
    const base = ent.base as { type?: string; location?: { x?: number; y?: number } } | undefined
    if (!base || base.type !== 'Npc' || !base.location) continue
    if (isEntityDead(ent, b)) continue
    const id = String(ent.sourcePath ?? ent.id ?? '')
    if (!id) continue
    const tx = Math.round(base.location.x ?? 0)
    const ty = Math.round(base.location.y ?? 0)
    const dist = Math.hypot(tx - heroTile[0], ty - heroTile[1])
    if (dist > maxDist) continue

    const name = b.resolveEntityDisplayName(ent)
    if (b.recruitedNpcNames.has(name)) continue
    const critter = ent.critter as
      | {
          flags?: { has?: (f: string) => boolean } | string[]
          stats?: { alignment?: number }
          race?: string
        }
      | undefined
    const hasCritterFlag = (flag: string): boolean =>
      Array.isArray(critter?.flags) ? critter!.flags.includes(flag) : Boolean(critter?.flags?.has?.(flag))
    const npcMeta = ent.npc as
      | {
          reactionBase?: number
          faction?: string
          origin?: string
          socialClass?: string
        }
      | undefined

    const hostEval = evaluateOracleNpcHostility({
      name,
      serverHostile: serverHostileIds.has(id),
      isFollower: followers.has(ent) || b.recruitedNpcNames.has(name),
      isCharmed: (st.charmedEnemies.get(id) ?? 0) > now,
      killOnSight: hasCritterFlag('KillOnSight') || hasCritterFlag('Kos'),
      kosOverride: hasCritterFlag('KosOverride'),
      provoked: st.provokedNpcIds.has(id),
      reactionBase: npcMeta?.reactionBase,
      npcAlignment: critter?.stats?.alignment,
      npcRace: critter?.race,
      npcFaction: npcMeta?.faction,
      npcOrigin: npcMeta?.origin,
      npcSocialClass: npcMeta?.socialClass,
      alertedOrigins: st.alertedOrigins,
      alertedFactions: st.alertedFactions,
      pcBeauty,
      pcWearingFormalAttire,
      pcAlignment: b.pcAlignment,
      pcRace,
      pcReputationDelta,
    })
    if (!hostEval.hostile) continue
    out.push({ ent, id, name, tile: [tx, ty], dist })
  }
  out.sort((a, c) => a.dist - c.dist)
  return out
}

export function startRealtimeAutoAttack(b: AuthoritativeGuiBridge, targetId: string): void {
  if (b.disposed || !targetId) return
  if (b.controller.viewModel.combatMode !== 'realtime') return
  if (b.gameOptions.autoAttack === 'Off') return
  const st = getState(b)
  st.autoAttackTargetId = targetId
  st.lastAutoSwingAt = performance.now()
  startLiveCombatLoop(b)
}

export function stopRealtimeAutoAttack(b: AuthoritativeGuiBridge): void {
  const st = liveCombatStates.get(b)
  if (st) {
    st.autoAttackTargetId = null
  }
}

export function startLiveCombatLoop(b: AuthoritativeGuiBridge): void {
  if (typeof window === 'undefined') return
  const st = getState(b)
  if (st.timerId !== null) return
  st.timerId = window.setInterval(() => {
    if (b.disposed) {
      stopLiveCombatLoop(b)
      return
    }
    void tickLiveCombatWorld(b, st)
  }, 450)
}

export function stopLiveCombatLoop(b: AuthoritativeGuiBridge): void {
  const st = liveCombatStates.get(b)
  if (!st) return
  if (st.timerId !== null && typeof window !== 'undefined') {
    window.clearInterval(st.timerId)
    st.timerId = null
  }
  st.autoAttackTargetId = null
  st.autoAttackBusy = false
  if (b.inCombatMusicActive) {
    b.inCombatMusicActive = false
    b.syncAreaSoundScheme({ inCombat: false })
  }
}

async function tickLiveCombatWorld(b: AuthoritativeGuiBridge, st: LiveCombatState): Promise<void> {
  const vm = b.controller.viewModel
  if (b.latestConversation?.status === 'ready' || b.activeRetailDialogue !== null) {
    st.autoAttackTargetId = null
    cancelAllEntityStepTweens()
    return
  }
  const paused = Boolean((b.client as unknown as { pauseState?: { paused?: boolean } }).pauseState?.paused)
  if (paused) return
  if (vm.combatMode === 'realtime' && b.tacticalSlowMoActive) {
    // 0.5x Tactical Slow-Mo dilates real-time combat simulation ticks cleanly by skipping every odd pulse
    b.tacticalSlowMoSkipParity = !b.tacticalSlowMoSkipParity
    if (b.tacticalSlowMoSkipParity) return
  }
  if (vm.combatMode !== 'realtime') {
    st.autoAttackTargetId = null
    // Auto-initiate Turn-Based combat when a nearby hostile detects the player
    if (!vm.snapshot?.combat.active && vm.healthVial.current > 0) {
      const heroTileTb = getHeroTile(b)
      const nearbyHostiles = findHostileMapEntities(b, heroTileTb, 9.5)
      if (nearbyHostiles.length > 0) {
        const pActorTb = vm.snapshot?.actor
        const prowlSkillTb = pActorTb?.skills.prowling
        const worldHourTb = vm.snapshot?.worldClock?.hour ?? 12
        const spottingHostiles = nearbyHostiles.filter(h => {
          const rec = resolveOamodEntityCombatRecord(b, h.ent, h.name)
          return evaluateOracleProwlDetection({
            prowling: vm.prowling,
            prowlRanks: prowlSkillTb?.ranks ?? 0,
            prowlTraining: prowlSkillTb?.training ?? 'none',
            distanceTiles: h.dist,
            observerPerception: rec.profile.perception,
            worldHour: worldHourTb,
            running: false,
          }).detected
        })
        if (spottingHostiles.length > 0) {
          const enemyIds = spottingHostiles.map(h => h.id)
          const enemySpeeds: Record<string, number> = {}
          for (const h of spottingHostiles) {
            const hVis = (h.ent.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
            enemySpeeds[h.id] = resolveNpcEntityLocomotionMetrics(h.ent, hVis, hVis?.sprite, true, {
              fallbackName: h.name,
            }).effectiveSpeed
          }
          await b
            .dispatchGameplay('start-encounter', {
              mode: vm.combatMode,
              enemyIds,
              enemySpeeds,
            })
            .catch(() => {})
          if (!b.inCombatMusicActive) {
            b.inCombatMusicActive = true
            b.syncAreaSoundScheme({ inCombat: true })
          }
          b.syncPlayerEquipmentAppearance()
          b.pushLog(
            `${spottingHostiles[0]!.name} spotted you — entering ${vm.combatMode === 'fast-turn-based' ? 'Fast Turn-Based' : 'Turn-Based'} combat!`,
          )
          b.scheduleSync(0)
        }
      }
    }
    return
  }

  const now = performance.now()
  const heroTile = getHeroTile(b)
  const heroEntity = (b.client as unknown as { player?: Record<string, unknown> }).player
  const heroHp = vm.healthVial.current
  const heroMaxHp = Math.max(1, vm.healthVial.max)
  const heroFt = vm.fatigueVial.current
  if (heroHp <= 0) {
    st.autoAttackTargetId = null
    return
  }

  // 0.5x / RTWP Auto-Pause check when a recruited follower drops below 25% HP in singleplayer Real-Time
  if (
    b.autoPauseConfig.followerCriticalHp &&
    vm.snapshot?.hostRules?.ruleset?.tacticalSlowMoAndAutoPause !== false &&
    (vm.snapshot?.partyActors?.length ?? 1) <= 1
  ) {
    for (const fname of b.recruitedNpcNames) {
      const fstat = b.retailCombatStats.get(`follower:${fname}`)
      if (fstat && fstat.hp > 0 && fstat.maxHp > 0 && fstat.hp / fstat.maxHp < 0.25) {
        b.triggerTacticalAutoPause(`${fname} is critically wounded (${fstat.hp}/${fstat.maxHp} HP)!`)
        break
      }
    }
  }

  // 0a. Fatigue = 0 Unconsciousness check
  const nextUnconscious = evaluateFatigueUnconsciousness(heroFt, st.heroUnconscious)
  if (nextUnconscious !== st.heroUnconscious) {
    st.heroUnconscious = nextUnconscious
    if (nextUnconscious) {
      st.autoAttackTargetId = null
      if (heroEntity) playTransientAnim(heroEntity, 'FallDown', 'S', 1400)
      spawnFloatingCombatText(b, heroTile[0], heroTile[1], 'UNCONSCIOUS!', 'status')
      b.pushLog('Exhaustion overwhelms you — you collapse unconscious until Fatigue recovers!')
    } else {
      spawnFloatingCombatText(b, heroTile[0], heroTile[1], 'RECOVERED', 'heal')
      b.pushLog('You regain consciousness as your Fatigue recovers.')
    }
  }
  if (st.heroUnconscious) {
    void b.dispatchGameplay('use-consumable', { item: 'fatigue-recovery-tick', hpRestore: 0, fatigueRestore: 3 }).catch(() => {})
    return
  }

  // 0b. Invisibility sprite cloak sync
  const isInvisible = st.invisibilityUntil > now
  const heroIso = (
    heroEntity?.visual as { classes?: { current?: { sprite?: { iso?: { alpha?: number } } } } } | undefined
  )?.classes?.current?.sprite?.iso
  if (heroIso && typeof heroIso.alpha === 'number') {
    heroIso.alpha = isInvisible ? 0.28 : vm.prowling ? 0.55 : 1
  }

  // 0c. Persistent Spell Ground Hazards (Wall of Fire / Force / Entangle DoT tick)
  for (let i = st.groundHazards.length - 1; i >= 0; i--) {
    const hz = st.groundHazards[i]!
    if (now >= hz.expiresAt) {
      st.groundHazards.splice(i, 1)
      continue
    }
    const victims = findHostileMapEntities(b, hz.tile, hz.radiusTiles)
    for (const v of victims) {
      if (hz.rootOnly) {
        b.retailEnemyStatuses.set(v.id, { stunnedUntil: now + 1200 })
      } else if (hz.dotDamage > 0) {
        let eStat = b.retailCombatStats.get(v.id)
        if (!eStat) {
          const vRec = resolveOamodEntityCombatRecord(b, v.ent, v.name)
          eStat = { hp: vRec.initialHp, maxHp: vRec.maxHp }
          b.retailCombatStats.set(v.id, eStat)
        }
        eStat.hp = Math.max(0, eStat.hp - hz.dotDamage)
        flashActorSprite(v.ent, 0xff6622, 140)
        spawnFloatingCombatText(b, v.tile[0], v.tile[1], `-${hz.dotDamage}`, 'spell')
      }
    }
  }

  // 1. Continuous Real-Time Player Auto-Attack Loop (respects `.oamod` weapon speed, STAT_SPEED, Encumbrance & Haste!)
  const equippedWeapon =
    b.localEquippedSlots.get('weapon') ??
    (b.latestInventory?.items ?? []).find(i => i.equippedSlot === 'weapon')
  const snapActorForSpeed = b.controller.viewModel.snapshot?.actor
  const wepProf = resolveOamodWeaponCombatProfile(b, equippedWeapon, snapActorForSpeed?.aptitude ?? 0)
  const equippedLabels: string[] = []
  for (const eq of b.localEquippedSlots.values()) {
    if (eq?.label) equippedLabels.push(eq.label)
  }
  const maintainedSpellsForSpeed = [
    ...(snapActorForSpeed?.maintainedSpells ?? []).map(ms => String(ms.spellId)),
    ...(st.hasteUntil > now ? ['haste'] : []),
  ]
  const carrying = b.latestInventory?.carrying
  const playerSpeedLoco = computeRuntimeLocomotionMetrics({
    dexterity: snapActorForSpeed?.attributes.dexterity ?? 8,
    strength: snapActorForSpeed?.attributes.strength ?? 8,
    carriedWeight: carrying && carrying.supported ? carrying.weight : 0,
    maxCarryCapacity: carrying && carrying.supported ? carrying.capacity : 0,
    raceOrSpecies: snapActorForSpeed?.race ?? 'Human',
    fatiguePoints: b.controller.viewModel.fatigueVial.current,
    maintainedSpellIds: maintainedSpellsForSpeed,
    equippedItemNames: equippedLabels,
  })
  const weaponSwingMs = computeRuntimeAttackCadenceMs({
    effectiveSpeed: playerSpeedLoco.effectiveSpeed,
    baseSwingMs: wepProf.swingIntervalMs,
    weaponSpeed: wepProf.weaponSpeed,
  })
  if (st.autoAttackTargetId && !st.autoAttackBusy && now - st.lastAutoSwingAt >= weaponSwingMs) {
    const swungTargetId = st.autoAttackTargetId
    const stat = b.retailCombatStats.get(swungTargetId)
    if (stat && stat.hp <= 0) {
      st.autoAttackTargetId = null
    } else {
      st.autoAttackBusy = true
      st.lastAutoSwingAt = now
      try {
        const res = await b.attackWorldEntity(swungTargetId, { fromAutoAttack: true })
        if ((!res.ok || res.killed) && st.autoAttackTargetId === swungTargetId) {
          st.autoAttackTargetId = null
        }
      } catch {
        if (st.autoAttackTargetId === swungTargetId) {
          st.autoAttackTargetId = null
        }
      } finally {
        st.autoAttackBusy = false
      }
    }
  }

  // 2. Oracle Perception (Prowl/Sight/Hearing), Wounded Fleeing (Goal 25), & Melee/Ranged Enemy Attacks
  const pActor = b.controller.viewModel.snapshot?.actor

  // 2a. Passive Spot-Trap Scan & Armed Floor-Trap Detonation
  const clientAnyTrap = b.client as unknown as {
    map?: { entities?: Array<Record<string, unknown>>; objects?: Array<Record<string, unknown>> }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
  }
  const trapPool = clientAnyTrap.world?.entityManager?.entities
    ? [...clientAnyTrap.world.entityManager.entities.values()].map(v => v as Record<string, unknown>)
    : (clientAnyTrap.map?.entities ?? clientAnyTrap.map?.objects ?? [])
  const spotTrapSkill = (pActor?.skills as Record<string, { ranks?: number; training?: 'none' | 'apprentice' | 'expert' | 'master' }> | undefined)?.['spot-trap']
  for (const ent of trapPool) {
    if (clientAnyTrap.map && ent.map && ent.map !== clientAnyTrap.map) continue
    const base = ent.base as
      | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
      | undefined
    if (!base || base.type !== 'Trap' || !base.location) continue
    if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
    const sp = String(ent.sourcePath ?? ent.id ?? '')
    if (!sp || b.disarmedWorldTrapIds.has(sp)) continue
    const tx = Math.round(base.location.x ?? 0)
    const ty = Math.round(base.location.y ?? 0)
    const dist = Math.hypot(tx - heroTile[0], ty - heroTile[1])
    if (dist > 14) continue

    if (!b.spottedWorldTrapIds.has(sp)) {
      const spot = evaluateOracleTrapSpot({
        perception: pActor?.attributes.perception ?? 8,
        spotTrapRanks: spotTrapSkill?.ranks ?? 0,
        spotTrapTraining: spotTrapSkill?.training ?? 'none',
        distanceTiles: dist,
        trapDifficulty: 12,
      })
      if (spot.spotted) {
        b.spottedWorldTrapIds.add(sp)
        playWorldSfx(b, 'sfx:trap-arm', [tx, ty])
        spawnFloatingCombatText(b, tx, ty, 'TRAP SPOTTED!', 'status')
        b.pushLog(`Spotted an armed floor trap nearby! Click the ⚠ marker to disarm it.`)
        b.scheduleSync(0)
      }
    }

    if (dist <= 1.25) {
      b.disarmedWorldTrapIds.add(sp)
      b.spottedWorldTrapIds.delete(sp)
      flashActorSprite(heroEntity, 0xff5522, 220)
      playWorldSfx(b, 'sfx:trap-trigger', heroTile)
      spawnImpactBurst(b, heroTile[0], heroTile[1], 'fire')
      spawnFloatingCombatText(b, heroTile[0], heroTile[1], '-8 TRAP!', 'enemy-hit')
      b.pushLog('Triggered an armed floor trap for 8 damage!')
      void b.dispatchGameplay('drain-fatigue', { amount: 0, hpDamage: 8 }).catch(() => {})
      b.scheduleSync(0)
    }
  }
  const prowlSkill = pActor?.skills.prowling
  const worldHour = b.controller.viewModel.snapshot?.worldClock?.hour ?? 12
  const candidateHostiles = findHostileMapEntities(b, heroTile, 10)
  const hostiles: typeof candidateHostiles = []
  for (const enemy of candidateHostiles) {
    if ((st.charmedEnemies.get(enemy.id) ?? 0) > now) continue
    // Sanctuary (White Necromantic Tier 4) repels undead & demonic attackers while maintained
    const hasSanctuary = (pActor?.maintainedSpells ?? []).some(ms => Number(ms.spellId) === 63)
    if (hasSanctuary && /zombie|skeleton|ghoul|lich|undead|demon|fiend|spirit|ghost/i.test(enemy.name)) {
      continue
    }
    // Check player-deployed Mechanical Traps (Spike Trap / Bear Trap)
    for (const pt of st.deployedPlayerTraps) {
      if (!pt.armed) continue
      if (Math.hypot(enemy.tile[0] - pt.tile[0], enemy.tile[1] - pt.tile[1]) <= pt.radiusTiles) {
        pt.armed = false
        let eStat = b.retailCombatStats.get(enemy.id)
        if (!eStat) {
          const tRec = resolveOamodEntityCombatRecord(b, enemy.ent, enemy.name)
          eStat = { hp: tRec.initialHp, maxHp: tRec.maxHp }
          b.retailCombatStats.set(enemy.id, eStat)
        }
        eStat.hp = Math.max(0, eStat.hp - pt.hpDamage)
        playWorldSfx(b, 'sfx:trap-trigger', pt.tile)
        spawnImpactBurst(b, pt.tile[0], pt.tile[1], 'melee')
        flashActorSprite(enemy.ent, 0xff4422, 220)
        spawnFloatingCombatText(b, enemy.tile[0], enemy.tile[1], `SNAP! -${pt.hpDamage}`, 'crit')
        if (pt.immobilizeMs > 0 && eStat.hp > 0) {
          b.retailEnemyStatuses.set(enemy.id, {
            ...(b.retailEnemyStatuses.get(enemy.id) ?? {}),
            stunnedUntil: now + pt.immobilizeMs,
          })
          spawnFloatingCombatText(b, enemy.tile[0], enemy.tile[1], 'TRAPPED!', 'status', { offsetY: -22, delayMs: 90 })
        }
        void b
          .dispatchGameplay('deploy-mechanical-trap', {
            action: 'trigger',
            trapId: pt.id,
            trapName: pt.name,
            targetName: enemy.name,
          })
          .catch(() => {})
        b.pushLog(`${enemy.name} stepped onto ${pt.name} and suffered ${pt.hpDamage} damage!`)
        if (eStat.hp <= 0) {
          playWorldSfx(b, resolveOracleCreatureDeathSfx(enemy.name), enemy.tile)
          const critter = (enemy.ent.critter ?? {}) as { deathTime?: number }
          critter.deathTime = 1
          const eBase = enemy.ent.base as { health?: { damage?: number }; flags?: { add?: (f: string) => void } } | undefined
          if (eBase?.health) eBase.health.damage = 32000
          eBase?.flags?.add?.('Flat')
          eBase?.flags?.add?.('NoBlock')
          b.pushLog(`${pt.name} slew ${enemy.name}!`)
        }
        b.scheduleSync(0)
      }
    }
    if (isEntityDead(enemy.ent, b)) {
      cancelEntityStepTween(enemy.ent)
      continue
    }
    const enemyRec = resolveOamodEntityCombatRecord(b, enemy.ent, enemy.name)
    let stat = b.retailCombatStats.get(enemy.id)
    if (!stat) {
      stat = { hp: enemyRec.initialHp, maxHp: enemyRec.maxHp }
      b.retailCombatStats.set(enemy.id, stat)
    }
    const profile = enemyRec.fromOamodPrototype
      ? enemyRec.profile
      : classifyNpcCombatProfile(enemy.name, stat.maxHp)
    const det = evaluateOracleProwlDetection({
      prowling: vm.prowling || isInvisible,
      prowlRanks: isInvisible ? 20 : (prowlSkill?.ranks ?? 0),
      prowlTraining: isInvisible ? 'master' : (prowlSkill?.training ?? 'none'),
      distanceTiles: enemy.dist,
      observerPerception: profile.perception,
      worldHour,
      running: Boolean((b as unknown as { playerRunMode?: boolean }).playerRunMode),
    })
    if (!det.detected) continue
    if (vm.prowling) {
      const lastSpot = st.lastSpottedAlertAt.get(enemy.id) ?? 0
      if (now - lastSpot >= 5000) {
        st.lastSpottedAlertAt.set(enemy.id, now)
        spawnFloatingCombatText(b, enemy.tile[0], enemy.tile[1], det.reason === 'heard' ? 'HEARD!' : 'SPOTTED!', 'status')
        b.pushLog(`${enemy.name} ${det.reason === 'heard' ? 'hears' : 'spots'} you despite Prowling!`)
      }
    }
    hostiles.push(enemy)

    const status = b.retailEnemyStatuses.get(enemy.id)
    const eVisForSpeed = (enemy.ent.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
    const enemyLoco = resolveNpcEntityLocomotionMetrics(enemy.ent, eVisForSpeed, eVisForSpeed?.sprite, true, {
      fallbackName: enemy.name,
      crippledLegs: (status?.crippledLegsUntil ?? 0) > now,
      slowed: (status?.slowedUntil ?? 0) > now,
    })
    const enemyAttackCooldownMs = computeRuntimeAttackCadenceMs({
      effectiveSpeed: enemyLoco.effectiveSpeed,
      baseSwingMs: 1350,
      slowed: (status?.slowedUntil ?? 0) > now,
    })
    const lastAct = st.lastEnemyAttackAt.get(enemy.id) ?? 0
    if (now - lastAct < enemyAttackCooldownMs) continue

    if (status && ((status.stunnedUntil ?? 0) > now || (status.knockedDownUntil ?? 0) > now)) {
      cancelEntityStepTween(enemy.ent)
      st.lastEnemyAttackAt.set(enemy.id, now)
      spawnFloatingCombatText(
        b,
        enemy.tile[0],
        enemy.tile[1],
        (status.knockedDownUntil ?? 0) > now ? 'PRONE' : 'STUNNED',
        'status',
      )
      continue
    }

    // Goal 25 Fleeing / Morale break when badly wounded (<= 20% HP)
    if (
      stat &&
      shouldNpcFlee({
        hp: stat.hp,
        maxHp: stat.maxHp,
        fearless: profile.fearless,
        alreadyFleeing: st.fleeingEnemies.has(enemy.id),
      })
    ) {
      st.lastEnemyAttackAt.set(enemy.id, now)
      const firstFlee = !st.fleeingEnemies.has(enemy.id)
      st.fleeingEnemies.add(enemy.id)
      const fleeTile = computeFleeStepTile(enemy.tile, heroTile, 2)
      const fleeDist = Math.max(1, Math.hypot(fleeTile[0] - enemy.tile[0], fleeTile[1] - enemy.tile[1]))
      const eVis = (enemy.ent.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
      const fleeLoco = resolveNpcEntityLocomotionMetrics(enemy.ent, eVis, eVis?.sprite, true, {
        fallbackName: enemy.name,
        crippledLegs: (status?.crippledLegsUntil ?? 0) > now,
        slowed: (status?.slowedUntil ?? 0) > now,
      })
      const fleeStepMs = Math.max(160, Math.min(1200, Math.round(fleeDist * fleeLoco.msPerEuclideanTile)))
      const awayDir = compassDirectionForDelta(fleeTile[0] - enemy.tile[0], fleeTile[1] - enemy.tile[1])
      playTransientAnim(enemy.ent, 'Run', awayDir, fleeStepMs + 30)
      stepEntityToTile(b, enemy.ent, fleeTile, fleeStepMs)
      if (firstFlee) {
        spawnFloatingCombatText(b, fleeTile[0], fleeTile[1], 'FLEEING!', 'status')
        b.pushLog(`${enemy.name} is badly wounded and flees in panic!`)
      }
      b.scheduleSync(0)
      continue
    }

    if (enemy.dist > profile.attackRange) {
      const eVis = (enemy.ent.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
      const chaseLoco = resolveNpcEntityLocomotionMetrics(enemy.ent, eVis, eVis?.sprite, true, {
        fallbackName: enemy.name,
        crippledLegs: (status?.crippledLegsUntil ?? 0) > now,
        slowed: (status?.slowedUntil ?? 0) > now,
      })
      const basePursuitCadenceMs = Math.max(150, Math.min(1100, chaseLoco.msPerEuclideanTile))
      const lastPursuit = st.lastPursuitAt.get(enemy.id) ?? 0
      if (now - lastPursuit >= basePursuitCadenceMs) {
        const nextTile = computePursuitStepTile(enemy.tile, heroTile, 1)
        const stepDist = Math.max(1, Math.hypot(nextTile[0] - enemy.tile[0], nextTile[1] - enemy.tile[1]))
        const chaseStepMs = Math.max(150, Math.min(1300, Math.round(stepDist * chaseLoco.msPerEuclideanTile)))
        st.lastPursuitAt.set(enemy.id, now + (chaseStepMs - basePursuitCadenceMs))
        if (nextTile[0] !== enemy.tile[0] || nextTile[1] !== enemy.tile[1]) {
          const chaseDir = compassDirectionForDelta(nextTile[0] - enemy.tile[0], nextTile[1] - enemy.tile[1])
          playTransientAnim(enemy.ent, 'Run', chaseDir, chaseStepMs + 25)
          stepEntityToTile(b, enemy.ent, nextTile, chaseStepMs)
          if (!st.aggroAlertedIds.has(enemy.id)) {
            st.aggroAlertedIds.add(enemy.id)
            spawnFloatingCombatText(b, nextTile[0], nextTile[1], 'HOSTILE!', 'enemy-hit')
            b.pushLog(`${enemy.name} spots you and charges!`)
            b.scheduleSync(0)
          }
        }
      }
      continue
    }
    st.lastEnemyAttackAt.set(enemy.id, now)
    // Original Arcanum parity: if a living summoned ally/construct is closer to the enemy than the hero,
    // the enemy targets and damages the summon (which can die and vanish without dropping summoned gear).
    const summonHandles = getSummonedAllyWorldHandles(b)
    let targetSummon: { ally: (typeof b.summonedAllies)[number]; handle: SummonedAllyWorldRef; dist: number } | null = null
    for (const ally of b.summonedAllies) {
      if (ally.hp <= 0) continue
      const h = summonHandles.get(ally.id)
      if (!h) continue
      const sDist = Math.hypot(h.baseLocation.x - enemy.tile[0], h.baseLocation.y - enemy.tile[1])
      if (sDist <= Math.max(2.2, profile.attackRange) && sDist < enemy.dist) {
        if (!targetSummon || sDist < targetSummon.dist) {
          targetSummon = { ally, handle: h, dist: sDist }
        }
      }
    }
    if (targetSummon) {
      const sTile: readonly [number, number] = [
        Math.round(targetSummon.handle.baseLocation.x),
        Math.round(targetSummon.handle.baseLocation.y),
      ]
      const sDir = compassDirectionForDelta(sTile[0] - enemy.tile[0], sTile[1] - enemy.tile[1])
      playTransientAnim(enemy.ent, 'Attack', sDir, 380)
      const sDmg = rollOamodMultiChannelDamage(enemyRec.channelLower, enemyRec.channelUpper).finalDamage
      targetSummon.ally.hp = Math.max(0, targetSummon.ally.hp - sDmg)
      flashActorSprite(targetSummon.handle.entity, 0xff4433, 180)
      const sCue = (profile.role === 'melee' ? resolveOracleCreatureAttackSfx(enemy.name) : null) ?? profile.sfxId
      playWorldSfx(b, sCue, sTile)
      spawnImpactBurst(b, sTile[0], sTile[1], 'melee')
      spawnFloatingCombatText(b, sTile[0], sTile[1], `-${sDmg}`, 'enemy-hit')
      if (targetSummon.ally.hp <= 0) {
        const deadAlly = targetSummon.ally
        const idx = b.summonedAllies.indexOf(deadAlly)
        if (idx >= 0) b.summonedAllies.splice(idx, 1)
        if (deadAlly.spellInstanceId) {
          void b.dispatchGameplay('cancel-maintained-spell', { instanceId: deadAlly.spellInstanceId }).catch(() => {})
        }
        syncSummonedAllySprites(b)
        b.pushLog(
          deadAlly.kind === 'automaton' || deadAlly.kind === 'arachnid'
            ? `${enemy.name} destroys ${deadAlly.name}!`
            : `${enemy.name} slays ${deadAlly.name}! Its summoned form dissolves.`,
        )
      } else {
        b.pushLog(
          `${enemy.name} strikes ${targetSummon.ally.name} for ${sDmg} damage (${targetSummon.ally.hp}/${targetSummon.ally.maxHp} HP)!`,
        )
      }
      b.scheduleSync(0)
      continue
    }

    // Also allow enemies to target a closer living recruited follower (Virgil, Sogg, Magnus, etc.)
    let targetFollower: { name: string; ent: Record<string, unknown>; tile: readonly [number, number]; dist: number; stat: { hp: number; maxHp: number } } | null = null
    for (const fName of b.recruitedNpcNames) {
      const fStat = getRecruitedFollowerStat(b, fName)
      if (fStat.hp <= 0) continue
      const fEnt = b.recruitedFollowerEntities.get(fName)
      const fLoc = (fEnt?.base as { location?: { x?: number; y?: number } } | undefined)?.location
      if (!fEnt || !fLoc) continue
      const fx = Math.round(fLoc.x ?? 0)
      const fy = Math.round(fLoc.y ?? 0)
      const fDist = Math.hypot(fx - enemy.tile[0], fy - enemy.tile[1])
      if (fDist <= Math.max(2.2, profile.attackRange) && fDist < enemy.dist) {
        if (!targetFollower || fDist < targetFollower.dist) {
          targetFollower = { name: fName, ent: fEnt, tile: [fx, fy], dist: fDist, stat: fStat }
        }
      }
    }
    if (targetFollower) {
      const fDir = compassDirectionForDelta(targetFollower.tile[0] - enemy.tile[0], targetFollower.tile[1] - enemy.tile[1])
      playTransientAnim(enemy.ent, 'Attack', fDir, 380)
      const fRec = resolveOamodEntityCombatRecord(b, targetFollower.ent, targetFollower.name)
      const fDmg = rollOamodMultiChannelDamage(enemyRec.channelLower, enemyRec.channelUpper, fRec.resistance).finalDamage
      targetFollower.stat.hp = Math.max(0, targetFollower.stat.hp - fDmg)
      flashActorSprite(targetFollower.ent, 0xff4433, 180)
      const fCue = (profile.role === 'melee' ? resolveOracleCreatureAttackSfx(enemy.name) : null) ?? profile.sfxId
      playWorldSfx(b, fCue, targetFollower.tile)
      spawnImpactBurst(b, targetFollower.tile[0], targetFollower.tile[1], 'melee')
      spawnFloatingCombatText(b, targetFollower.tile[0], targetFollower.tile[1], `-${fDmg}`, 'enemy-hit')
      if (targetFollower.stat.hp <= 0) {
        const fVis = (
          targetFollower.ent.visual as
            | { classes?: { current?: { animation?: string; sprite?: { change?: (v: unknown) => Promise<void> } } } }
            | undefined
        )?.classes?.current
        if (fVis) {
          fVis.animation = 'FallDown'
          void fVis.sprite?.change?.(fVis)?.catch?.(() => {})
        }
        b.pushLog(`${enemy.name} strikes down ${targetFollower.name}! Use Revive or Resurrect to restore them.`)
      } else {
        b.pushLog(
          `${enemy.name} strikes ${targetFollower.name} for ${fDmg} damage (${targetFollower.stat.hp}/${targetFollower.stat.maxHp} HP)!`,
        )
      }
      b.scheduleSync(0)
      continue
    }

    const dir = compassDirectionForDelta(heroTile[0] - enemy.tile[0], heroTile[1] - enemy.tile[1])
    playTransientAnim(enemy.ent, 'Attack', dir, 380)

    if (profile.projectileKind) {
      const tracerStyle =
        profile.projectileKind === 'arrow'
          ? 'bow'
          : profile.projectileKind === 'bullet'
            ? 'firearm'
            : profile.projectileKind === 'lightning'
              ? 'arcane'
              : 'fire'
      spawnProjectileTracer(b, enemy.tile, heroTile, tracerStyle)
    }

    const playerResProfile = estimatePlayerResistanceProfile(b)
    const enemyDmgRoll = rollOamodMultiChannelDamage(enemyRec.channelLower, enemyRec.channelUpper, playerResProfile)
    const rawEnemyDmg = enemyDmgRoll.rawTotal
    const queuedFateDef = pActor?.queuedFateAction
    if (queuedFateDef === 'auto-dodge' || queuedFateDef === 'critical-miss' || queuedFateDef === 'critical-miss-avoid') {
      void b.dispatchGameplay('fate-consume', { action: queuedFateDef }).catch(() => {})
      playWorldSfx(b, profile.role === 'melee' ? 'sfx:swing-light' : profile.sfxId, heroTile)
      spawnImpactBurst(b, heroTile[0], heroTile[1], 'heal')
      spawnFloatingCombatText(
        b,
        heroTile[0],
        heroTile[1],
        queuedFateDef === 'auto-dodge' ? 'FATE: AUTO-DODGE!' : 'FATE: CRIT MISS!',
        'status',
      )
      b.pushLog(`Fate Point spent — ${enemy.name}'s attack completely misses!`)
      b.scheduleSync(0)
      continue
    }
    const defRes = computeOraclePlayerDefense(
      rawEnemyDmg,
      playerResProfile.normal,
      pActor?.skills.dodge?.ranks ?? 0,
      pActor?.attributes.dexterity ?? 8,
      pActor?.attributes.intelligence ?? 8,
      undefined,
      {
        playerArmorClass: estimatePlayerArmorClass(b),
        enemyAttackEffectiveness: enemyRec.attackEffectiveness,
      },
    )
    if (defRes.dodged) {
      playWorldSfx(b, profile.role === 'melee' ? 'sfx:swing-light' : profile.sfxId, heroTile)
      const callout = defRes.outcome === 'dodged' ? 'DODGED!' : 'MISSED!'
      spawnFloatingCombatText(b, heroTile[0], heroTile[1], callout, 'status')
      b.pushLog(
        defRes.outcome === 'dodged'
          ? `You dodged ${enemy.name}'s ${profile.role === 'melee' ? 'attack' : 'shot'}!`
          : `${enemy.name}'s ${profile.role === 'melee' ? 'attack' : 'shot'} glances off your defenses!`,
      )
      b.scheduleSync(0)
      continue
    }
    const enemyDmg = Math.max(1, enemyDmgRoll.finalDamage)
    if (st.reflectiveShieldUntil > now && profile.role !== 'melee') {
      const reflected = Math.max(1, Math.round(enemyDmg * 0.5))
      let eStat = b.retailCombatStats.get(enemy.id)
      if (!eStat) {
        eStat = { hp: 16, maxHp: 16 }
        b.retailCombatStats.set(enemy.id, eStat)
      }
      eStat.hp = Math.max(0, eStat.hp - reflected)
      spawnImpactBurst(b, enemy.tile[0], enemy.tile[1], 'arcane')
      spawnFloatingCombatText(b, enemy.tile[0], enemy.tile[1], `REFLECT -${reflected}`, 'spell')
      b.pushLog(`Reflective Shield bounces ${reflected} damage back at ${enemy.name}!`)
    }
    const rtEquippedTorso = b.localEquippedSlots.get('torso')
    if (rtEquippedTorso) b.degradeItemDurability(rtEquippedTorso, 1)
    flashActorSprite(heroEntity, 0xff4433, 180)
    const enemyAttackCue =
      (profile.role === 'melee' ? resolveOracleCreatureAttackSfx(enemy.name) : null) ?? profile.sfxId
    playWorldSfx(b, enemyAttackCue, heroTile)
    spawnImpactBurst(b, heroTile[0], heroTile[1], profile.role === 'caster' ? 'arcane' : profile.role === 'melee' ? 'melee' : 'ranged')
    spawnFloatingCombatText(b, heroTile[0], heroTile[1], `-${enemyDmg}`, 'enemy-hit')
    b.pushLog(
      profile.role === 'melee'
        ? `${enemy.name} strikes you for ${enemyDmg} damage!`
        : `${enemy.name} hits you from range for ${enemyDmg} damage!`,
    )
    void b.dispatchGameplay('drain-fatigue', { amount: 0, hpDamage: enemyDmg }).catch(() => {})
    b.scheduleSync(0)
  }

  // 3. Active Follower Healing AI (Virgil / Healers cast level-scaled Minor/Major Healing when hero < 75% HP)
  const heroLvNow = pActor?.level ?? 1
  if (heroHp < heroMaxHp * 0.75 && now - st.lastFollowerHealAt >= 4200 && b.recruitedNpcNames.size > 0) {
    for (const fName of b.recruitedNpcNames) {
      if (!shouldFollowerHeal(b.recruitedFollowerOrders.get(fName))) continue
      const fProg = computeOracleFollowerProgression({
        name: fName,
        baseLevel: 1,
        heroLevel: heroLvNow,
        baseAttributes: { strength: 8, dexterity: 9, constitution: 8, willpower: 9 },
      })
      if (!fProg.healSpellName || fProg.healAmount <= 0) continue
      const fEnt = b.recruitedFollowerEntities.get(fName)
      if (!fEnt) continue
      const fLoc = (fEnt.base as { location?: { x?: number; y?: number } } | undefined)?.location
      if (!fLoc) continue
      const fx = Math.round(fLoc.x ?? 0)
      const fy = Math.round(fLoc.y ?? 0)
      if (Math.hypot(fx - heroTile[0], fy - heroTile[1]) > 8.5) continue
      st.lastFollowerHealAt = now
      const dir = compassDirectionForDelta(heroTile[0] - fx, heroTile[1] - fy)
      playTransientAnim(fEnt, 'Attack', dir, 380)
      flashActorSprite(heroEntity, 0x55ff99, 240)
      spawnImpactBurst(b, heroTile[0], heroTile[1], 'heal')
      spawnFloatingCombatText(b, heroTile[0], heroTile[1], `+${fProg.healAmount} ${fProg.healSpellName}`, 'heal')
      if (fProg.curesPoison && b.poisonLevel > 0) {
        b.poisonLevel = 0
        void b.dispatchGameplay('poison-tick', { cure: true }).catch(() => {})
      }
      b.pushLog(`${fName} (Lv ${fProg.level}) casts ${fProg.healSpellName} on you (+${fProg.healAmount} HP)!`)
      void b.dispatchGameplay('use-consumable', { item: 'minor-healing-spell', hpRestore: fProg.healAmount }).catch(() => {})
      b.scheduleSync(0)
      break
    }
  }

  // 3b. Active Follower Healing AI for wounded recruited followers (when hero is healthy)
  if (heroHp >= heroMaxHp * 0.75 && now - st.lastFollowerHealAt >= 4200 && b.recruitedNpcNames.size > 0) {
    let healerName: string | null = null
    for (const fName of b.recruitedNpcNames) {
      if (getRecruitedFollowerStat(b, fName).hp <= 0) continue
      if (shouldFollowerHeal(b.recruitedFollowerOrders.get(fName)) && /virgil|jayna|dante|arronax|raven/i.test(fName)) {
        healerName = fName
        break
      }
    }
    if (healerName) {
      for (const patientName of b.recruitedNpcNames) {
        const pStat = getRecruitedFollowerStat(b, patientName)
        if (pStat.hp <= 0 || pStat.hp >= pStat.maxHp * 0.75) continue
        st.lastFollowerHealAt = now
        const healAmt = 8
        pStat.hp = Math.min(pStat.maxHp, pStat.hp + healAmt)
        const pEnt = b.recruitedFollowerEntities.get(patientName)
        const pLoc = (pEnt?.base as { location?: { x?: number; y?: number } } | undefined)?.location
        const pTile: readonly [number, number] = pLoc ? [Math.round(pLoc.x ?? 0), Math.round(pLoc.y ?? 0)] : heroTile
        if (pEnt) flashActorSprite(pEnt, 0x55ff99, 240)
        playWorldSfx(b, 'sfx:spell:minor-healing', pTile)
        spawnImpactBurst(b, pTile[0], pTile[1], 'heal')
        spawnFloatingCombatText(b, pTile[0], pTile[1], `+${healAmt} Minor Healing`, 'heal')
        b.pushLog(
          healerName === patientName
            ? `${healerName} casts Minor Healing on himself (+${healAmt} HP, ${pStat.hp}/${pStat.maxHp})!`
            : `${healerName} casts Minor Healing on ${patientName} (+${healAmt} HP, ${pStat.hp}/${pStat.maxHp})!`,
        )
        b.scheduleSync(0)
        break
      }
    }
  }

  // 4. Active Follower Combat AI (engaged followers autonomously pursue and swing at nearby hostiles)
  if (hostiles.length > 0 && b.recruitedNpcNames.size > 0) {
    for (const fName of b.recruitedNpcNames) {
      const fEnt = b.recruitedFollowerEntities.get(fName)
      if (getRecruitedFollowerStat(b, fName).hp <= 0) {
        if (fEnt) cancelEntityStepTween(fEnt)
        continue
      }
      if (!shouldFollowerAttack(b.recruitedFollowerOrders.get(fName))) {
        if (fEnt) cancelEntityStepTween(fEnt)
        continue
      }
      if (!fEnt) continue
      const fLoc = (fEnt.base as { location?: { x?: number; y?: number } } | undefined)?.location
      if (!fLoc) continue
      const fx = Math.round(fLoc.x ?? 0)
      const fy = Math.round(fLoc.y ?? 0)
      let primaryTarget: (typeof hostiles)[number] | null = null
      let fDist = Infinity
      for (const h of hostiles) {
        if (isEntityDead(h.ent, b)) continue
        const d = Math.hypot(h.tile[0] - fx, h.tile[1] - fy)
        if (d <= 12 && d < fDist) {
          primaryTarget = h
          fDist = d
        }
      }
      if (!primaryTarget) continue
      const fVis = (fEnt.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
      const fLoco = resolveNpcEntityLocomotionMetrics(fEnt, fVis, fVis?.sprite, true, { fallbackName: fName })
      if (fDist > 2.4) {
        const fPursuitCadenceMs = Math.max(160, Math.min(1000, fLoco.msPerEuclideanTile))
        const lastStep = st.lastPursuitAt.get(`follower:${fName}`) ?? 0
        if (now - lastStep >= fPursuitCadenceMs) {
          const nextTile = computePursuitStepTile([fx, fy], primaryTarget.tile, 1)
          const stepDist = Math.max(1, Math.hypot(nextTile[0] - fx, nextTile[1] - fy))
          const stepMs = Math.max(160, Math.min(1200, Math.round(stepDist * fLoco.msPerEuclideanTile)))
          st.lastPursuitAt.set(`follower:${fName}`, now + (stepMs - fPursuitCadenceMs))
          if (nextTile[0] !== fx || nextTile[1] !== fy) {
            const cDir = compassDirectionForDelta(nextTile[0] - fx, nextTile[1] - fy)
            playTransientAnim(fEnt, 'Run', cDir, stepMs + 25)
            stepEntityToTile(b, fEnt, nextTile, stepMs)
          }
        }
        continue
      }
      const fSwingCadenceMs = computeRuntimeAttackCadenceMs({
        effectiveSpeed: fLoco.effectiveSpeed,
        baseSwingMs: 1200,
      })
      const lastSwing = st.lastFollowerAttackAt.get(fName) ?? 0
      if (now - lastSwing < fSwingCadenceMs) continue
      st.lastFollowerAttackAt.set(fName, now)

      const dir = compassDirectionForDelta(primaryTarget.tile[0] - fx, primaryTarget.tile[1] - fy)
      playTransientAnim(fEnt, 'Attack', dir, 360)
      const fProg = computeOracleFollowerProgression({
        name: fName,
        baseLevel: 1,
        heroLevel: heroLvNow,
        baseAttributes: { strength: 9, dexterity: 9, constitution: 9 },
      })
      const bonus = b.computeCompanionWeaponBonus(fName).bonus
      const dmg = Math.max(4, 6 + bonus + fProg.meleeDamageBonus)
      const targetRec = resolveOamodEntityCombatRecord(b, primaryTarget.ent, primaryTarget.name)
      let enemyStat = b.retailCombatStats.get(primaryTarget.id)
      if (!enemyStat) {
        enemyStat = { hp: targetRec.initialHp, maxHp: targetRec.maxHp }
        b.retailCombatStats.set(primaryTarget.id, enemyStat)
      }
      enemyStat.hp = Math.max(0, enemyStat.hp - dmg)
      flashActorSprite(primaryTarget.ent, 0xff8844, 160)
      spawnImpactBurst(b, primaryTarget.tile[0], primaryTarget.tile[1], 'melee')
      spawnFloatingCombatText(b, primaryTarget.tile[0], primaryTarget.tile[1], `-${dmg}`, 'follower')
      if (enemyStat.hp <= 0) {
        playWorldSfx(b, resolveOracleCreatureDeathSfx(primaryTarget.name), primaryTarget.tile)
        const enemyVis = (
          primaryTarget.ent.visual as
            | { classes?: { current?: { animation?: string; stage?: string; sprite?: { change?: (v: unknown) => Promise<void> } } } }
            | undefined
        )?.classes?.current
        if (enemyVis) {
          enemyVis.animation = 'FallDown'
          if (typeof enemyVis.sprite?.change === 'function') {
            void enemyVis.sprite.change(enemyVis).catch(() => {})
          }
        }
        b.pushLog(`${fName} defeats ${primaryTarget.name}! (+${targetRec.killXp} XP)`)
        void b.dispatchGameplay('grant-party-xp', { xp: targetRec.killXp, source: `kill:${primaryTarget.name}` }).catch(() => {})
        if (st.autoAttackTargetId === primaryTarget.id) {
          st.autoAttackTargetId = null
        }
      } else {
        b.pushLog(`${fName} strikes ${primaryTarget.name} for ${dmg} damage (${enemyStat.hp}/${enemyStat.maxHp} HP).`)
      }
      b.scheduleSync(0)
    }
  }

  // 4b. Autonomous Summoned Ally & Mechanical Construct Combat AI (original Arcanum parity:
  // summons independently pursue and attack nearby hostiles with their own Attack animation & damage)
  if (hostiles.length > 0 && b.summonedAllies.length > 0) {
    const summonHandles = getSummonedAllyWorldHandles(b)
    for (const ally of b.summonedAllies) {
      if (ally.hp <= 0 || ally.order === 'wait') continue
      const handle = summonHandles.get(ally.id)
      if (!handle) continue
      const sx = Math.round(handle.baseLocation.x)
      const sy = Math.round(handle.baseLocation.y)
      let nearest: (typeof hostiles)[number] | null = null
      let nearestDist = Infinity
      for (const h of hostiles) {
        if (isEntityDead(h.ent, b)) continue
        const d = Math.hypot(h.tile[0] - sx, h.tile[1] - sy)
        if (d <= 12 && d < nearestDist) {
          nearest = h
          nearestDist = d
        }
      }
      if (!nearest) continue
      const sVis = (handle.entity.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
      const sLoco = resolveNpcEntityLocomotionMetrics(handle.entity, sVis, sVis?.sprite, true, { fallbackName: ally.name })
      if (nearestDist > 2.2) {
        const sPursuitCadenceMs = Math.max(160, Math.min(1100, sLoco.msPerEuclideanTile))
        const lastStep = st.lastPursuitAt.get(ally.id) ?? 0
        if (now - lastStep >= sPursuitCadenceMs) {
          const nextTile = computePursuitStepTile([sx, sy], nearest.tile, 1)
          const stepDist = Math.max(1, Math.hypot(nextTile[0] - sx, nextTile[1] - sy))
          const stepMs = Math.max(160, Math.min(1250, Math.round(stepDist * sLoco.msPerEuclideanTile)))
          st.lastPursuitAt.set(ally.id, now + (stepMs - sPursuitCadenceMs))
          if (nextTile[0] !== sx || nextTile[1] !== sy) {
            stepEntityToTile(b, handle.entity, nextTile, stepMs)
          }
        }
        continue
      }
      const sSwingCadenceMs = computeRuntimeAttackCadenceMs({
        effectiveSpeed: sLoco.effectiveSpeed,
        baseSwingMs: 1250,
      })
      const lastSwing = st.lastFollowerAttackAt.get(ally.id) ?? 0
      if (now - lastSwing < sSwingCadenceMs) continue
      st.lastFollowerAttackAt.set(ally.id, now)

      const dir = compassDirectionForDelta(nearest.tile[0] - sx, nearest.tile[1] - sy)
      playSummonedAllyAttackAnim(handle, dir, 360)
      const dmg = Math.max(4, ally.attackDamage)
      const nearRec = resolveOamodEntityCombatRecord(b, nearest.ent, nearest.name)
      let enemyStat = b.retailCombatStats.get(nearest.id)
      if (!enemyStat) {
        enemyStat = { hp: nearRec.initialHp, maxHp: nearRec.maxHp }
        b.retailCombatStats.set(nearest.id, enemyStat)
      }
      enemyStat.hp = Math.max(0, enemyStat.hp - dmg)
      flashActorSprite(nearest.ent, 0xff8844, 160)
      playWorldSfx(b, 'sfx:melee-hit', nearest.tile)
      spawnImpactBurst(b, nearest.tile[0], nearest.tile[1], 'melee')
      spawnFloatingCombatText(b, nearest.tile[0], nearest.tile[1], `-${dmg}`, 'follower')
      if (enemyStat.hp <= 0) {
        playWorldSfx(b, resolveOracleCreatureDeathSfx(nearest.name), nearest.tile)
        const enemyVis = (
          nearest.ent.visual as
            | { classes?: { current?: { animation?: string; stage?: string; sprite?: { change?: (v: unknown) => Promise<void> } } } }
            | undefined
        )?.classes?.current
        if (enemyVis) {
          enemyVis.animation = 'FallDown'
          if (typeof enemyVis.sprite?.change === 'function') {
            void enemyVis.sprite.change(enemyVis).catch(() => {})
          }
        }
        b.pushLog(`${ally.name} defeats ${nearest.name}! (+${nearRec.killXp} XP)`)
        void b.dispatchGameplay('grant-party-xp', { xp: nearRec.killXp, source: `kill:${nearest.name}` }).catch(() => {})
        if (st.autoAttackTargetId === nearest.id) {
          st.autoAttackTargetId = null
        }
      } else {
        b.pushLog(`${ally.name} strikes ${nearest.name} for ${dmg} damage (${enemyStat.hp}/${enemyStat.maxHp} HP).`)
      }
      b.scheduleSync(0)
    }
  }

  // 5. Dynamic Combat Music Deferral & Restoration (Combat 1..6 vs area SoundScheme)
  const engagedInRealtimeCombat =
    Boolean(st.autoAttackTargetId) || hostiles.some(h => h.dist <= 11 && !isEntityDead(h.ent, b))
  if (engagedInRealtimeCombat !== b.inCombatMusicActive) {
    b.inCombatMusicActive = engagedInRealtimeCombat
    b.syncAreaSoundScheme({ inCombat: engagedInRealtimeCombat })
    b.syncPlayerEquipmentAppearance()
  }
}

/**
 * Resolves one full Turn-Based AI round in authentic Arcanum Speed-ordered Initiative order,
 * interleaving followers and hostile enemies by Speed descending with Oracle defense,
 * ranged projectiles, Prowl detection, and Goal 25 wounded fleeing.
 */
export async function resolveTurnBasedAiRound(b: AuthoritativeGuiBridge): Promise<{
  readonly enemyCounterDamage: number
  readonly followerDamageDealt: number
  readonly remainingHostiles: number
  readonly initiativeOrder: readonly string[]
}> {
  const vm = b.controller.viewModel
  const st = getState(b)
  const heroTile = getHeroTile(b)
  const heroEntity = (b.client as unknown as { player?: Record<string, unknown> }).player
  const heroHp = vm.healthVial.current
  const heroMaxHp = Math.max(1, vm.healthVial.max)
  const pActor = vm.snapshot?.actor
  const prowlSkill = pActor?.skills.prowling
  const worldHour = vm.snapshot?.worldClock?.hour ?? 12

  let followerDamageDealt = 0
  let enemyCounterDamage = 0
  let healedThisRound = false

  const hostiles = findHostileMapEntities(b, heroTile, 10.5)
  type TbActor =
    | {
        readonly id: string
        readonly name: string
        readonly kind: 'follower'
        readonly speed: number
        readonly distance: number
        readonly ent: Record<string, unknown>
        readonly tile: readonly [number, number]
        readonly summonHandle?: SummonedAllyWorldRef
        readonly summonDamage?: number
      }
    | {
        readonly id: string
        readonly name: string
        readonly kind: 'enemy'
        readonly speed: number
        readonly distance: number
        readonly enemy: (typeof hostiles)[number]
      }

  const participants: TbActor[] = []
  for (const fName of b.recruitedNpcNames) {
    if (getRecruitedFollowerStat(b, fName).hp <= 0) continue
    if (b.recruitedFollowerOrders.get(fName) === 'wait') continue
    const fEnt = b.recruitedFollowerEntities.get(fName)
    const fLoc = (fEnt?.base as { location?: { x?: number; y?: number } } | undefined)?.location
    if (!fEnt || !fLoc) continue
    const fx = Math.round(fLoc.x ?? 0)
    const fy = Math.round(fLoc.y ?? 0)
    const fVisTb = (fEnt.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
    const fSpeed = resolveNpcEntityLocomotionMetrics(fEnt, fVisTb, fVisTb?.sprite, true, { fallbackName: fName }).effectiveSpeed
    participants.push({
      id: `follower:${fName}`,
      name: fName,
      kind: 'follower',
      speed: fSpeed,
      distance: Math.hypot(fx - heroTile[0], fy - heroTile[1]),
      ent: fEnt,
      tile: [fx, fy],
    })
  }
  const tbSummonHandles = getSummonedAllyWorldHandles(b)
  for (const ally of b.summonedAllies) {
    if (ally.hp <= 0 || ally.order === 'wait') continue
    const h = tbSummonHandles.get(ally.id)
    if (!h) continue
    const sx = Math.round(h.baseLocation.x)
    const sy = Math.round(h.baseLocation.y)
    const sVisTb = (h.entity.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
    const sSpeed = resolveNpcEntityLocomotionMetrics(h.entity, sVisTb, sVisTb?.sprite, true, { fallbackName: ally.name }).effectiveSpeed
    participants.push({
      id: ally.id,
      name: ally.name,
      kind: 'follower',
      speed: sSpeed,
      distance: Math.hypot(sx - heroTile[0], sy - heroTile[1]),
      ent: h.entity,
      tile: [sx, sy],
      summonHandle: h,
      summonDamage: ally.attackDamage,
    })
  }
  for (const enemy of hostiles) {
    const stat = b.retailCombatStats.get(enemy.id)
    const profile = classifyNpcCombatProfile(enemy.name, stat?.maxHp ?? 16)
    const eVisTb = (enemy.ent.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
    const protoSpeed = resolveNpcEntityLocomotionMetrics(enemy.ent, eVisTb, eVisTb?.sprite, true, {
      fallbackName: enemy.name,
    }).effectiveSpeed
    participants.push({
      id: enemy.id,
      name: enemy.name,
      kind: 'enemy',
      speed: Math.max(profile.speed, protoSpeed),
      distance: enemy.dist,
      enemy,
    })
  }

  const ordered = buildTurnBasedInitiativeQueue(participants)
  const initiativeOrder = ordered.map(p => `${p.name} (SPD ${p.speed})`)
  const hasVelorien = b.completedPaganAltars.has('velorien')
  const equippedTorso = b.localEquippedSlots.get('torso')
  const nowTb = performance.now()
  const stepAnimMs = vm.combatMode === 'fast-turn-based' ? 115 : 320

  for (const actor of ordered) {
    if (actor.kind === 'follower') {
      let fx = actor.tile[0]
      let fy = actor.tile[1]
      let fAp = Math.max(4, actor.speed)
      if (!healedThisRound && heroHp < heroMaxHp * 0.75 && /virgil|jayna|dante|arronax|raven/i.test(actor.name)) {
        healedThisRound = true
        const dir = compassDirectionForDelta(heroTile[0] - fx, heroTile[1] - fy)
        playTransientAnim(actor.ent, 'Attack', dir, stepAnimMs)
        flashActorSprite(heroEntity, 0x55ff99, 240)
        playWorldSfx(b, 'sfx:spell:minor-healing', heroTile)
        spawnImpactBurst(b, heroTile[0], heroTile[1], 'heal')
        spawnFloatingCombatText(b, heroTile[0], heroTile[1], '+8 Minor Healing', 'heal')
        b.pushLog(`${actor.name} casts Minor Healing on you (+8 HP)!`)
        await b.dispatchGameplay('use-consumable', { item: 'minor-healing-spell', hpRestore: 8 }).catch(() => {})
        continue
      }

      let nearestHostile: (typeof hostiles)[number] | null = null
      let nearestDist = Infinity
      for (const h of hostiles) {
        if (isEntityDead(h.ent, b)) continue
        const d = Math.hypot(h.tile[0] - fx, h.tile[1] - fy)
        if (d < nearestDist) {
          nearestHostile = h
          nearestDist = d
        }
      }
      if (!nearestHostile) continue
      if (nearestDist > 3.2) {
        const reserveForSwing = fAp >= 5 ? 4 : 0
        const moveSteps = Math.max(1, Math.min(Math.ceil(nearestDist - 1.5), fAp - reserveForSwing))
        const stepTile = computePursuitStepTile([fx, fy], nearestHostile.tile, moveSteps)
        if (stepTile[0] !== fx || stepTile[1] !== fy) {
          const moved = Math.max(1, Math.round(Math.hypot(stepTile[0] - fx, stepTile[1] - fy)))
          fAp = Math.max(0, fAp - moved)
          stepEntityToTile(b, actor.ent, stepTile, stepAnimMs)
          fx = stepTile[0]
          fy = stepTile[1]
          nearestDist = Math.hypot(nearestHostile.tile[0] - fx, nearestHostile.tile[1] - fy)
          if (nearestDist > 3.2 || fAp < 4) {
            b.pushLog(`${actor.name} advances toward ${nearestHostile.name}.`)
            continue
          }
        } else {
          continue
        }
      }
      if (fAp < 4) continue
      const target = nearestHostile
      const dir = compassDirectionForDelta(target.tile[0] - fx, target.tile[1] - fy)
      if (actor.summonHandle) {
        playSummonedAllyAttackAnim(actor.summonHandle, dir, stepAnimMs)
      } else {
        playTransientAnim(actor.ent, 'Attack', dir, stepAnimMs)
      }
      const dmg =
        typeof actor.summonDamage === 'number'
          ? Math.max(4, actor.summonDamage)
          : Math.max(4, 6 + b.computeCompanionWeaponBonus(actor.name).bonus)
      const tbTargetRec = resolveOamodEntityCombatRecord(b, target.ent, target.name)
      let enemyStat = b.retailCombatStats.get(target.id)
      if (!enemyStat) {
        enemyStat = { hp: tbTargetRec.initialHp, maxHp: tbTargetRec.maxHp }
        b.retailCombatStats.set(target.id, enemyStat)
      }
      enemyStat.hp = Math.max(0, enemyStat.hp - dmg)
      followerDamageDealt += dmg
      flashActorSprite(target.ent, 0xff8844, 160)
      playWorldSfx(b, 'sfx:melee-hit', target.tile)
      spawnImpactBurst(b, target.tile[0], target.tile[1], 'melee')
      spawnFloatingCombatText(b, target.tile[0], target.tile[1], `-${dmg}`, 'follower')
      if (enemyStat.hp <= 0) {
        playWorldSfx(b, resolveOracleCreatureDeathSfx(target.name), target.tile)
        const enemyVis = (
          target.ent.visual as
            | { classes?: { current?: { animation?: string; stage?: string; sprite?: { change?: (v: unknown) => Promise<void> } } } }
            | undefined
        )?.classes?.current
        if (enemyVis) {
          enemyVis.animation = 'FallDown'
          if (typeof enemyVis.sprite?.change === 'function') void enemyVis.sprite.change(enemyVis).catch(() => {})
        }
        b.pushLog(`${actor.name} defeats ${target.name} during the party turn! (+${tbTargetRec.killXp} XP)`)
        await b.dispatchGameplay('grant-party-xp', { xp: tbTargetRec.killXp, source: `kill:${target.name}` }).catch(() => {})
      } else {
        b.pushLog(`${actor.name} strikes ${target.name} for ${dmg} dmg (${enemyStat.hp}/${enemyStat.maxHp} HP).`)
      }
      continue
    }

    // Enemy turn in Speed-ordered queue
    const enemy = actor.enemy
    if (isEntityDead(enemy.ent, b)) {
      cancelEntityStepTween(enemy.ent)
      continue
    }
    const tbEnemyRec = resolveOamodEntityCombatRecord(b, enemy.ent, enemy.name)
    let stat = b.retailCombatStats.get(enemy.id)
    if (!stat) {
      stat = { hp: tbEnemyRec.initialHp, maxHp: tbEnemyRec.maxHp }
      b.retailCombatStats.set(enemy.id, stat)
    }
    const profile = tbEnemyRec.fromOamodPrototype
      ? tbEnemyRec.profile
      : classifyNpcCombatProfile(enemy.name, stat.maxHp)
    const det = evaluateOracleProwlDetection({
      prowling: vm.prowling,
      prowlRanks: prowlSkill?.ranks ?? 0,
      prowlTraining: prowlSkill?.training ?? 'none',
      distanceTiles: enemy.dist,
      observerPerception: profile.perception,
      worldHour,
      running: false,
    })
    if (!det.detected) continue

    const status = b.retailEnemyStatuses.get(enemy.id)
    if (status && ((status.stunnedUntil ?? 0) > nowTb || (status.knockedDownUntil ?? 0) > nowTb)) {
      const label = (status.knockedDownUntil ?? 0) > nowTb ? 'knocked down' : 'stunned'
      b.retailEnemyStatuses.set(enemy.id, {
        ...status,
        stunnedUntil: 0,
        knockedDownUntil: 0,
      })
      spawnFloatingCombatText(b, enemy.tile[0], enemy.tile[1], label.toUpperCase(), 'status')
      b.pushLog(`${enemy.name} is ${label} and loses its turn!`)
      continue
    }
    const legCrippled = Boolean(status && (status.crippledLegsUntil ?? 0) > nowTb)
    const armCrippled = Boolean(status && (status.crippledArmsUntil ?? 0) > nowTb)
    let enemyAp = Math.max(4, actor.speed)
    const apPerStep = legCrippled ? 2 : 1
    let curEnemyTile: readonly [number, number] = enemy.tile
    let curEnemyDist = enemy.dist

    if (
      stat &&
      shouldNpcFlee({
        hp: stat.hp,
        maxHp: stat.maxHp,
        fearless: profile.fearless,
        alreadyFleeing: st.fleeingEnemies.has(enemy.id),
      })
    ) {
      st.fleeingEnemies.add(enemy.id)
      const fleeTile = computeFleeStepTile(enemy.tile, heroTile, 2)
      const awayDir = compassDirectionForDelta(fleeTile[0] - enemy.tile[0], fleeTile[1] - enemy.tile[1])
      playTransientAnim(enemy.ent, 'Run', awayDir, 420)
      stepEntityToTile(b, enemy.ent, fleeTile, 400)
      spawnFloatingCombatText(b, fleeTile[0], fleeTile[1], 'FLEEING!', 'status')
      b.pushLog(`${enemy.name} flees on its turn!`)
      continue
    }

    const tbRange = profile.role === 'melee' ? 3.2 : profile.attackRange
    // Turn-Based enemy targeting: check if a closer living summoned ally or recruited follower is in range
    const playerTbRes = estimatePlayerResistanceProfile(b)
    const tbDmgRoll = rollOamodMultiChannelDamage(tbEnemyRec.channelLower, tbEnemyRec.channelUpper, playerTbRes)
    const rawDmg = tbDmgRoll.rawTotal
    let tbSummonTarget: { ally: (typeof b.summonedAllies)[number]; handle: SummonedAllyWorldRef; dist: number } | null = null
    for (const ally of b.summonedAllies) {
      if (ally.hp <= 0) continue
      const h = tbSummonHandles.get(ally.id)
      if (!h) continue
      const sDist = Math.hypot(h.baseLocation.x - enemy.tile[0], h.baseLocation.y - enemy.tile[1])
      if (sDist <= tbRange && sDist < enemy.dist && (!tbSummonTarget || sDist < tbSummonTarget.dist)) {
        tbSummonTarget = { ally, handle: h, dist: sDist }
      }
    }
    if (tbSummonTarget) {
      const sTile: readonly [number, number] = [
        Math.round(tbSummonTarget.handle.baseLocation.x),
        Math.round(tbSummonTarget.handle.baseLocation.y),
      ]
      playTransientAnim(enemy.ent, 'Attack', compassDirectionForDelta(sTile[0] - enemy.tile[0], sTile[1] - enemy.tile[1]), 380)
      tbSummonTarget.ally.hp = Math.max(0, tbSummonTarget.ally.hp - rawDmg)
      flashActorSprite(tbSummonTarget.handle.entity, 0xff4433, 180)
      spawnImpactBurst(b, sTile[0], sTile[1], 'melee')
      spawnFloatingCombatText(b, sTile[0], sTile[1], `-${rawDmg}`, 'enemy-hit')
      if (tbSummonTarget.ally.hp <= 0) {
        const deadAlly = tbSummonTarget.ally
        const idx = b.summonedAllies.indexOf(deadAlly)
        if (idx >= 0) b.summonedAllies.splice(idx, 1)
        if (deadAlly.spellInstanceId) {
          void b.dispatchGameplay('cancel-maintained-spell', { instanceId: deadAlly.spellInstanceId }).catch(() => {})
        }
        syncSummonedAllySprites(b)
        b.pushLog(`${enemy.name} slays ${deadAlly.name} on its turn!`)
      } else {
        b.pushLog(`${enemy.name} strikes ${tbSummonTarget.ally.name} for ${rawDmg} dmg (${tbSummonTarget.ally.hp}/${tbSummonTarget.ally.maxHp} HP).`)
      }
      continue
    }

    let tbFollowerTarget: { name: string; ent: Record<string, unknown>; tile: readonly [number, number]; dist: number; stat: { hp: number; maxHp: number } } | null = null
    for (const fName of b.recruitedNpcNames) {
      const fStat = getRecruitedFollowerStat(b, fName)
      if (fStat.hp <= 0) continue
      const fEnt = b.recruitedFollowerEntities.get(fName)
      const fLoc = (fEnt?.base as { location?: { x?: number; y?: number } } | undefined)?.location
      if (!fEnt || !fLoc) continue
      const fx = Math.round(fLoc.x ?? 0)
      const fy = Math.round(fLoc.y ?? 0)
      const fDist = Math.hypot(fx - enemy.tile[0], fy - enemy.tile[1])
      if (fDist <= tbRange && fDist < enemy.dist && (!tbFollowerTarget || fDist < tbFollowerTarget.dist)) {
        tbFollowerTarget = { name: fName, ent: fEnt, tile: [fx, fy], dist: fDist, stat: fStat }
      }
    }
    if (tbFollowerTarget) {
      playTransientAnim(enemy.ent, 'Attack', compassDirectionForDelta(tbFollowerTarget.tile[0] - enemy.tile[0], tbFollowerTarget.tile[1] - enemy.tile[1]), 380)
      tbFollowerTarget.stat.hp = Math.max(0, tbFollowerTarget.stat.hp - rawDmg)
      flashActorSprite(tbFollowerTarget.ent, 0xff4433, 180)
      spawnImpactBurst(b, tbFollowerTarget.tile[0], tbFollowerTarget.tile[1], 'melee')
      spawnFloatingCombatText(b, tbFollowerTarget.tile[0], tbFollowerTarget.tile[1], `-${rawDmg}`, 'enemy-hit')
      if (tbFollowerTarget.stat.hp <= 0) {
        const fVis = (
          tbFollowerTarget.ent.visual as
            | { classes?: { current?: { animation?: string; sprite?: { change?: (v: unknown) => Promise<void> } } } }
            | undefined
        )?.classes?.current
        if (fVis) {
          fVis.animation = 'FallDown'
          void fVis.sprite?.change?.(fVis)?.catch?.(() => {})
        }
        b.pushLog(`${enemy.name} strikes down ${tbFollowerTarget.name} on its turn!`)
      } else {
        b.pushLog(`${enemy.name} strikes ${tbFollowerTarget.name} for ${rawDmg} dmg (${tbFollowerTarget.stat.hp}/${tbFollowerTarget.stat.maxHp} HP).`)
      }
      continue
    }

    if (curEnemyDist > tbRange) {
      const reserveAp = enemyAp >= 4 + apPerStep ? 4 : 0
      const maxSteps = Math.max(1, Math.floor((enemyAp - reserveAp) / apPerStep))
      const wantedSteps = Math.max(1, Math.min(maxSteps, Math.ceil(curEnemyDist - Math.max(1.4, tbRange - 0.5))))
      const stepTile = computePursuitStepTile(curEnemyTile, heroTile, wantedSteps)
      if (stepTile[0] !== curEnemyTile[0] || stepTile[1] !== curEnemyTile[1]) {
        const movedSteps = Math.max(1, Math.round(Math.hypot(stepTile[0] - curEnemyTile[0], stepTile[1] - curEnemyTile[1])))
        enemyAp = Math.max(0, enemyAp - movedSteps * apPerStep)
        const chaseDir = compassDirectionForDelta(stepTile[0] - curEnemyTile[0], stepTile[1] - curEnemyTile[1])
        playTransientAnim(enemy.ent, legCrippled ? 'Walk' : 'Run', chaseDir, stepAnimMs)
        stepEntityToTile(b, enemy.ent, stepTile, stepAnimMs)
        curEnemyTile = stepTile
        curEnemyDist = Math.hypot(heroTile[0] - curEnemyTile[0], heroTile[1] - curEnemyTile[1])
        if (curEnemyDist > tbRange || enemyAp < 4) {
          b.pushLog(`${enemy.name} advances toward you on its turn.`)
          continue
        }
      } else {
        continue
      }
    }
    if (enemyAp < 4) continue

    const dir = compassDirectionForDelta(heroTile[0] - curEnemyTile[0], heroTile[1] - curEnemyTile[1])
    playTransientAnim(enemy.ent, 'Attack', dir, stepAnimMs)
    if (profile.projectileKind) {
      const tracerStyle =
        profile.projectileKind === 'arrow'
          ? 'bow'
          : profile.projectileKind === 'bullet'
            ? 'firearm'
            : profile.projectileKind === 'lightning'
              ? 'arcane'
              : 'fire'
      spawnProjectileTracer(b, curEnemyTile, heroTile, tracerStyle)
    }

    const defRes = computeOraclePlayerDefense(
      rawDmg,
      playerTbRes.normal,
      pActor?.skills.dodge?.ranks ?? 0,
      b.getEffectiveAttribute('dexterity'),
      b.getEffectiveAttribute('intelligence'),
      undefined,
      {
        playerArmorClass: estimatePlayerArmorClass(b),
        enemyAttackEffectiveness: Math.max(5, tbEnemyRec.attackEffectiveness - (armCrippled ? 25 : 0)),
      },
    )
    if (defRes.dodged) {
      playWorldSfx(b, profile.role === 'melee' ? 'sfx:swing-light' : profile.sfxId, heroTile)
      const callout = defRes.outcome === 'dodged' ? 'DODGED!' : 'MISSED!'
      spawnFloatingCombatText(b, heroTile[0], heroTile[1], callout, 'status')
      b.pushLog(
        defRes.outcome === 'dodged'
          ? `You dodged ${enemy.name}'s turn-based ${profile.role === 'melee' ? 'strike' : 'shot'}!`
          : `${enemy.name}'s turn-based ${profile.role === 'melee' ? 'strike' : 'shot'} misses your armor!`,
      )
      continue
    }

    if (equippedTorso) b.degradeItemDurability(equippedTorso, 2)
    const dmg = Math.max(1, Math.round(tbDmgRoll.finalDamage * (hasVelorien ? 0.7 : 1)))
    enemyCounterDamage += dmg
    const rtEquippedTorso = b.localEquippedSlots.get('torso')
    if (rtEquippedTorso) b.degradeItemDurability(rtEquippedTorso, 1)
    flashActorSprite(heroEntity, 0xff4433, 180)
    const enemyAttackCue =
      (profile.role === 'melee' ? resolveOracleCreatureAttackSfx(enemy.name) : null) ?? profile.sfxId
    playWorldSfx(b, enemyAttackCue, heroTile)
    spawnImpactBurst(b, heroTile[0], heroTile[1], profile.role === 'caster' ? 'arcane' : profile.role === 'melee' ? 'melee' : 'ranged')
    spawnFloatingCombatText(b, heroTile[0], heroTile[1], `-${dmg}`, 'enemy-hit')
    b.pushLog(`${enemy.name} acts (SPD ${profile.speed}) and deals ${dmg} dmg!`)
  }
  if (enemyCounterDamage > 0) {
    await b.dispatchGameplay('drain-fatigue', { amount: 0, hpDamage: enemyCounterDamage }).catch(() => {})
  }

  const remainingHostiles = findHostileMapEntities(b, heroTile, 10.5).length
  return {
    enemyCounterDamage,
    followerDamageDealt,
    remainingHostiles,
    initiativeOrder,
  }
}
