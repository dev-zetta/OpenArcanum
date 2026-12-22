// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Live Real-Time Combat Loop, Animated Enemy Counterattacks, & Active Follower Combat/Healing AI.
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import {
  flashActorSprite,
  getHeroTile,
  playWorldSfx,
  spawnFloatingCombatText,
  spawnImpactBurst,
} from './combat-vfx-overlay'
import { compassDirectionForDelta } from '../data/retail-entity-helpers'
import { resolveWeaponCombatProfile } from './weapon-combat-profiles'
import { computeOraclePlayerDefense } from './oracle-combat-math'

function estimatePlayerArmorDr(b: AuthoritativeGuiBridge): number {
  const torso = b.localEquippedSlots.get('torso')
  const shield = b.localEquippedSlots.get('shield')
  let dr = 0
  if (torso && (b.getItemDurability(torso)?.condition ?? 100) > 0) {
    const l = torso.label.toLowerCase()
    dr += /plate|dwarven|machined/i.test(l) ? 45 : /chain|scale|mail/i.test(l) ? 30 : /leather|stud|brigandine/i.test(l) ? 18 : 8
  }
  if (shield) dr += 10
  return Math.min(95, dr)
}

interface LiveCombatState {
  timerId: number | null
  autoAttackTargetId: string | null
  autoAttackBusy: boolean
  lastAutoSwingAt: number
  lastEnemyAttackAt: Map<string, number>
  lastFollowerAttackAt: Map<string, number>
  lastFollowerHealAt: number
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
    }
    liveCombatStates.set(b, st)
  }
  return st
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

function findHostileMapEntities(
  b: AuthoritativeGuiBridge,
  heroTile: readonly [number, number],
  maxDist: number,
): Array<{ readonly ent: Record<string, unknown>; readonly id: string; readonly name: string; readonly tile: readonly [number, number]; readonly dist: number }> {
  const clientAny = b.client as unknown as {
    map?: { entities?: Array<Record<string, unknown>>; objects?: Array<Record<string, unknown>> }
  }
  const mapEntities = (clientAny.map?.entities ?? clientAny.map?.objects ?? []) as Array<Record<string, unknown>>
  const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
  const snap = b.controller.viewModel.snapshot as {
    npcs?: Array<{ id: string; alive?: boolean; hostile?: boolean }>
  } | null
  const serverHostileIds = new Set(
    (snap?.npcs ?? []).filter(n => n.alive !== false && n.hostile === true).map(n => n.id),
  )

  const out: Array<{ readonly ent: Record<string, unknown>; readonly id: string; readonly name: string; readonly tile: readonly [number, number]; readonly dist: number }> = []
  for (const ent of mapEntities) {
    if (followers.has(ent)) continue
    const base = ent.base as { type?: string; location?: { x?: number; y?: number } } | undefined
    if (!base || base.type !== 'Npc' || !base.location) continue
    if (isEntityDead(ent, b)) continue
    const id = String(ent.sourcePath ?? ent.id ?? '')
    if (!id) continue
    const name = b.resolveEntityDisplayName(ent)
    const critter = ent.critter as { flags?: { has?: (f: string) => boolean } | string[] } | undefined
    const isAnimal = Array.isArray(critter?.flags)
      ? critter!.flags.includes('Animal')
      : Boolean(critter?.flags?.has?.('Animal'))
    const isHostile =
      serverHostileIds.has(id) ||
      isAnimal ||
      /wolf|kite|rat|zombie|skeleton|ghoul|spider|bear|boar|molochean|assassin|stalker|warven|beast|demon|elemental/i.test(
        name,
      )
    if (!isHostile) continue
    const tx = Math.round(base.location.x ?? 0)
    const ty = Math.round(base.location.y ?? 0)
    const dist = Math.hypot(tx - heroTile[0], ty - heroTile[1])
    if (dist <= maxDist) {
      out.push({ ent, id, name, tile: [tx, ty], dist })
    }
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
}

async function tickLiveCombatWorld(b: AuthoritativeGuiBridge, st: LiveCombatState): Promise<void> {
  const vm = b.controller.viewModel
  if (b.latestConversation?.status === 'ready') return
  const paused = Boolean((b.client as unknown as { pauseState?: { paused?: boolean } }).pauseState?.paused)
  if (paused) return
  if (vm.combatMode !== 'realtime') {
    st.autoAttackTargetId = null
    return
  }

  const now = performance.now()
  const heroTile = getHeroTile(b)
  const heroEntity = (b.client as unknown as { player?: Record<string, unknown> }).player
  const heroHp = vm.healthVial.current
  const heroMaxHp = Math.max(1, vm.healthVial.max)
  if (heroHp <= 0) {
    st.autoAttackTargetId = null
    return
  }

  // 1. Continuous Real-Time Player Auto-Attack Loop (respects equipped weapon speed!)
  const equippedWeapon =
    b.localEquippedSlots.get('weapon') ??
    (b.latestInventory?.items ?? []).find(i => i.equippedSlot === 'weapon')
  const weaponSwingMs = resolveWeaponCombatProfile(equippedWeapon?.label, equippedWeapon?.id).swingIntervalMs
  if (st.autoAttackTargetId && !st.autoAttackBusy && now - st.lastAutoSwingAt >= weaponSwingMs) {
    const stat = b.retailCombatStats.get(st.autoAttackTargetId)
    if (stat && stat.hp <= 0) {
      st.autoAttackTargetId = null
    } else {
      st.autoAttackBusy = true
      st.lastAutoSwingAt = now
      try {
        const res = await b.attackWorldEntity(st.autoAttackTargetId, { fromAutoAttack: true })
        if (!res.ok || res.killed) {
          st.autoAttackTargetId = null
        }
      } catch {
        st.autoAttackTargetId = null
      } finally {
        st.autoAttackBusy = false
      }
    }
  }

  // 2. Animated Hostile Enemy Counterattacks in Melee Range
  const hostiles = vm.prowling ? [] : findHostileMapEntities(b, heroTile, 8.5)
  for (const enemy of hostiles) {
    if (enemy.dist > 2.3) continue
    const lastHit = st.lastEnemyAttackAt.get(enemy.id) ?? 0
    if (now - lastHit < 1350) continue
    const status = b.retailEnemyStatuses.get(enemy.id)
    if (status && ((status.stunnedUntil ?? 0) > now || (status.knockedDownUntil ?? 0) > now)) {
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
    st.lastEnemyAttackAt.set(enemy.id, now)
    const dir = compassDirectionForDelta(heroTile[0] - enemy.tile[0], heroTile[1] - enemy.tile[1])
    playTransientAnim(enemy.ent, 'Attack', dir, 380)
    const rawEnemyDmg = Math.max(1, Math.min(8, Math.round((b.retailCombatStats.get(enemy.id)?.maxHp ?? 14) / 4)))
    const pActor = b.controller.viewModel.snapshot?.actor
    const defRes = computeOraclePlayerDefense(
      rawEnemyDmg,
      estimatePlayerArmorDr(b),
      pActor?.skills.dodge?.ranks ?? 0,
      pActor?.attributes.dexterity ?? 8,
      pActor?.attributes.intelligence ?? 8,
    )
    if (defRes.dodged) {
      playWorldSfx(b, 'sfx:swing-light', heroTile)
      spawnFloatingCombatText(b, heroTile[0], heroTile[1], 'DODGED!', 'status')
      b.pushLog(`You dodged ${enemy.name}'s attack!`)
      b.scheduleSync(0)
      continue
    }
    const enemyDmg = defRes.finalDamage
    flashActorSprite(heroEntity, 0xff4433, 180)
    playWorldSfx(b, 'sfx:melee-hit', heroTile)
    spawnImpactBurst(b, heroTile[0], heroTile[1], 'melee')
    spawnFloatingCombatText(b, heroTile[0], heroTile[1], `-${enemyDmg}`, 'enemy-hit')
    b.pushLog(`${enemy.name} strikes you for ${enemyDmg} damage!`)
    void b.dispatchGameplay('drain-fatigue', { amount: 0, hpDamage: enemyDmg }).catch(() => {})
    b.scheduleSync(0)
  }

  // 3. Active Follower Healing AI (Virgil / Healers cast Minor Healing when hero < 75% HP)
  if (heroHp < heroMaxHp * 0.75 && now - st.lastFollowerHealAt >= 4200 && b.recruitedNpcNames.size > 0) {
    for (const fName of b.recruitedNpcNames) {
      if (b.recruitedFollowerOrders.get(fName) === 'wait') continue
      if (!/virgil|jayna|dante|arronax|raven/i.test(fName)) continue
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
      spawnFloatingCombatText(b, heroTile[0], heroTile[1], '+8 Minor Healing', 'heal')
      b.pushLog(`${fName} casts Minor Healing on you (+8 HP)!`)
      void b.dispatchGameplay('use-consumable', { item: 'minor-healing-spell', hpRestore: 8 }).catch(() => {})
      b.scheduleSync(0)
      break
    }
  }

  // 4. Active Follower Combat AI (engaged followers swing at nearby hostiles)
  if (hostiles.length > 0 && b.recruitedNpcNames.size > 0) {
    const primaryTarget = hostiles[0]!
    for (const fName of b.recruitedNpcNames) {
      if (b.recruitedFollowerOrders.get(fName) === 'wait') continue
      const fEnt = b.recruitedFollowerEntities.get(fName)
      if (!fEnt) continue
      const fLoc = (fEnt.base as { location?: { x?: number; y?: number } } | undefined)?.location
      if (!fLoc) continue
      const fx = Math.round(fLoc.x ?? 0)
      const fy = Math.round(fLoc.y ?? 0)
      const fDist = Math.hypot(primaryTarget.tile[0] - fx, primaryTarget.tile[1] - fy)
      if (fDist > 3.2) continue
      const lastSwing = st.lastFollowerAttackAt.get(fName) ?? 0
      if (now - lastSwing < 1200) continue
      st.lastFollowerAttackAt.set(fName, now)

      const dir = compassDirectionForDelta(primaryTarget.tile[0] - fx, primaryTarget.tile[1] - fy)
      playTransientAnim(fEnt, 'Attack', dir, 360)
      const bonus = b.computeCompanionWeaponBonus(fName).bonus
      const dmg = Math.max(4, 6 + bonus)
      let enemyStat = b.retailCombatStats.get(primaryTarget.id)
      if (!enemyStat) {
        enemyStat = { hp: 16, maxHp: 16 }
        b.retailCombatStats.set(primaryTarget.id, enemyStat)
      }
      enemyStat.hp = Math.max(0, enemyStat.hp - dmg)
      flashActorSprite(primaryTarget.ent, 0xff8844, 160)
      spawnImpactBurst(b, primaryTarget.tile[0], primaryTarget.tile[1], 'melee')
      spawnFloatingCombatText(b, primaryTarget.tile[0], primaryTarget.tile[1], `-${dmg}`, 'follower')
      if (enemyStat.hp <= 0) {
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
        b.pushLog(`${fName} defeats ${primaryTarget.name}! (+120 XP)`)
        void b.dispatchGameplay('grant-party-xp', { xp: 120, source: `kill:${primaryTarget.name}` }).catch(() => {})
        if (st.autoAttackTargetId === primaryTarget.id) {
          st.autoAttackTargetId = null
        }
      } else {
        b.pushLog(`${fName} strikes ${primaryTarget.name} for ${dmg} damage (${enemyStat.hp}/${enemyStat.maxHp} HP).`)
      }
      b.scheduleSync(0)
    }
  }
}

/**
 * Resolves one full Turn-Based AI round (followers act first, then hostile enemies)
 * with authentic attack/heal animations, floating damage, and authoritative HP updates.
 */
export async function resolveTurnBasedAiRound(b: AuthoritativeGuiBridge): Promise<{
  readonly enemyCounterDamage: number
  readonly followerDamageDealt: number
  readonly remainingHostiles: number
}> {
  const vm = b.controller.viewModel
  const heroTile = getHeroTile(b)
  const heroEntity = (b.client as unknown as { player?: Record<string, unknown> }).player
  const heroHp = vm.healthVial.current
  const heroMaxHp = Math.max(1, vm.healthVial.max)

  let followerDamageDealt = 0
  let enemyCounterDamage = 0

  // 1. Follower Turn: Heal wounded hero or strike nearby hostile
  const hostilesBefore = findHostileMapEntities(b, heroTile, 9.5)
  if (b.recruitedNpcNames.size > 0) {
    let healedThisRound = false
    for (const fName of b.recruitedNpcNames) {
      if (b.recruitedFollowerOrders.get(fName) === 'wait') continue
      const fEnt = b.recruitedFollowerEntities.get(fName)
      if (!fEnt) continue
      const fLoc = (fEnt.base as { location?: { x?: number; y?: number } } | undefined)?.location
      if (!fLoc) continue
      const fx = Math.round(fLoc.x ?? 0)
      const fy = Math.round(fLoc.y ?? 0)

      if (!healedThisRound && heroHp < heroMaxHp * 0.75 && /virgil|jayna|dante|arronax|raven/i.test(fName)) {
        healedThisRound = true
        const dir = compassDirectionForDelta(heroTile[0] - fx, heroTile[1] - fy)
        playTransientAnim(fEnt, 'Attack', dir, 380)
        flashActorSprite(heroEntity, 0x55ff99, 240)
        playWorldSfx(b, 'sfx:spell:minor-healing', heroTile)
        spawnImpactBurst(b, heroTile[0], heroTile[1], 'heal')
        spawnFloatingCombatText(b, heroTile[0], heroTile[1], '+8 Minor Healing', 'heal')
        b.pushLog(`${fName} casts Minor Healing on you (+8 HP)!`)
        await b.dispatchGameplay('use-consumable', { item: 'minor-healing-spell', hpRestore: 8 }).catch(() => {})
        continue
      }

      const target = hostilesBefore.find(h => !isEntityDead(h.ent, b) && Math.hypot(h.tile[0] - fx, h.tile[1] - fy) <= 3.5)
      if (!target) continue
      const dir = compassDirectionForDelta(target.tile[0] - fx, target.tile[1] - fy)
      playTransientAnim(fEnt, 'Attack', dir, 360)
      const dmg = Math.max(4, 6 + b.computeCompanionWeaponBonus(fName).bonus)
      let enemyStat = b.retailCombatStats.get(target.id)
      if (!enemyStat) {
        enemyStat = { hp: 16, maxHp: 16 }
        b.retailCombatStats.set(target.id, enemyStat)
      }
      enemyStat.hp = Math.max(0, enemyStat.hp - dmg)
      followerDamageDealt += dmg
      flashActorSprite(target.ent, 0xff8844, 160)
      playWorldSfx(b, 'sfx:melee-hit', target.tile)
      spawnImpactBurst(b, target.tile[0], target.tile[1], 'melee')
      spawnFloatingCombatText(b, target.tile[0], target.tile[1], `-${dmg}`, 'follower')
      if (enemyStat.hp <= 0) {
        const enemyVis = (
          target.ent.visual as
            | { classes?: { current?: { animation?: string; stage?: string; sprite?: { change?: (v: unknown) => Promise<void> } } } }
            | undefined
        )?.classes?.current
        if (enemyVis) {
          enemyVis.animation = 'FallDown'
          if (typeof enemyVis.sprite?.change === 'function') void enemyVis.sprite.change(enemyVis).catch(() => {})
        }
        b.pushLog(`${fName} defeats ${target.name} during the party turn! (+120 XP)`)
        await b.dispatchGameplay('grant-party-xp', { xp: 120, source: `kill:${target.name}` }).catch(() => {})
      } else {
        b.pushLog(`${fName} strikes ${target.name} for ${dmg} dmg (${enemyStat.hp}/${enemyStat.maxHp} HP).`)
      }
    }
  }

  // 2. Enemy Turn: Living hostiles in melee range counterattack with animation + authoritative HP loss
  const livingHostiles = findHostileMapEntities(b, heroTile, 9.5)
  const hasVelorien = b.completedPaganAltars.has('velorien')
  const equippedTorso = b.localEquippedSlots.get('torso')
  const armorMitigation = equippedTorso && (b.getItemDurability(equippedTorso)?.condition ?? 100) > 0 ? 2 : 0

  const nowTb = performance.now()
  for (const enemy of livingHostiles) {
    if (enemy.dist > 3.2) continue
    const status = b.retailEnemyStatuses.get(enemy.id)
    if (status && ((status.stunnedUntil ?? 0) > nowTb || (status.knockedDownUntil ?? 0) > nowTb)) {
      const label = (status.knockedDownUntil ?? 0) > nowTb ? 'knocked down' : 'stunned'
      b.retailEnemyStatuses.delete(enemy.id)
      spawnFloatingCombatText(b, enemy.tile[0], enemy.tile[1], label.toUpperCase(), 'status')
      b.pushLog(`${enemy.name} is ${label} and loses its turn!`)
      continue
    }
    const dir = compassDirectionForDelta(heroTile[0] - enemy.tile[0], heroTile[1] - enemy.tile[1])
    playTransientAnim(enemy.ent, 'Attack', dir, 380)
    if (equippedTorso) b.degradeItemDurability(equippedTorso, 2)
    const dmg = Math.max(1, Math.round((5 - armorMitigation) * (hasVelorien ? 0.7 : 1)))
    enemyCounterDamage += dmg
    flashActorSprite(heroEntity, 0xff4433, 180)
    playWorldSfx(b, 'sfx:melee-hit', heroTile)
    spawnImpactBurst(b, heroTile[0], heroTile[1], 'melee')
    spawnFloatingCombatText(b, heroTile[0], heroTile[1], `-${dmg}`, 'enemy-hit')
    b.pushLog(`${enemy.name} counter-attacks during the enemy turn for ${dmg} dmg!`)
  }
  if (enemyCounterDamage > 0) {
    await b.dispatchGameplay('drain-fatigue', { amount: 0, hpDamage: enemyCounterDamage }).catch(() => {})
  }

  return {
    enemyCounterDamage,
    followerDamageDealt,
    remainingHostiles: livingHostiles.length,
  }
}
