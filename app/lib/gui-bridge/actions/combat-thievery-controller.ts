// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import type {
  GameplaySnapshot,
  BetaWorldTargetInfo,
  CalledShotZoneKind,
  CombatModeKind,
} from '@openarcanum/agate/browser'
import type { EquipmentSlot, ItemRow } from '../../../types/runtime'
import type { ActiveCharacterInjury } from '../types'
import {
  flashActorSprite,
  getHeroTile,
  playWorldSfx,
  spawnFloatingCombatText,
  spawnImpactBurst,
  spawnProjectileTracer,
} from './combat-vfx-overlay'
import {
  isWorldNpcCurrentlyHostile,
  provokeNpcAndWitnesses,
  resolveTurnBasedAiRound,
  startLiveCombatLoop,
  startRealtimeAutoAttack,
  stopRealtimeAutoAttack,
} from './live-combat-loop'
import { checkWorldEntityLock } from './inventory-magick-controller'
import { triggerEntityScript } from './world-script-triggers'
import { resolveWeaponCombatProfile, rollWeaponProfileDamage } from './weapon-combat-profiles'
import {
  computeOracleAttackResolution,
  computeOracleCritterKillXp,
  computeOraclePerHitXp,
  inferWeaponDamageChannel,
  isAttackWithinWeaponReach,
  resolveTargetChannelResistance,
  type OracleResistanceProfile,
} from './oracle-combat-math'
import { getLoadedArchiveLoreSync } from '../data/archive-lore-catalog'
import { computeOracleBackstab, rollOracleCritHitEffect } from './oracle-combat-mechanics'
import {
  evaluateOracleDisarmTrapOutcome,
  evaluateOracleLockpickContext,
  evaluateOraclePickpocketContext,
} from './oracle-thievery-rules'
import { computeOracleGamblingBonus } from './oracle-social-economy'
import { extractSpellQueryFromScrollLabel } from './oracle-magick-rules'
import { evaluateOracleMedicalHeal, evaluateOracleRepairOutcome } from './oracle-survival-blessings'
import { evaluateWeaponMinStrength, matchesAmmoInventoryLabel } from './oracle-equipment-rules'
import { resolveFollowerSkillSubstitution } from './oracle-follower-progression'
import { selectBestTrainableSkill } from './oracle-skill-trainers'
import { resolveOracleCreatureDeathSfx, resolveOracleCreatureHitSfx } from './oracle-audio-dialogue-rules'
import { resolveArchiveMeleeSfxCue } from '../data/archive-sound-catalog'
import { resolveNpcEntityLocomotionMetrics } from '../data/retail-entity-helpers'
import {
  resolveOamodEntityCombatRecord,
  resolveOamodWeaponCombatProfile,
  rollOamodMultiChannelDamage,
} from '../data/archive-prototype-catalog'

export async function endTurnBasedRound(b: AuthoritativeGuiBridge): Promise<{
  ok: boolean
  round: number
  ap: number
  maxAp: number
  enemyCounterDamage: number
  error?: string
}> {
  const snap = b.controller.viewModel.snapshot
  if (!snap?.combat.active) {
    return {
      ok: false,
      round: 0,
      ap: 0,
      maxAp: 0,
      enemyCounterDamage: 0,
      error: 'No active turn-based combat encounter',
    }
  }
  await b.dispatchGameplay('end-turn', { resolveAiTurns: true })
  const aiRound = await resolveTurnBasedAiRound(b)
  const enemyCounterDamage = aiRound.enemyCounterDamage
  if (aiRound.remainingHostiles === 0) {
    await b.dispatchGameplay('end-encounter')
    b.inCombatMusicActive = false
    b.syncAreaSoundScheme({ inCombat: false })
    b.pushLog('Combat ended — all nearby enemies defeated.')
    const vmDone = b.controller.viewModel
    b.scheduleSync(0)
    return { ok: true, round: 0, ap: vmDone.remainingAp, maxAp: vmDone.maxAp, enemyCounterDamage }
  }
  const vm = b.controller.viewModel
  const round = vm.snapshot?.combat.round ?? 1
  b.pushLog(`Turn ended — Round ${round} begins (${vm.remainingAp}/${vm.maxAp} AP).`)
  b.scheduleSync(0)
  return { ok: true, round, ap: vm.remainingAp, maxAp: vm.maxAp, enemyCounterDamage }
}

export async function repairInventoryItem(b: AuthoritativeGuiBridge, 
  itemQuery?: string,
  options?: { readonly preWear?: number },
): Promise<{
  ok: boolean
  item?: string
  itemId?: string
  previousCondition?: number
  condition?: number
  maxCondition?: number
  repairSkillRanks?: number
  repairTraining?: string
  fateUsed?: boolean
  error?: string
}> {
  const q = (itemQuery ?? b.selectedInventoryItemId ?? '').trim().toLowerCase()
  const equippedCandidates = [...b.localEquippedSlots.values()]
  const invCandidates = b.getUnifiedInventoryItems()
  const allDurable = [
    ...equippedCandidates,
    ...invCandidates.filter(i => !equippedCandidates.some(e => e.id === i.id)),
  ].filter(i => b.isDurableGearItem(i))
  let target = q
    ? allDurable.find(
        i => i.id.toLowerCase() === q || i.id.toLowerCase().includes(q) || i.label.toLowerCase().includes(q),
      )
    : (allDurable.find(
        i => (b.getItemDurability(i)?.condition ?? 100) < (b.getItemDurability(i)?.maxCondition ?? 100),
      ) ?? allDurable[0])
  if (!target) {
    return {
      ok: false,
      error: q ? `No repairable weapon or armor matched "${itemQuery}"` : 'No repairable weapon or armor carried',
    }
  }
  if (typeof options?.preWear === 'number' && options.preWear > 0) {
    b.degradeItemDurability(target, options.preWear)
  }
  const before = b.getItemDurability(target) ?? { condition: 85, maxCondition: 100 }
  if (before.condition >= before.maxCondition && !(typeof options?.preWear === 'number' && options.preWear > 0)) {
    const msg = `${target.label} is already in pristine condition (${before.condition}/${before.maxCondition} HP).`
    b.pushLog(msg)
    b.scheduleSync(0)
    return {
      ok: true,
      item: target.label,
      itemId: target.id,
      previousCondition: before.condition,
      condition: before.condition,
      maxCondition: before.maxCondition,
      repairSkillRanks: b.getEffectiveSkillState('repair').ranks,
      repairTraining: b.getEffectiveSkillState('repair').training,
      fateUsed: false,
    }
  }
  const sk = b.getEffectiveSkillState('repair')
  const queuedFate = b.controller.viewModel.snapshot?.actor.queuedFateAction
  if (sk.ranks < 1 && queuedFate !== 'critical-success') {
    const msg = `Cannot field-repair ${target.label}: invest at least 1 rank in Repair (or visit a Blacksmith).`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, item: target.label, itemId: target.id, previousCondition: before.condition, error: msg }
  }
  const startCond = before.condition
  const res = (await b.dispatchGameplay('repair-item', {
    itemId: target.id,
    condition: startCond,
    maxCondition: before.maxCondition,
  })) as { condition?: number; maxCondition?: number; fateUsed?: boolean } | null
  if (!res) {
    return { ok: false, item: target.label, itemId: target.id, error: 'Field repair failed' }
  }
  const fateUsed = Boolean(res.fateUsed)
  const oracleRepair = evaluateOracleRepairOutcome({
    currentCondition: startCond,
    currentMaxCondition: before.maxCondition,
    repairRanks: sk.ranks,
    training: sk.training,
    fateCritical: fateUsed,
  })
  const nextCond = sk.training === 'master' || fateUsed ? oracleRepair.nextCondition : (res.condition ?? oracleRepair.nextCondition)
  const nextMax = sk.training === 'master' || fateUsed ? oracleRepair.nextMaxCondition : (res.maxCondition ?? oracleRepair.nextMaxCondition)
  b.itemDurability.set(target.id, { condition: nextCond, maxCondition: nextMax })
  const [hx, hy] = getHeroTile(b)
  playWorldSfx(b, 'chest-open', [hx, hy])
  spawnFloatingCombatText(b, hx, hy, `REPAIRED ${nextCond}/${nextMax}`, 'xp')
  b.pushLog(
    `Repaired ${target.label} (${startCond}/${before.maxCondition} → ${nextCond}/${nextMax} HP${sk.training === 'master' ? ', Master Repair: 0 max loss' : ''}${fateUsed ? ', Fate Critical!' : ''}).`,
  )
  b.scheduleSync(0)
  return {
    ok: true,
    item: target.label,
    itemId: target.id,
    previousCondition: startCond,
    condition: nextCond,
    maxCondition: nextMax,
    repairSkillRanks: sk.ranks,
    repairTraining: sk.training,
    fateUsed,
  }
}

export async function useNpcService(b: AuthoritativeGuiBridge, 
  service: 'repair' | 'identify' | 'heal' | 'inn-bed' | 'train',
  options?: {
    readonly itemQuery?: string
    readonly npcName?: string
    readonly spawnUnidentifiedIfNone?: boolean
    readonly skillQuery?: string
  },
): Promise<{
  ok: boolean
  service: 'repair' | 'identify' | 'heal' | 'inn-bed' | 'train'
  npcName: string
  feePaid?: number
  remainingGold?: number
  repairedItems?: readonly string[]
  identifiedItems?: readonly string[]
  trainedSkill?: string
  trainedTier?: string
  calendar?: { day: number; hour: number; minute: number }
  hp?: readonly [number, number]
  fatigue?: readonly [number, number]
  error?: string
}> {
  const snapBefore = b.controller.viewModel.snapshot
  const goldBefore = snapBefore?.actor.gold ?? 0
  const defaultNpc =
    service === 'identify'
      ? 'Wise Woman'
      : service === 'repair'
        ? (b.activeRetailMerchant?.npcName ?? 'Lloyd Gurloes (Blacksmith)')
        : service === 'inn-bed'
          ? 'Innkeeper'
          : service === 'train'
            ? (b.activeRetailMerchant?.npcName ?? 'Captain Owens')
            : 'Doc Roberts'
  const npcName = options?.npcName?.trim() || defaultNpc

  if (service === 'train') {
    const actorSkills = (snapBefore?.actor.skills ?? {}) as Record<
      string,
      { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }
    >
    const sel = selectBestTrainableSkill({
      npcName,
      requestedSkill: options?.skillQuery,
      heroGold: goldBefore,
      skills: actorSkills,
    })
    if (!sel.eligible || !sel.skillId || !sel.targetTier) {
      const msg = `${npcName}: "${sel.reason ?? 'You are not ready for training yet.'}"`
      b.pushLog(msg)
      b.scheduleSync(0)
      return { ok: false, service, npcName, error: msg }
    }
    const trainRes = await b.dispatchGameplay('train-skill', {
      skillId: sel.skillId,
      targetTier: sel.targetTier,
      masteryQuestCompleted: sel.targetTier === 'master',
    })
    if (!trainRes) {
      const msg = `${npcName}: "Unable to complete ${sel.targetTier} ${sel.skillId} training."`
      b.pushLog(msg)
      b.scheduleSync(0)
      return { ok: false, service, npcName, error: msg }
    }
    const remGold = b.controller.viewModel.snapshot?.actor.gold ?? Math.max(0, goldBefore - sel.fee)
    b.pushLog(
      `${npcName} trained you to ${sel.targetTier.toUpperCase()} in ${sel.skillId.replace(/-/g, ' ')} (-${sel.fee}g)!`,
    )
    b.scheduleSync(0)
    return {
      ok: true,
      service,
      npcName,
      feePaid: sel.fee,
      remainingGold: remGold,
      trainedSkill: sel.skillId,
      trainedTier: sel.targetTier,
    }
  }

  if (service === 'inn-bed') {
    const fee = 25
    if (goldBefore < fee) {
      const msg = `${npcName}: "A room for the night costs ${fee} gold coins (you carry ${goldBefore})."`
      b.pushLog(msg)
      b.scheduleSync(0)
      return { ok: false, service, npcName, error: msg }
    }
    await b.dispatchGameplay('adjust-gold', { delta: -fee })
    await b.dispatchGameplay('rest', { kind: 'inn-bed', hostileWithinRange: false })
    const vm = b.controller.viewModel
    const cal = vm.snapshot?.worldClock ?? { day: 2, hour: 8, minute: 0 }
    const remGold = vm.snapshot?.actor.gold ?? Math.max(0, goldBefore - fee)
    b.pushLog(
      `Rented a warm bed at ${npcName}'s inn (-${fee} gold) — rested until Day ${cal.day}, ${String(cal.hour).padStart(2, '0')}:${String(cal.minute).padStart(2, '0')}. Full Health & Fatigue restored!`,
    )
    b.scheduleSync(0)
    return {
      ok: true,
      service,
      npcName,
      feePaid: fee,
      remainingGold: remGold,
      calendar: { day: cal.day, hour: cal.hour, minute: cal.minute },
      hp: [vm.healthVial.current, vm.healthVial.max],
      fatigue: [vm.fatigueVial.current, vm.fatigueVial.max],
    }
  }

  const fee = service === 'identify' ? 100 : service === 'heal' ? 50 : 40
  if (goldBefore < fee) {
    const msg = `${npcName}: "That ${service} service costs ${fee} gold coins (you have ${goldBefore})."`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, service, npcName, error: msg }
  }

  if (service === 'identify') {
    const q = (options?.itemQuery ?? '').trim().toLowerCase()
    const hasUnid =
      b.lootedRetailItems.some(it => /^unidentified\b/i.test(it.label)) ||
      (snapBefore?.actor.inventory ?? []).some(it => !it.identified)
    if (!hasUnid && options?.spawnUnidentifiedIfNone) {
      b.lootedRetailItems.push({
        id: `mystery-artifact-${Date.now()}`,
        label: 'Unidentified Magick Ring',
        quantity: 1,
        type: 'Armor',
        prototypeId: 2804,
      })
    }
    const res = (await b.dispatchGameplay('merchant-service', { service: 'identify' })) as {
      feePaid?: number
      remainingGold?: number
    } | null
    if (!res) return { ok: false, service, npcName, error: 'Merchant identify command failed' }
    const identifiedItems: string[] = []
    const revealTitle = (rawLabel: string): string => {
      const l = rawLabel.toLowerCase()
      if (l.includes('ring')) return 'Ring of Virility (+2 CN)'
      if (l.includes('dagger') || l.includes('blade')) return 'Arcane Dagger (+4 Magick Dmg)'
      if (l.includes('sword')) return 'Enchanted Broadsword (+6 Dmg)'
      if (l.includes('amulet') || l.includes('medallion')) return "Amulet of N'Tala (+1 ST, +1 CN)"
      if (l.includes('robe') || l.includes('armor')) return 'Charmed Traveller Cloak (+12 AC)'
      return rawLabel.replace(/^Unidentified\s+/i, 'Enchanted ')
    }
    for (let i = 0; i < b.lootedRetailItems.length; i++) {
      const it = b.lootedRetailItems[i]!
      if (!/^unidentified\b/i.test(it.label)) continue
      if (q && !it.label.toLowerCase().includes(q) && !it.id.toLowerCase().includes(q)) continue
      const revealed = revealTitle(it.label)
      b.lootedRetailItems[i] = { ...it, label: revealed }
      identifiedItems.push(revealed)
    }
    for (const snapIt of b.controller.viewModel.snapshot?.actor.inventory ?? []) {
      if (!snapIt.identified) {
        await b.dispatchGameplay('identify-item', { itemId: snapIt.id })
        identifiedItems.push(snapIt.name)
      }
    }
    const remGold = b.controller.viewModel.snapshot?.actor.gold ?? Math.max(0, goldBefore - fee)
    b.pushLog(
      identifiedItems.length > 0
        ? `${npcName} divined ${identifiedItems.join(', ')} (-${res.feePaid ?? fee} gold)!`
        : `${npcName} inspected your pack — all carried artifacts are now identified (-${res.feePaid ?? fee} gold).`,
    )
    b.scheduleSync(0)
    return { ok: true, service, npcName, feePaid: res.feePaid ?? fee, remainingGold: remGold, identifiedItems }
  }

  if (service === 'repair') {
    const res = (await b.dispatchGameplay('merchant-service', { service: 'repair' })) as {
      feePaid?: number
      remainingGold?: number
    } | null
    if (!res) return { ok: false, service, npcName, error: 'Merchant repair command failed' }
    const q = (options?.itemQuery ?? '').trim().toLowerCase()
    const repairedItems: string[] = []
    const candidates = [...b.localEquippedSlots.values(), ...b.getUnifiedInventoryItems()]
    const seen = new Set<string>()
    for (const it of candidates) {
      if (seen.has(it.id) || !b.isDurableGearItem(it)) continue
      seen.add(it.id)
      if (q && !it.label.toLowerCase().includes(q) && !it.id.toLowerCase().includes(q)) continue
      const dur = b.getItemDurability(it)
      if (dur && (dur.condition < dur.maxCondition || q)) {
        b.itemDurability.set(it.id, { condition: dur.maxCondition, maxCondition: dur.maxCondition })
        repairedItems.push(`${it.label} (${dur.maxCondition}/${dur.maxCondition})`)
      }
    }
    const remGold = b.controller.viewModel.snapshot?.actor.gold ?? Math.max(0, goldBefore - fee)
    b.pushLog(
      repairedItems.length > 0
        ? `${npcName} forged & restored ${repairedItems.join(', ')} (-${res.feePaid ?? fee} gold)!`
        : `${npcName} polished all equipped weapons & armor to 100% durability (-${res.feePaid ?? fee} gold).`,
    )
    b.scheduleSync(0)
    return { ok: true, service, npcName, feePaid: res.feePaid ?? fee, remainingGold: remGold, repairedItems }
  }

  // service === 'heal'
  const res = (await b.dispatchGameplay('merchant-service', { service: 'heal' })) as {
    feePaid?: number
    remainingGold?: number
  } | null
  if (!res) return { ok: false, service, npcName, error: 'Healer service command failed' }
  b.activeInjuries.splice(0, b.activeInjuries.length)
  b.poisonLevel = 0
  const vm = b.controller.viewModel
  const remGold = vm.snapshot?.actor.gold ?? Math.max(0, goldBefore - fee)
  b.pushLog(
    `${npcName} tended the party's wounds, purged venom & mended injuries — full Health restored (-${res.feePaid ?? fee} gold)!`,
  )
  b.scheduleSync(0)
  return {
    ok: true,
    service,
    npcName,
    feePaid: res.feePaid ?? fee,
    remainingGold: remGold,
    hp: [vm.healthVial.current, vm.healthVial.max],
    fatigue: [vm.fatigueVial.current, vm.fatigueVial.max],
  }
}

export async function gambleWithNpc(b: AuthoritativeGuiBridge, 
  wagerGold = 50,
  options?: { readonly npcName?: string; readonly forItem?: boolean; readonly roll?: number },
): Promise<{
  ok: boolean
  npcName: string
  wagerGold: number
  won: boolean
  goldDelta: number
  remainingGold: number
  wonItem?: string
  gamblingRanks: number
  gamblingTraining: string
  error?: string
}> {
  const npcName = options?.npcName?.trim() || b.activeRetailMerchant?.npcName || 'Tavern Gambler'
  const amount = Math.max(10, Math.min(500, Math.trunc(wagerGold || 50)))
  const curGold = b.controller.viewModel.snapshot?.actor.gold ?? 0
  const sk = b.getEffectiveSkillState('gambling')
  if (curGold < amount) {
    const msg = `${npcName}: "Put ${amount} gold on the table first (you only carry ${curGold})."`
    b.pushLog(msg)
    b.scheduleSync(0)
    return {
      ok: false,
      npcName,
      wagerGold: amount,
      won: false,
      goldDelta: 0,
      remainingGold: curGold,
      gamblingRanks: sk.ranks,
      gamblingTraining: sk.training,
      error: msg,
    }
  }
  const gambleBonus = computeOracleGamblingBonus(amount, sk.training)
  const effectiveRoll =
    typeof options?.roll === 'number' ? Math.max(1, options.roll - gambleBonus.bonusRollReduction) : undefined
  const res = (await b.dispatchGameplay('gamble', {
    wagerGold: amount,
    ...(typeof effectiveRoll === 'number' ? { roll: effectiveRoll } : {}),
  })) as { outcome?: { won?: boolean; goldDelta?: number; wonItemId?: string | null }; remainingGold?: number } | null
  if (!res?.outcome) {
    return {
      ok: false,
      npcName,
      wagerGold: amount,
      won: false,
      goldDelta: 0,
      remainingGold: curGold,
      gamblingRanks: sk.ranks,
      gamblingTraining: sk.training,
      error: 'Gambling wager could not be resolved',
    }
  }
  const won = Boolean(res.outcome.won)
  let goldDelta = res.outcome.goldDelta ?? (won ? amount : -amount)
  if (won && gambleBonus.payoutMultiplier > 1) {
    const extraGold = Math.round(amount * (gambleBonus.payoutMultiplier - 1))
    if (extraGold > 0) {
      await b.dispatchGameplay('adjust-gold', { delta: extraGold }).catch(() => {})
      goldDelta += extraGold
    }
  }
  const remainingGold = res.remainingGold ?? b.controller.viewModel.snapshot?.actor.gold ?? curGold + goldDelta
  let wonItem: string | undefined
  if (won && (options?.forItem || gambleBonus.eligibleForItemPrize || res.outcome.wonItemId)) {
    const prizeLabel = amount >= 150 ? 'Unidentified Enchanted Dagger' : 'Unidentified Magick Ring'
    const prizeId = `gamble-prize-${Date.now()}`
    b.lootedRetailItems.push({
      id: prizeId,
      label: prizeLabel,
      quantity: 1,
      type: prizeLabel.includes('Dagger') ? 'Weapon' : 'Armor',
      prototypeId: prizeLabel.includes('Dagger') ? 6001 : 2804,
    })
    wonItem = prizeLabel
  }
  const [hx, hy] = getHeroTile(b)
  playWorldSfx(b, won ? 'chest-open' : 'ui-click', [hx, hy])
  spawnFloatingCombatText(
    b,
    hx,
    hy,
    won ? `+${goldDelta}g WON!` : `${goldDelta}g LOST`,
    won ? 'xp' : 'status',
  )
  b.pushLog(
    won
      ? `Won dice wager against ${npcName} (+${goldDelta} gold${wonItem ? ` & ${wonItem}` : ''}; Gambling Rank ${sk.ranks})!`
      : `Lost dice wager to ${npcName} (${goldDelta} gold; Gambling Rank ${sk.ranks}).`,
  )
  b.scheduleSync(0)
  return {
    ok: true,
    npcName,
    wagerGold: amount,
    won,
    goldDelta,
    remainingGold,
    ...(wonItem ? { wonItem } : {}),
    gamblingRanks: sk.ranks,
    gamblingTraining: sk.training,
  }
}

export function findNearbyLivingHostile(b: AuthoritativeGuiBridge, 
  maxDistTiles = 18,
): { readonly id: string; readonly name: string; readonly distance: number } | null {
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number } } }
    map?: unknown
    world?: { entityManager?: { entities?: Map<string, unknown> } }
  }
  const entities = clientAny.world?.entityManager?.entities
  const pLoc = clientAny.player?.base?.location
  if (!entities || !pLoc) return null
  const px = Math.round(pLoc.x)
  const py = Math.round(pLoc.y)
  let best: { readonly id: string; readonly name: string; readonly distance: number } | null = null
  for (const ent of entities.values()) {
    if (!ent || ent === clientAny.player) continue
    const rec = ent as Record<string, unknown>
    if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
    const base = rec.base as
      | {
          type?: string
          location?: { x?: number; y?: number }
          health?: { damage?: number }
          flags?: { has?: (f: string) => boolean }
        }
      | undefined
    if (!base || base.type !== 'Npc') continue
    if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
    const critter = rec.critter as
      | { deathTime?: number; flags?: { has?: (f: string) => boolean } | string[] }
      | undefined
    const anim =
      (rec.visual as { getCurrent?: () => { animation?: string } } | undefined)?.getCurrent?.()?.animation ?? null
    if (anim === 'FallDown' || (base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0) continue
    if ([...b.recruitedFollowerEntities.values()].includes(rec)) continue
    const disp = b.resolveEntityDisplayName(rec)
    if (/\b(bunny|rabbit|sheep|cow|pig|chicken|rooster|dog|hound|cat|squirrel|deer|horse|donkey|mule|goat|duck|bird)\b/i.test(disp)) {
      continue
    }
    const isAnimal = Array.isArray(critter?.flags)
      ? critter!.flags.includes('Animal')
      : Boolean(critter?.flags?.has?.('Animal'))
    const isHostileMonster =
      isAnimal ||
      /wolf|kite|rat|zombie|skeleton|ghoul|spider|bear|boar|molochean|assassin|stalker|warven|beast|demon|elemental/i.test(
        disp,
      )
    if (!isHostileMonster) continue
    const d = Math.hypot((base.location?.x ?? 0) - px, (base.location?.y ?? 0) - py)
    if (d <= maxDistTiles && (!best || d < best.distance)) {
      best = { id: String(rec.sourcePath ?? rec.id ?? disp), name: disp, distance: Number(d.toFixed(1)) }
    }
  }
  return best
}

export async function pickLockWorldTarget(b: AuthoritativeGuiBridge, targetQuery?: string): Promise<{
  ok: boolean
  targetId?: string
  name?: string
  unlocked?: boolean
  jammed?: boolean
  fateUsed?: boolean
  error?: string
}> {
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number } } }
    map?: unknown
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    movePlayerTo?: (dest: [number, number]) => Promise<unknown>
  }
  const entities = clientAny.world?.entityManager?.entities
  const pLoc = clientAny.player?.base?.location
    ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
    : ([0, 0] as const)
  const q = (targetQuery ?? b.controller.viewModel.selectedTarget?.id ?? '').trim().toLowerCase()
  let targetEnt: Record<string, unknown> | null = null
  let bestDist = Infinity
  if (entities && typeof entities.values === 'function') {
    for (const ent of entities.values()) {
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as
        | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
        | undefined
      if (!base || (base.type !== 'Portal' && base.type !== 'Container')) continue
      if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      const disp = b.resolveEntityDisplayName(rec)
      if (/non opening window|stained glass/i.test(disp)) continue
      const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
      const matches = q
        ? sp.toLowerCase() === q || sp.toLowerCase().includes(q) || disp.toLowerCase().includes(q)
        : d <= 14 &&
          rec.portalOpen !== true &&
          !b.unlockedWorldLockIds.has(sp) &&
          checkWorldEntityLock(b, rec, sp, disp).locked
      if (matches && d < bestDist) {
        bestDist = d
        targetEnt = rec
      }
    }
  }
  if (!targetEnt)
    return {
      ok: false,
      error: q ? `No lockable door or container matched "${targetQuery}"` : 'No locked door or container nearby',
    }
  const sourceId = String(targetEnt.sourcePath ?? targetEnt.id ?? '')
  const disp = b.resolveEntityDisplayName(targetEnt)
  const base = targetEnt.base as {
    type?: string
    location?: { x?: number; y?: number }
    flags?: { add?: (f: string) => void }
  }
  const actionEpoch = b.interruptPlayerActions()
  const tx = Math.round(base.location?.x ?? pLoc[0])
  const ty = Math.round(base.location?.y ?? pLoc[1])
  if (Math.hypot(tx - pLoc[0], ty - pLoc[1]) > 2.2) {
    const reached = await b.approachWorldTile(
      [
        [tx, ty + 1],
        [tx + 1, ty],
        [tx, ty - 1],
        [tx - 1, ty],
      ],
      5000,
      actionEpoch,
    )
    if (!reached || b.playerActionEpoch !== actionEpoch) {
      return { ok: false, targetId: sourceId, name: disp, unlocked: false, jammed: false, error: 'Action interrupted' }
    }
  }
  if (b.jammedWorldLockIds.has(sourceId)) {
    const msg = `The lock on ${disp} is jammed! Cast Unlocking Cantrip or bash it open.`
    playWorldSfx(b, 'sfx:trap-arm', [tx, ty])
    spawnFloatingCombatText(b, tx, ty, 'JAMMED!', 'enemy-hit')
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, targetId: sourceId, name: disp, unlocked: false, jammed: true, error: msg }
  }
  // Check exact `.oamod` lock flags & strict `keyID`/`keyId` matching first (blocks unlocked-door XP farming & universal skeleton-key bug!)
  const lockCheck = checkWorldEntityLock(b, targetEnt, sourceId, disp)
  if (!lockCheck.locked) {
    if (lockCheck.unlockedByKey) {
      if (base.type === 'Portal') {
        await b.toggleWorldPortal(sourceId, true).catch(() => {})
      }
      b.scheduleSync(0)
      return { ok: true, targetId: sourceId, name: disp, unlocked: true, jammed: false, fateUsed: false }
    }
    const msg = `${disp} is not locked.`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, targetId: sourceId, name: disp, unlocked: true, jammed: false, error: msg }
  }
  const inv = b.getUnifiedInventoryItems()
  const hasAutoKey = inv.some(i => /auto skeleton key/i.test(i.label))
  const hasStandardLockpicks = inv.some(
    i => (/lockpick/i.test(i.label) && !/crude/i.test(i.label)) || i.prototypeId === 15084,
  )
  const hasCrudeLockpicks = inv.some(i => /crude lockpick/i.test(i.label) || i.prototypeId === 15178 || i.prototypeId === 12004)
  const hasLockpicks = hasAutoKey || hasStandardLockpicks || hasCrudeLockpicks
  const queuedFate = b.controller.viewModel.snapshot?.actor.queuedFateAction
  if (!hasLockpicks && queuedFate !== 'lockpick' && queuedFate !== 'critical-success') {
    const msg = `You need Lockpicks (or Auto Skeleton Key) to pick ${disp}!`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, targetId: sourceId, name: disp, unlocked: false, error: msg }
  }
  const containerMeta = targetEnt.container as { lockDifficulty?: number } | undefined
  const portalMeta = targetEnt.portal as { lockDifficulty?: number } | undefined
  const rawDiff = containerMeta?.lockDifficulty ?? portalMeta?.lockDifficulty ?? 20
  const lockState = b.getEffectiveSkillState('pick-locks')
  const lockTraining = lockState.training
  const followerSub = resolveFollowerSkillSubstitution({
    skillKey: 'pick_locks',
    heroRanks: lockState.ranks,
    heroLevel: b.controller.viewModel.snapshot?.actor.level ?? 1,
    followers: [...b.recruitedNpcNames].map(name => ({
      name,
      order: b.recruitedFollowerOrders.get(name) ?? 'follow',
    })),
  })
  if (followerSub.delegated && followerSub.followerName) {
    b.pushLog(`${followerSub.followerName} steps in to pick the lock on ${disp} (Pick Locks ${followerSub.effectiveRanks})!`)
  }
  const isDarkOrNight =
    (b.controller.viewModel.snapshot?.worldClock.hour ?? 10) >= 20 ||
    (b.controller.viewModel.snapshot?.worldClock.hour ?? 10) <= 5
  const isProwling = Boolean(b.controller.viewModel.prowling)
  // Find nearest living non-follower NPC witness for authentic CatchingThief notification
  let nearestWitnessName: string | null = null
  let nearestWitnessDist: number | null = null
  if (entities && typeof entities.values === 'function') {
    for (const ent of entities.values()) {
      if (!ent || ent === clientAny.player) continue
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const eb = rec.base as { type?: string; location?: { x?: number; y?: number }; health?: { damage?: number } } | undefined
      if (!eb || eb.type !== 'Npc' || (eb.health?.damage ?? 0) >= 1000) continue
      const wName = b.resolveEntityDisplayName(rec)
      if (b.recruitedFollowerOrders.has(wName)) continue
      const wd = Math.hypot((eb.location?.x ?? 0) - tx, (eb.location?.y ?? 0) - ty)
      if (nearestWitnessDist === null || wd < nearestWitnessDist) {
        nearestWitnessDist = wd
        nearestWitnessName = wName
      }
    }
  }
  const lockCtx = evaluateOracleLockpickContext({
    rawDifficulty: rawDiff,
    training: lockTraining,
    hasAutoSkeletonKey: hasAutoKey,
    hasCrudeLockpicksOnly: hasCrudeLockpicks && !hasStandardLockpicks && !hasAutoKey,
    isDarkOrNight,
    prowling: isProwling,
    nearestWitnessDistance: nearestWitnessDist,
  })
  const res = (await b.dispatchGameplay('lockpick', {
    targetId: sourceId,
    hasLockpicks: true,
    difficulty: Math.max(5, lockCtx.effectiveDifficulty - followerSub.bonusRanks * 8),
    ...(lockCheck.lockKeyId ? { keyId: lockCheck.lockKeyId } : {}),
  })) as { outcome?: { unlocked?: boolean; jammed?: boolean; jammedNow?: boolean }; fateUsed?: boolean } | null
  const unlocked = Boolean(res?.outcome?.unlocked)
  const jammed = Boolean(res?.outcome?.jammedNow ?? res?.outcome?.jammed)
  const fateUsed = Boolean(res?.fateUsed)
  if (unlocked) {
    b.unlockedWorldLockIds.add(sourceId)
    b.jammedWorldLockIds.delete(sourceId)
    if (base.type === 'Portal') {
      await b.toggleWorldPortal(sourceId, true).catch(() => {})
    }
    b.retailXpEarned += 30
    void b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: 30 }).catch(() => {})
    void triggerEntityScript(b, targetEnt, sourceId, disp, 'Unlock')
    playWorldSfx(b, 'sfx:unlock', [tx, ty])
    spawnFloatingCombatText(b, tx, ty, 'UNLOCKED! +30 XP', 'xp')
    b.pushLog(`Picked lock on ${disp}${fateUsed ? ' (Fate Point: Force Pick Lock!)' : ''}! (+30 XP)`)
  } else if (jammed) {
    b.jammedWorldLockIds.add(sourceId)
    playWorldSfx(b, 'sfx:trap-arm', [tx, ty])
    spawnFloatingCombatText(b, tx, ty, 'LOCK JAMMED!', 'enemy-hit')
    b.pushLog(`Critical failure — jammed the lock on ${disp}!`)
  } else {
    playWorldSfx(b, 'sfx:lock-fail', [tx, ty])
    spawnFloatingCombatText(b, tx, ty, 'LOCKPICK FAILED', 'status')
    b.pushLog(`Failed to pick the lock on ${disp}.`)
  }
  if (lockCtx.witnessDetected && nearestWitnessName) {
    spawnFloatingCombatText(b, tx, ty, `${nearestWitnessName}: STOP THIEF!`, 'enemy-hit')
    b.pushLog(`${nearestWitnessName} witnessed you tampering with ${disp}! (${lockCtx.witnessReactionPenalty} Reaction)`)
    const townName = b.retailGameAreas[String(b.currentOverlandAreaId)]?.name ?? 'Shrouded Hills'
    void b
      .dispatchGameplay('commit-crime', {
        town: townName,
        crimeKind: 'trespass',
        witnessed: true,
        witnessName: nearestWitnessName,
      })
      .catch(() => {})
  }
  b.scheduleSync(0)
  return {
    ok: unlocked,
    targetId: sourceId,
    name: disp,
    unlocked,
    jammed,
    fateUsed,
    ...(!unlocked ? { error: jammed ? 'Lock jammed' : 'Lockpick attempt failed' } : {}),
  }
}

export async function pickPocketWorldNpc(b: AuthoritativeGuiBridge, targetQuery?: string): Promise<{
  ok: boolean
  targetId?: string
  npcName?: string
  stolenItem?: string
  stolenGold?: number
  caught?: boolean
  fateUsed?: boolean
  error?: string
}> {
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number } } }
    map?: unknown
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    movePlayerTo?: (dest: [number, number]) => Promise<unknown>
  }
  const entities = clientAny.world?.entityManager?.entities
  const pLoc = clientAny.player?.base?.location
    ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
    : ([0, 0] as const)
  const q = (targetQuery ?? b.controller.viewModel.selectedTarget?.id ?? '').trim().toLowerCase()
  if (!q) return { ok: false, error: 'Expected NPC target name or sourcePath to Pick Pocket' }
  let npcEnt: Record<string, unknown> | null = null
  let bestDist = Infinity
  if (entities && typeof entities.values === 'function') {
    for (const ent of entities.values()) {
      if (!ent || ent === clientAny.player) continue
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as
        | {
            type?: string
            location?: { x?: number; y?: number }
            health?: { damage?: number }
            flags?: { has?: (f: string) => boolean }
          }
        | undefined
      if (!base || base.type !== 'Npc') continue
      if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
      const critter = rec.critter as { deathTime?: number } | undefined
      if ((base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0) continue
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      const disp = b.resolveEntityDisplayName(rec)
      if (sp.toLowerCase() === q || sp.toLowerCase().includes(q) || disp.toLowerCase().includes(q)) {
        const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
        if (d < bestDist) {
          bestDist = d
          npcEnt = rec
        }
      }
    }
  }
  if (!npcEnt) return { ok: false, error: `No living NPC matched "${targetQuery}"` }
  const sourceId = String(npcEnt.sourcePath ?? npcEnt.id ?? '')
  const npcName = b.resolveEntityDisplayName(npcEnt)
  const base = npcEnt.base as { location?: { x?: number; y?: number } }
  const actionEpoch = b.interruptPlayerActions()
  const tx = Math.round(base.location?.x ?? pLoc[0])
  const ty = Math.round(base.location?.y ?? pLoc[1])
  if (Math.hypot(tx - pLoc[0], ty - pLoc[1]) > 2.2) {
    const reached = await b.approachWorldTile(
      [
        [tx, ty + 1],
        [tx + 1, ty],
        [tx, ty - 1],
        [tx - 1, ty],
      ],
      5000,
      actionEpoch,
    )
    if (!reached || b.playerActionEpoch !== actionEpoch) {
      return { ok: false, targetId: sourceId, npcName, caught: false, error: 'Action interrupted' }
    }
  }
  const ppTraining = b.getEffectiveSkillState('pick-pocket').training
  const isDarkOrNight =
    (b.controller.viewModel.snapshot?.worldClock.hour ?? 10) >= 20 ||
    (b.controller.viewModel.snapshot?.worldClock.hour ?? 10) <= 5
  const currentReaction =
    b.activeRetailDialogue && b.activeRetailDialogue.npcName === npcName
      ? b.activeRetailDialogue.reaction
      : (b.npcReactions.get(npcName.toLowerCase()) ?? 50)
  const npcCombatRec = resolveOamodEntityCombatRecord(b, npcEnt, npcName)
  const sleepingPenalty = npcEnt.__oaSleepingAtNight === true ? 4 : 0
  const baseNpcPerception = Math.max(1, npcCombatRec.profile.perception - sleepingPenalty)
  let pool = b.retailLootInventories.get(sourceId)
  if (!pool) {
    pool = b.buildRetailEntityLoot(npcEnt, sourceId)
    b.retailLootInventories.set(sourceId, pool)
  }
  const ppCtx = evaluateOraclePickpocketContext({
    baseTargetPerception: baseNpcPerception,
    training: ppTraining,
    prowling: Boolean(b.controller.viewModel.prowling),
    isDarkOrNight,
    priorCaughtCount: b.pickpocketedWorldNpcIds.has(`caught:${sourceId}`) ? 1 : 0,
    currentReaction,
  })
  const stealableNonGold = pool.find(it => it.type !== 'Gold' && (!it.isEquippedOnNpc || ppCtx.canStealEquipped))
  const stealableGoldRow = pool.find(it => it.type === 'Gold' && (it.quantity ?? 0) > 0)
  const res = (await b.dispatchGameplay('pickpocket', {
    targetId: sourceId,
    action: 'steal',
    targetPerception: ppCtx.effectiveTargetPerception,
    itemWeightStone: stealableNonGold?.weight ?? 2,
    itemEquipped: Boolean(stealableNonGold?.isEquippedOnNpc),
    itemIsArmor: stealableNonGold?.type === 'Armor',
  })) as { outcome?: { succeeded?: boolean; caught?: boolean }; fateUsed?: boolean } | null
  const succeeded = Boolean(res?.outcome?.succeeded)
  const caught = Boolean(res?.outcome?.caught)
  const fateUsed = Boolean(res?.fateUsed)
  if (succeeded) {
    let stolenItem: string | undefined
    let stolenGold = 0
    if (stealableNonGold) {
      const idx = pool.findIndex(it => it.id === stealableNonGold.id)
      if (idx >= 0) pool.splice(idx, 1)
      b.lootedRetailItems.push({ ...stealableNonGold, id: `stolen:${stealableNonGold.id}`, isEquippedOnNpc: false })
      stolenItem = stealableNonGold.label
    } else if (stealableGoldRow) {
      const idx = pool.findIndex(it => it.id === stealableGoldRow.id)
      if (idx >= 0) pool.splice(idx, 1)
      stolenGold = Math.max(1, stealableGoldRow.quantity ?? 1)
      await b.dispatchGameplay('adjust-gold', { delta: stolenGold })
    } else if (!b.pickpocketedWorldNpcIds.has(sourceId)) {
      if (pool.some(it => it.isEquippedOnNpc)) {
        b.pushLog(`${npcName}'s remaining gear is equipped — Master Pick Pocket is required to lift worn items!`)
        b.scheduleSync(0)
        return { ok: false, targetId: sourceId, npcName, caught: false, fateUsed, error: 'Master Pick Pocket required for equipped items' }
      }
      stolenGold = 18
      await b.dispatchGameplay('adjust-gold', { delta: stolenGold })
    } else {
      b.pushLog(`${npcName}'s pockets are already empty.`)
      b.scheduleSync(0)
      return { ok: true, targetId: sourceId, npcName, stolenGold: 0, fateUsed }
    }
    b.pickpocketedWorldNpcIds.add(sourceId)
    playWorldSfx(b, 'chest-open', [tx, ty])
    spawnFloatingCombatText(b, tx, ty, `STOLEN: ${stolenItem ?? `${stolenGold}g`}`, 'xp')
    b.pushLog(
      `Pickpocketed ${stolenItem ? stolenItem : `${stolenGold} gold coins`} from ${npcName}${fateUsed ? ' (Fate Point: Force Pick Pocket!)' : ''}!`,
    )
    b.scheduleSync(0)
    return {
      ok: true,
      targetId: sourceId,
      npcName,
      ...(stolenItem ? { stolenItem } : {}),
      stolenGold,
      caught: false,
      fateUsed,
    }
  }
  if (caught) {
    b.pickpocketedWorldNpcIds.add(`caught:${sourceId}`)
    const nextReaction = Math.max(0, currentReaction + ppCtx.reactionDeltaIfCaught)
    b.npcReactions.set(npcName.toLowerCase(), nextReaction)
    if (b.activeRetailDialogue && b.activeRetailDialogue.npcName === npcName) {
      b.activeRetailDialogue.reaction = Math.max(1, nextReaction)
    }
    void triggerEntityScript(b, npcEnt, sourceId, npcName, 'CatchThief')
    const townName = b.retailGameAreas[String(b.currentOverlandAreaId)]?.name ?? 'Shrouded Hills'
    void b
      .dispatchGameplay('commit-crime', {
        town: townName,
        crimeKind: 'theft',
        witnessed: true,
        witnessName: npcName,
      })
      .catch(() => {})
    if (ppCtx.escalatesToHostileIfCaught || nextReaction <= 10) {
      provokeNpcAndWitnesses(b, sourceId, npcEnt)
      startLiveCombatLoop(b)
      if (b.controller.viewModel.combatMode !== 'realtime' && !b.controller.viewModel.snapshot?.combat.active) {
        const nVis = (npcEnt.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
        const nSpd = resolveNpcEntityLocomotionMetrics(npcEnt, nVis, nVis?.sprite, true, { fallbackName: npcName }).effectiveSpeed
        await b
          .dispatchGameplay('start-encounter', {
            mode: b.controller.viewModel.combatMode,
            enemyIds: [sourceId],
            enemySpeeds: { [sourceId]: nSpd },
          })
          .catch(() => {})
      }
    }
    playWorldSfx(b, 'sfx:trap-arm', [tx, ty])
    spawnFloatingCombatText(
      b,
      tx,
      ty,
      ppCtx.escalatesToHostileIfCaught || nextReaction <= 10 ? 'THIEF! HOSTILE!' : 'CAUGHT! -30',
      'enemy-hit',
    )
    b.pushLog(
      `Caught attempting to pickpocket ${npcName}! (${ppCtx.reactionDeltaIfCaught} Reaction${ppCtx.escalatesToHostileIfCaught || nextReaction <= 10 ? ' — turned hostile!' : ''})`,
    )
  } else {
    playWorldSfx(b, 'ui-click', [tx, ty])
    spawnFloatingCombatText(b, tx, ty, 'EMPTY HAND', 'status')
    b.pushLog(`Pickpocket attempt on ${npcName} came up empty.`)
  }
  b.scheduleSync(0)
  return {
    ok: false,
    targetId: sourceId,
    npcName,
    caught,
    fateUsed,
    error: caught ? `Caught pickpocketing ${npcName}` : 'Pickpocket failed',
  }
}

export function resolveGenuineWorldTrapMeta(
  b: AuthoritativeGuiBridge,
  rec: Record<string, unknown>,
  disp: string,
): { readonly isTrapped: boolean; readonly difficulty: number; readonly damage: number; readonly isMagickal: boolean; readonly trapId: string } {
  const sp = String(rec.sourcePath ?? rec.id ?? '')
  if (b.disarmedWorldTrapIds.has(sp)) {
    return { isTrapped: false, difficulty: 0, damage: 0, isMagickal: false, trapId: sp }
  }
  const base = rec.base as { type?: string; location?: { x?: number; y?: number } } | undefined
  const trapComp = (rec.trap ?? rec.Trap) as { difficulty?: number; damage?: number; flags?: unknown } | undefined
  const scripts = rec.scripts as ReadonlyArray<{ slot?: number | string; scriptId?: number | string } | number> | undefined
  const hasTrapScript = Array.isArray(scripts)
    ? scripts.some(entry => {
        if (!entry || typeof entry !== 'object') return false
        const slot = entry.slot
        return slot === 6 || slot === 'SanTrap' || slot === 'Trap'
      })
    : false
  let colocatedTrapId: string | null = null
  let colocatedDiff = 0
  if (base?.type !== 'Trap' && !trapComp && !hasTrapScript && base?.location) {
    const clientAny = b.client as unknown as {
      map?: unknown
      world?: { entityManager?: { entities?: Map<string, unknown> } }
    }
    const entities = clientAny.world?.entityManager?.entities
    if (entities && typeof entities.values === 'function') {
      const bx = base.location.x ?? 0
      const by = base.location.y ?? 0
      for (const other of entities.values()) {
        const oRec = other as Record<string, unknown>
        if (oRec === rec) continue
        if (clientAny.map && oRec.map && oRec.map !== clientAny.map) continue
        const ob = oRec.base as { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } } | undefined
        if (!ob || ob.type !== 'Trap' || !ob.location) continue
        if (ob.flags?.has?.('Off') || ob.flags?.has?.('Destroyed')) continue
        const osp = String(oRec.sourcePath ?? oRec.id ?? '')
        if (b.disarmedWorldTrapIds.has(osp)) continue
        if (Math.hypot((ob.location.x ?? 0) - bx, (ob.location.y ?? 0) - by) <= 1.8) {
          colocatedTrapId = osp
          colocatedDiff = ((oRec.trap ?? oRec.Trap) as { difficulty?: number } | undefined)?.difficulty ?? 15
          break
        }
      }
    }
  }
  const isTrapped =
    base?.type === 'Trap' ||
    Boolean(trapComp && (typeof trapComp.difficulty !== 'number' || trapComp.difficulty > 0)) ||
    hasTrapScript ||
    colocatedTrapId !== null ||
    /\btrap\b/i.test(disp)
  if (!isTrapped) {
    return { isTrapped: false, difficulty: 0, damage: 0, isMagickal: false, trapId: sp }
  }
  const difficulty = Math.max(5, Math.trunc(trapComp?.difficulty ?? (colocatedDiff || 15)))
  const damage = Math.max(4, Math.trunc(trapComp?.damage ?? Math.round(6 + difficulty * 0.4)))
  const isMagickal = /magick|arcane|rune|glyph|ward/i.test(disp)
  return {
    isTrapped: true,
    difficulty,
    damage,
    isMagickal,
    trapId: colocatedTrapId ?? sp,
  }
}

export async function detonateArmedWorldTrapIfPresent(
  b: AuthoritativeGuiBridge,
  rec: Record<string, unknown>,
  sourceId: string,
  displayName: string,
  tile: readonly [number, number],
): Promise<boolean> {
  const meta = resolveGenuineWorldTrapMeta(b, rec, displayName)
  if (!meta.isTrapped || b.disarmedWorldTrapIds.has(meta.trapId) || b.disarmedWorldTrapIds.has(sourceId)) {
    return false
  }
  b.disarmedWorldTrapIds.add(meta.trapId)
  b.disarmedWorldTrapIds.add(sourceId)
  await b.dispatchGameplay('drain-fatigue', { amount: 2, hpDamage: meta.damage, reason: 'trap' }).catch(() => {})
  playWorldSfx(b, 'sfx:explosion', tile)
  spawnImpactBurst(b, tile[0], tile[1], 'fire')
  spawnFloatingCombatText(b, tile[0], tile[1], `-${meta.damage} TRAP!`, 'enemy-hit')
  b.pushLog(`Triggered hidden trap on ${displayName} for ${meta.damage} damage!`)
  b.scheduleSync(0)
  return true
}

export async function spotAndDisarmWorldTraps(b: AuthoritativeGuiBridge, 
  action: 'spot' | 'disarm' = 'spot',
  targetQuery?: string,
): Promise<{
  ok: boolean
  action: 'spot' | 'disarm'
  spotted: readonly string[]
  disarmedTarget?: string
  triggered?: boolean
  fateUsed?: boolean
  error?: string
}> {
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number } } }
    map?: unknown
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    movePlayerTo?: (dest: [number, number]) => Promise<unknown>
  }
  const entities = clientAny.world?.entityManager?.entities
  const pLoc = clientAny.player?.base?.location
    ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
    : ([0, 0] as const)
  const q = (targetQuery ?? '').trim().toLowerCase()
  const candidates: {
    readonly id: string
    readonly trapId: string
    readonly name: string
    readonly rec: Record<string, unknown>
    readonly dist: number
    readonly difficulty: number
    readonly damage: number
    readonly isMagickal: boolean
  }[] = []
  if (entities && typeof entities.values === 'function') {
    for (const ent of entities.values()) {
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as
        | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
        | undefined
      if (
        !base ||
        (base.type !== 'Container' && base.type !== 'Portal' && base.type !== 'Trap' && base.type !== 'Scenery')
      )
        continue
      if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      if (b.disarmedWorldTrapIds.has(sp)) continue
      const disp = b.resolveEntityDisplayName(rec)
      if (/non opening window|stained glass/i.test(disp)) continue
      const trapMeta = resolveGenuineWorldTrapMeta(b, rec, disp)
      if (!trapMeta.isTrapped) continue
      const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
      if (q ? sp.toLowerCase().includes(q) || disp.toLowerCase().includes(q) : d <= 14) {
        candidates.push({
          id: sp,
          trapId: trapMeta.trapId,
          name: disp,
          rec,
          dist: d,
          difficulty: trapMeta.difficulty,
          damage: trapMeta.damage,
          isMagickal: trapMeta.isMagickal,
        })
      }
    }
  }
  candidates.sort((a, b) => a.dist - b.dist)
  if (action === 'spot') {
    const target = candidates[0]
    if (!target) {
      b.pushLog('Scanned surroundings for traps — none detected nearby.')
      b.scheduleSync(0)
      return { ok: true, action: 'spot', spotted: [] }
    }
    const spotSkill = b.getEffectiveSkillState('spot-trap')
    const peBonus = Math.max(0, (b.getEffectiveAttribute('perception') - 8) * 3)
    const adjustedDiff = Math.max(5, target.difficulty - peBonus - spotSkill.ranks * 2)
    const spotRes = (await b.dispatchGameplay('spot-traps', {
      trapId: target.trapId,
      difficulty: adjustedDiff,
      damage: target.damage,
      trapKind: target.isMagickal ? 'magickal' : 'mechanical',
    })) as { spottedNow?: readonly string[] } | null
    const wasSpotted = Boolean(
      b.spottedWorldTrapIds.has(target.id) ||
        (spotRes?.spottedNow && spotRes.spottedNow.includes(target.trapId)),
    )
    if (!wasSpotted) {
      b.pushLog('Scanned surroundings for traps — nothing spotted.')
      b.scheduleSync(0)
      return { ok: true, action: 'spot', spotted: [] }
    }
    b.spottedWorldTrapIds.add(target.id)
    b.spottedWorldTrapIds.add(target.trapId)
    const tLoc = (target.rec.base as { location?: { x?: number; y?: number } } | undefined)?.location
    const tTile: readonly [number, number] = [Math.round(tLoc?.x ?? pLoc[0]), Math.round(tLoc?.y ?? pLoc[1])]
    playWorldSfx(b, 'sfx:trap-arm', tTile)
    spawnFloatingCombatText(b, tTile[0], tTile[1], 'TRAP SPOTTED!', 'status')
    b.pushLog(`Spotted ${target.isMagickal ? 'magickal' : 'mechanical'} trap wired to ${target.name}!`)
    b.scheduleSync(0)
    return { ok: true, action: 'spot', spotted: [target.name] }
  }
  const target = candidates[0]
  if (!target) return { ok: false, action: 'disarm', spotted: [], error: 'No trapped object nearby to disarm' }
  const base = target.rec.base as { location?: { x?: number; y?: number } }
  const actionEpoch = b.interruptPlayerActions()
  const tx = Math.round(base.location?.x ?? pLoc[0])
  const ty = Math.round(base.location?.y ?? pLoc[1])
  if (Math.hypot(tx - pLoc[0], ty - pLoc[1]) > 2.2) {
    const reached = await b.approachWorldTile(
      [
        [tx, ty + 1],
        [tx + 1, ty],
        [tx, ty - 1],
        [tx - 1, ty],
      ],
      5000,
      actionEpoch,
    )
    if (!reached || b.playerActionEpoch !== actionEpoch) {
      return { ok: false, action: 'disarm', spotted: [], error: 'Action interrupted' }
    }
  }
  if (!b.spottedWorldTrapIds.has(target.id)) {
    await b.dispatchGameplay('spot-traps', {
      trapId: target.trapId,
      difficulty: target.difficulty,
      damage: target.damage,
      trapKind: target.isMagickal ? 'magickal' : 'mechanical',
      roll: 1,
    })
    b.spottedWorldTrapIds.add(target.id)
    b.spottedWorldTrapIds.add(target.trapId)
  }
  const disarmTraining = b.getEffectiveSkillState('disarm-traps').training
  const isMagickalTrap = target.isMagickal
  const res = (await b.dispatchGameplay('disarm-trap', {
    trapId: target.trapId,
    difficulty: target.difficulty,
    damage: target.damage,
    trapKind: isMagickalTrap ? 'magickal' : 'mechanical',
  })) as { outcome?: { disarmed?: boolean; triggered?: boolean; damageDealt?: number }; fateUsed?: boolean } | null
  const disarmEval = evaluateOracleDisarmTrapOutcome({
    training: disarmTraining,
    isMagickalTrap,
    serverDisarmed: Boolean(res?.outcome?.disarmed),
    serverTriggered: Boolean(res?.outcome?.triggered),
  })
  const disarmed = disarmEval.disarmed
  const triggered = disarmEval.triggered
  const fateUsed = Boolean(res?.fateUsed)
  if (disarmEval.blockedByMagickalTrap) {
    spawnFloatingCombatText(b, tx, ty, 'MAGICKAL TRAP (MASTER REQ.)', 'status')
    b.pushLog(`${target.name} has a magickal trap — requires Master Disarm Traps or Dispel Magick!`)
    b.scheduleSync(0)
    return { ok: false, action: 'disarm', spotted: [target.name], triggered: false, fateUsed, error: 'Magickal trap requires Master training' }
  }
  if (disarmed) {
    b.disarmedWorldTrapIds.add(target.id)
    b.disarmedWorldTrapIds.add(target.trapId)
    b.retailXpEarned += 35
    void b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: 35 }).catch(() => {})
    playWorldSfx(b, 'sfx:trap-arm', [tx, ty])
    spawnFloatingCombatText(b, tx, ty, 'DISARMED! +35 XP', 'xp')
    b.pushLog(`Disarmed trap on ${target.name}${fateUsed ? ' (Fate Point: Force Disarm Trap!)' : ''}! (+35 XP)`)
    b.scheduleSync(0)
    return {
      ok: true,
      action: 'disarm',
      spotted: [target.name],
      disarmedTarget: target.name,
      triggered: false,
      fateUsed,
    }
  }
  if (triggered) {
    b.disarmedWorldTrapIds.add(target.id)
    b.disarmedWorldTrapIds.add(target.trapId)
    b.inflictCharacterCondition('crippled-arm', 12)
    playWorldSfx(b, 'sfx:explosion', [tx, ty])
    spawnImpactBurst(b, tx, ty, 'fire')
    spawnFloatingCombatText(b, tx, ty, `-${res?.outcome?.damageDealt ?? 8} TRAP!`, 'enemy-hit')
    b.pushLog(
      `Trap on ${target.name} detonated for ${res?.outcome?.damageDealt ?? 8} dmg — shrapnel inflicted Crippled Arm & venom!`,
    )
  } else if (disarmEval.preventedDetonationByExpert) {
    spawnFloatingCombatText(b, tx, ty, 'EXPERT: SAFE FAIL', 'status')
    b.pushLog(`Failed to disarm ${target.name}, but Expert training prevented detonation!`)
  } else {
    b.pushLog(`Failed to disarm trap on ${target.name}.`)
  }
  b.scheduleSync(0)
  return {
    ok: false,
    action: 'disarm',
    spotted: [target.name],
    triggered,
    fateUsed,
    error: triggered ? 'Trap triggered' : 'Disarm failed',
  }
}

export function inflictCharacterCondition(b: AuthoritativeGuiBridge, 
  kind: 'crippled-arm' | 'eye-injury' | 'head-trauma' | 'crippled-leg' | 'scar' | 'poison' = 'crippled-arm',
  poisonDelta = 0,
): {
  ok: boolean
  activeInjuries: ReadonlyArray<ActiveCharacterInjury>
  scars: readonly string[]
  poisonLevel: number
} {
  if (kind === 'poison') {
    b.poisonLevel = Math.min(100, b.poisonLevel + Math.max(15, poisonDelta || 25))
    b.pushLog(`Afflicted by venom! (Poison Level: ${b.poisonLevel})`)
  } else if (kind === 'scar') {
    const scarText = 'Jagged Battle Scar (-1 BE until Expert Heal)'
    if (!b.recordedScars.includes(scarText)) b.recordedScars.push(scarText)
    b.pushLog(`Sustained ${scarText}!`)
  } else {
    const INJURY_CATALOG: Readonly<Record<string, Omit<ActiveCharacterInjury, 'id'>>> = {
      'crippled-arm': { label: 'Crippled Sword-Arm', penaltyText: '-2 DX', statId: 'dexterity', penaltyAmount: 2 },
      'eye-injury': { label: 'Blinded Eye Trauma', penaltyText: '-2 PE', statId: 'perception', penaltyAmount: 2 },
      'head-trauma': { label: 'Cranial Concussion', penaltyText: '-2 IN', statId: 'intelligence', penaltyAmount: 2 },
      'crippled-leg': { label: 'Shattered Knee', penaltyText: '-3 Speed', statId: 'speed', penaltyAmount: 3 },
    }
    const spec = INJURY_CATALOG[kind] ?? INJURY_CATALOG['crippled-arm']!
    if (!b.activeInjuries.some(a => a.label === spec.label)) {
      b.activeInjuries.push({ id: `inj:${kind}:${Date.now()}`, ...spec })
    }
    if (poisonDelta > 0) {
      b.poisonLevel = Math.min(100, b.poisonLevel + poisonDelta)
    }
    b.pushLog(`Critical wound sustained: ${spec.label} (${spec.penaltyText})!`)
  }
  b.scheduleSync(0)
  return {
    ok: true,
    activeInjuries: [...b.activeInjuries],
    scars: [...b.recordedScars],
    poisonLevel: b.poisonLevel,
  }
}

export async function useMedicalHealSkill(b: AuthoritativeGuiBridge, options?: { readonly neutralizePoison?: boolean }): Promise<{
  ok: boolean
  healedHp: number
  curesScars: boolean
  injuriesTreated: readonly string[]
  scarsRemoved: number
  poisonCleared: boolean
  remainingInjuries: number
  remainingScars: number
  poisonLevel: number
}> {
  const effHeal = b.getEffectiveSkillState('heal')
  const inv = b.getUnifiedInventoryItems()
  const bandage = inv.find(i => /bandage|medical|herb|salve/i.test(i.label))
  const vmBeforeHeal = b.controller.viewModel
  const missingHp = Math.max(0, vmBeforeHeal.healthVial.max - vmBeforeHeal.healthVial.current)
  const oracleHeal = evaluateOracleMedicalHeal({
    healRanks: effHeal.ranks,
    training: effHeal.training,
    hasBandages: Boolean(bandage),
    missingHp,
  })
  const res = (await b.dispatchGameplay('heal-target', {})) as { healedHp?: number; curesScars?: boolean } | null
  const healedHp = Math.max(res?.healedHp ?? 0, oracleHeal.healedHp)
  const curesScars = Boolean(res?.curesScars) || oracleHeal.curesInjuriesScarlessly
  if (bandage) {
    const bIdx = b.lootedRetailItems.findIndex(r => r.id === bandage.id)
    if (bIdx >= 0) {
      const row = b.lootedRetailItems[bIdx]!
      if ((row.quantity ?? 1) > 1) b.lootedRetailItems[bIdx] = { ...row, quantity: (row.quantity ?? 1) - 1 }
      else b.lootedRetailItems.splice(bIdx, 1)
    }
  }
  const injuriesTreated: string[] = []
  if (b.activeInjuries.length > 0) {
    for (const inj of b.activeInjuries) {
      injuriesTreated.push(inj.label)
      if (!curesScars) {
        const scarNote = `Healed Scar (${inj.label})`
        if (!b.recordedScars.includes(scarNote)) b.recordedScars.push(scarNote)
      }
    }
    b.activeInjuries.splice(0, b.activeInjuries.length)
  }
  let scarsRemoved = 0
  if (curesScars && b.recordedScars.length > 0) {
    scarsRemoved = b.recordedScars.length
    b.recordedScars.splice(0, b.recordedScars.length)
  }
  let poisonCleared = false
  if (b.poisonLevel > 0 && (options?.neutralizePoison || effHeal.ranks >= 1 || curesScars)) {
    b.poisonLevel = 0
    poisonCleared = true
  } else if (b.poisonLevel > 0) {
    b.poisonLevel = Math.max(0, b.poisonLevel - 15)
  }
  const summaryParts = [`+${healedHp} HP`]
  if (injuriesTreated.length > 0) {
    summaryParts.push(
      `mended ${injuriesTreated.join(', ')}${curesScars ? ' (scarless Expert/Master surgery!)' : ' (left battle scar)'}`,
    )
  }
  if (scarsRemoved > 0) summaryParts.push(`erased ${scarsRemoved} old scar(s)`)
  if (poisonCleared) summaryParts.push('purged venom')
  b.pushLog(`Applied Medical Heal skill (${summaryParts.join(' · ')})!`)
  const [hx, hy] = getHeroTile(b)
  spawnImpactBurst(b, hx, hy, 'heal')
  spawnFloatingCombatText(b, hx, hy, `+${healedHp} HP`, 'heal')
  b.scheduleSync(0)
  return {
    ok: true,
    healedHp,
    curesScars,
    injuriesTreated,
    scarsRemoved,
    poisonCleared,
    remainingInjuries: b.activeInjuries.length,
    remainingScars: b.recordedScars.length,
    poisonLevel: b.poisonLevel,
  }
}

export async function queueFatePower(b: AuthoritativeGuiBridge, 
  action: string,
  grantDeedId?: string,
): Promise<{
  ok: boolean
  action: string
  fatePoints: number
  queuedFateAction: string | null
  immediateEffect?: string
  error?: string
}> {
  if (action === 'cancel') {
    await b.dispatchGameplay('fate-cancel')
    const pts = b.controller.viewModel.snapshot?.actor.fatePoints ?? 0
    b.pushLog(`Cancelled queued Fate Power (Fate Points: ${pts}).`)
    b.scheduleSync(0)
    return { ok: true, action: 'cancel', fatePoints: pts, queuedFateAction: null }
  }
  if (action === 'identify') {
    const res = await b.dispatchGameplay('fate-queue', {
      action: 'identify',
      ...(grantDeedId ? { grantDeedId } : {}),
    })
    if (!res)
      return {
        ok: false,
        action,
        fatePoints: b.controller.viewModel.snapshot?.actor.fatePoints ?? 0,
        queuedFateAction: null,
        error: 'No Fate Points available',
      }
    let identifiedCount = 0
    for (let idx = 0; idx < b.lootedRetailItems.length; idx++) {
      const it = b.lootedRetailItems[idx]!
      if (/^unidentified\b/i.test(it.label)) {
        const clean = it.label.replace(/^Unidentified\s+/i, 'Enchanted ')
        b.lootedRetailItems[idx] = { ...it, label: clean }
        identifiedCount++
      }
    }
    const snapInv = b.controller.viewModel.snapshot?.actor.inventory ?? []
    for (const snapIt of snapInv) {
      if (snapIt.identified === false || /^unidentified\b/i.test(snapIt.name)) {
        await b.dispatchGameplay('identify-item', { itemId: snapIt.id }).catch(() => {})
        identifiedCount++
      }
    }
    await b.dispatchGameplay('fate-consume', { action: 'identify' })
    b.pushLog(`Fate Point spent — divined ${identifiedCount || 1} enchanted item(s) in inventory!`)
    b.scheduleSync(0)
    return {
      ok: true,
      action,
      fatePoints: b.controller.viewModel.snapshot?.actor.fatePoints ?? 0,
      queuedFateAction: null,
      immediateEffect: `identified-${identifiedCount || 1}`,
    }
  }
  if (action === 'good-reaction') {
    const res = await b.dispatchGameplay('fate-queue', {
      action: 'good-reaction',
      ...(grantDeedId ? { grantDeedId } : {}),
    })
    if (!res)
      return {
        ok: false,
        action,
        fatePoints: b.controller.viewModel.snapshot?.actor.fatePoints ?? 0,
        queuedFateAction: null,
        error: 'No Fate Points available',
      }
    if (b.activeRetailDialogue) {
      b.activeRetailDialogue.reaction = Math.min(100, Math.max(85, b.activeRetailDialogue.reaction + 35))
    }
    b.pushLog('Fate Point queued — Force Good Reaction (+35 NPC Reaction)!')
    b.scheduleSync(0)
    return {
      ok: true,
      action,
      fatePoints: b.controller.viewModel.snapshot?.actor.fatePoints ?? 0,
      queuedFateAction: b.controller.viewModel.snapshot?.actor.queuedFateAction ?? action,
    }
  }
  const res = (await b.dispatchGameplay('fate-queue', {
    action,
    ...(grantDeedId ? { grantDeedId } : {}),
  })) as { healedImmediate?: boolean; fatePoints?: number } | null
  const snap = b.controller.viewModel.snapshot
  const pts = res?.fatePoints ?? snap?.actor.fatePoints ?? 0
  if (!res) {
    return {
      ok: false,
      action,
      fatePoints: pts,
      queuedFateAction: snap?.actor.queuedFateAction ?? null,
      error: 'No Fate Points available',
    }
  }
  if (res.healedImmediate) {
    b.pushLog('Fate Point spent — Miraculous Heal restores full Health and Fatigue!')
    b.scheduleSync(0)
    return { ok: true, action, fatePoints: pts, queuedFateAction: null, immediateEffect: 'healed-full' }
  }
  b.pushLog(`Fate Point queued: ${action} (Remaining Fate Points: ${pts}).`)
  b.scheduleSync(0)
  return { ok: true, action, fatePoints: pts, queuedFateAction: snap?.actor.queuedFateAction ?? action }
}

export async function restParty(b: AuthoritativeGuiBridge, 
  kind:
    | '1-hour'
    | '2-hours'
    | '4-hours'
    | '8-hours'
    | 'until-morning'
    | 'until-evening'
    | 'until-healed' = 'until-healed',
): Promise<{
  ok: boolean
  kind: string
  hoursAdvanced: number
  calendar: { day: number; hour: number; minute: number }
  hp: readonly [number, number]
  fatigue: readonly [number, number]
  blockedBy?: string
  error?: string
}> {
  const nearbyHostile = b.findNearbyLivingHostile(18)
  const vm = b.controller.viewModel
  const snap = vm.snapshot
  const curCal = snap?.worldClock ?? { day: 1, hour: 10, minute: 0 }
  const { evaluateOracleRestExecution, isOracleForbiddenSleepMap, isOraclePassTimeUrbanZone } = await import(
    './oracle-travel-sleep-rules'
  )
  const curLocId = snap?.overland?.currentLocationId ?? null
  const curMapId = String((b.client as unknown as { map?: { id?: string } }).map?.id ?? '')
  const inCombat = Boolean(snap?.combat?.active) || b.inCombatMusicActive
  const inDialogue = Boolean(b.activeRetailDialogue) || b.latestConversation?.status === 'ready'
  const constitution = b.getEffectiveAttribute('constitution')
  const healRanks = b.getEffectiveSkillState('heal').ranks
  const isPoisoned = b.poisonLevel > 0
  const forbiddenSleepDungeon = isOracleForbiddenSleepMap(curMapId)
  const passTimeOnly = isOraclePassTimeUrbanZone({ locationId: curLocId, mapId: curMapId, hasInnBed: false })
  const evalRes = evaluateOracleRestExecution({
    kind,
    currentHour: curCal.hour,
    currentHp: vm.healthVial.current,
    maxHp: vm.healthVial.max,
    currentFatigue: vm.fatigueVial.current,
    maxFatigue: vm.fatigueVial.max,
    constitution,
    healSkillRanks: healRanks,
    hasInnBed: false,
    passTimeOnly,
    forbiddenSleepDungeon,
    isPoisoned,
    inCombat,
    inDialogue,
    nearbyHostileName: nearbyHostile ? `${nearbyHostile.name}, ${nearbyHostile.distance} tiles away` : null,
  })
  if (!evalRes.allowed) {
    const msg = evalRes.reason ?? 'Cannot rest right now!'
    b.pushLog(msg)
    b.scheduleSync(0)
    return {
      ok: false,
      kind,
      hoursAdvanced: 0,
      calendar: { day: curCal.day, hour: curCal.hour, minute: curCal.minute },
      hp: [vm.healthVial.current, vm.healthVial.max],
      fatigue: [vm.fatigueVial.current, vm.fatigueVial.max],
      ...(nearbyHostile ? { blockedBy: nearbyHostile.name } : {}),
      error: msg,
    }
  }
  const r = (await b.dispatchGameplay('rest', {
    kind,
    hostileWithinRange: false,
    hpHealed: evalRes.hpHealed,
    fatigueHealed: evalRes.fatigueHealed,
    hoursOverride: evalRes.hoursToAdvance,
  })) as {
    executed?: boolean
    proposalId?: string
    hoursAdvanced?: number
  } | null
  if (r && r.executed === false) {
    const waitMsg = 'Rest proposed to Co-op party — waiting for all players to confirm ready...'
    b.pushLog(waitMsg)
    b.scheduleSync(0)
    return {
      ok: true,
      kind,
      hoursAdvanced: 0,
      calendar: { day: curCal.day, hour: curCal.hour, minute: curCal.minute },
      hp: [vm.healthVial.current, vm.healthVial.max],
      fatigue: [vm.fatigueVial.current, vm.fatigueVial.max],
    }
  }
  const totalHours = r?.hoursAdvanced ?? evalRes.hoursToAdvance
  const nextVm = b.controller.viewModel
  const cal = nextVm.snapshot?.worldClock ?? curCal
  const hh = String(cal.hour).padStart(2, '0')
  const mm = String(cal.minute).padStart(2, '0')
  b.pushLog(
    evalRes.passTimeMode
      ? `Passed time (${kind}, +${totalHours}h) — Day ${cal.day}, ${hh}:${mm}. Fatigue recovered.`
      : `Rested (${kind}, +${totalHours}h) — Day ${cal.day}, ${hh}:${mm}. (+${evalRes.hpHealed} HP, +${evalRes.fatigueHealed} FT)`,
  )
  b.syncAreaSoundScheme()
  b.scheduleSync(0)
  return {
    ok: true,
    kind,
    hoursAdvanced: totalHours,
    calendar: { day: cal.day, hour: cal.hour, minute: cal.minute },
    hp: [nextVm.healthVial.current, nextVm.healthVial.max],
    fatigue: [nextVm.fatigueVial.current, nextVm.fatigueVial.max],
  }
}

export async function useConsumableItem(b: AuthoritativeGuiBridge, itemName: string): Promise<{
  readonly ok: boolean
  readonly itemName: string
  readonly hpRestored: number
  readonly fatigueRestored: number
  readonly curedPoison: boolean
  readonly wokeUp: boolean
  readonly buff: { readonly id: string; readonly label: string; readonly speedBonus: number; readonly fatigueReductionPct: number; readonly durationMinutes: number } | null
  readonly hp: readonly [number, number]
  readonly fatigue: readonly [number, number]
  readonly activeBuffs: readonly string[]
}> {
  const cleanName = itemName.trim() || 'Healing Salve'
  const scrollSpellQuery = extractSpellQueryFromScrollLabel(cleanName)
  if (scrollSpellQuery) {
    const scrollDef = b.resolveSpellCatalogEntry(scrollSpellQuery)
    if (scrollDef) {
      await b.dispatchGameplay('cast-spell', { spellId: scrollDef.spellId, viaScroll: true })
      const idx = b.lootedRetailItems.findIndex(i => i.label.toLowerCase() === cleanName.toLowerCase())
      if (idx >= 0) {
        const cur = b.lootedRetailItems[idx]!
        if ((cur.quantity ?? 1) > 1) b.lootedRetailItems[idx] = { ...cur, quantity: (cur.quantity ?? 1) - 1 }
        else b.lootedRetailItems.splice(idx, 1)
      }
      playWorldSfx(b, 'sfx:scroll-read', getHeroTile(b))
      b.pushLog(`Cast ${scrollDef.name} from ${cleanName} (0 Fatigue — scroll consumed)!`)
      b.scheduleSync(0)
      const vmNow = b.controller.viewModel
      return {
        ok: true,
        itemName: cleanName,
        hpRestored: 0,
        fatigueRestored: 0,
        curedPoison: false,
        wokeUp: false,
        buff: null,
        hp: [vmNow.healthVial.current, vmNow.healthVial.max],
        fatigue: [vmNow.fatigueVial.current, vmNow.fatigueVial.max],
        activeBuffs: b.activeTonicBuffs.map(tb => tb.label),
      }
    }
  }
  const res = (await b.dispatchGameplay('use-consumable', { itemName: cleanName })) as {
    itemName?: string
    hpRestored?: number
    fatigueRestored?: number
    curedPoison?: boolean
    wokeUp?: boolean
    buff?: { readonly id: string; readonly label: string; readonly speedBonus: number; readonly fatigueReductionPct: number; readonly durationMinutes: number } | null
    hitPoints?: number
    maxHitPoints?: number
    fatiguePoints?: number
    maxFatigue?: number
  } | null
  if (res?.curedPoison) b.poisonLevel = 0
  if (res?.buff) {
    b.activeTonicBuffs = [...b.activeTonicBuffs.filter(b => b.id !== res.buff!.id), res.buff]
  }
  const parts: string[] = []
  if ((res?.hpRestored ?? 0) > 0) parts.push(`+${res!.hpRestored} HP`)
  if ((res?.fatigueRestored ?? 0) > 0) parts.push(`+${res!.fatigueRestored} FT`)
  if (res?.curedPoison) parts.push('Poison cured')
  if (res?.wokeUp) parts.push('Regained consciousness')
  if (res?.buff) parts.push(res.buff.label)
  b.pushLog(`Used ${cleanName}${parts.length > 0 ? `: ${parts.join(', ')}` : ''}.`)
  if (parts.length > 0) {
    const [hx, hy] = getHeroTile(b)
    playWorldSfx(b, 'sfx:potion', [hx, hy])
    spawnImpactBurst(b, hx, hy, 'heal')
    spawnFloatingCombatText(b, hx, hy, parts[0]!, 'heal')
  }
  b.scheduleSync(0)
  const vm = b.controller.viewModel
  return {
    ok: true,
    itemName: res?.itemName ?? cleanName,
    hpRestored: res?.hpRestored ?? 0,
    fatigueRestored: res?.fatigueRestored ?? 0,
    curedPoison: Boolean(res?.curedPoison),
    wokeUp: Boolean(res?.wokeUp),
    buff: res?.buff ?? null,
    hp: [res?.hitPoints ?? vm.healthVial.current, res?.maxHitPoints ?? vm.healthVial.max],
    fatigue: [res?.fatiguePoints ?? vm.fatigueVial.current, res?.maxFatigue ?? vm.fatigueVial.max],
    activeBuffs: b.activeTonicBuffs.map(b => b.label),
  }
}

export async function drainRunningFatigue(b: AuthoritativeGuiBridge, options?: {
  readonly amount?: number
  readonly tiles?: number
  readonly reason?: string
  readonly recover?: boolean
}): Promise<{
  readonly ok: boolean
  readonly gait: 'walk' | 'run'
  readonly fatigue: readonly [number, number]
  readonly unconscious: boolean
  readonly cancelledSpells: number
}> {
  const recover = options?.recover === true
  const amt =
    typeof options?.amount === 'number' && Number.isFinite(options.amount)
      ? Math.max(0, Math.trunc(options.amount))
      : typeof options?.tiles === 'number' && Number.isFinite(options.tiles)
        ? b.movementGait === 'run'
          ? Math.max(1, Math.floor(options.tiles / 5))
          : 0
        : 4
  const res = (await b.dispatchGameplay('drain-fatigue', {
    amount: amt,
    reason: options?.reason ?? (b.movementGait === 'run' ? 'run' : 'exhaustion'),
    recover,
  })) as {
    fatiguePoints?: number
    maxFatigue?: number
    unconscious?: boolean
    newlyUnconscious?: boolean
    wokeUp?: boolean
    cancelledSpells?: number
  } | null
  const vm = b.controller.viewModel
  const ftNow = res?.fatiguePoints ?? vm.fatigueVial.current
  const ftMax = res?.maxFatigue ?? vm.fatigueVial.max
  const unc = Boolean(res?.unconscious)
  if (res?.newlyUnconscious) {
    b.pushLog(
      `Exhaustion! Fatigue reached 0 — collapsed UNCONSCIOUS!${(res.cancelledSpells ?? 0) > 0 ? ` (${res.cancelledSpells} maintained spell(s) dropped)` : ''}`,
    )
  } else if (res?.wokeUp) {
    b.pushLog(`Recovered stamina (${ftNow}/${ftMax} FT) and regained consciousness.`)
  } else if (!recover && amt > 0) {
    b.pushLog(`Running drained ${amt} Fatigue (${ftNow}/${ftMax} FT remaining).`)
  }
  b.scheduleSync(0)
  return {
    ok: true,
    gait: b.movementGait,
    fatigue: [ftNow, ftMax],
    unconscious: unc,
    cancelledSpells: res?.cancelledSpells ?? 0,
  }
}

export async function attackWorldEntity(b: AuthoritativeGuiBridge, 
  query: string,
  options?: {
    readonly calledShot?: CalledShotZoneKind
    readonly forceCritical?:
      | 'hit'
      | 'miss'
      | 'knockdown'
      | 'stun'
      | 'weapon-break'
      | 'self-hit'
      | 'fumble-knockdown'
      | 'cripple'
    readonly fromAutoAttack?: boolean
  },
): Promise<{
  ok: boolean
  targetId?: string
  name?: string
  weapon?: string
  weaponCondition?: readonly [number, number]
  ranged?: boolean
  shotsFired?: number
  ammoRemaining?: number
  calledShot?: CalledShotZoneKind
  criticalTier?: 'critical-hit' | 'critical-miss' | 'normal'
  criticalEffect?: string
  selfDamage?: number
  selfFatigueDamage?: number
  targetKnockedDown?: boolean
  targetStunned?: boolean
  backstab?: boolean
  fateUsed?: boolean
  combatMode?: CombatModeKind
  apRemaining?: number
  damage?: number
  followerDamage?: number
  remainingHp?: number
  maxHp?: number
  killed?: boolean
  xpAwarded?: number
  distanceTiles?: number
  maxRangeTiles?: number
  code?: string
  error?: string
}> {
  if ((b.controller.viewModel.healthVial?.current ?? 1) <= 0) {
    const msg = 'Cannot attack while dead — load a saved game or revive.'
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, code: 'HERO_DEAD', error: msg }
  }
  if (b.controller.viewModel.snapshot?.actor.unconscious) {
    const msg = 'Cannot attack while UNCONSCIOUS — recover Fatigue first!'
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, code: 'UNCONSCIOUS', error: msg }
  }
  const q = query.trim()
  if (!q) return { ok: false, error: 'Expected attack target query or sourcePath' }
  const qLower = q.toLowerCase()
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number } } }
    map?: unknown
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    movePlayerTo?: (dest: [number, number]) => Promise<unknown>
  }
  const entities = clientAny.world?.entityManager?.entities
  b.syncStoryDrivenWorldEntities()
  let found: Record<string, unknown> | null = null
  let bestDist = Infinity
  const pStart = clientAny.player?.base?.location
    ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
    : ([0, 0] as const)

  if (entities && typeof entities.values === 'function') {
    for (const ent of entities.values()) {
      if (!ent || ent === clientAny.player) continue
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as
        | {
            type?: string
            location?: { x?: number; y?: number }
            health?: { damage?: number }
            flags?: { has?: (f: string) => boolean }
          }
        | undefined
      if (!base || base.type !== 'Npc') continue
      if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
      const critter = rec.critter as { deathTime?: number } | undefined
      const anim =
        (rec.visual as { getCurrent?: () => { animation?: string } } | undefined)?.getCurrent?.()?.animation ?? null
      const dead = anim === 'FallDown' || (base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0
      if (dead) continue
      if ([...b.recruitedFollowerEntities.values()].includes(rec)) continue
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      const disp = b.resolveEntityDisplayName(rec)
      if (sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) {
        const d = Math.hypot((base.location?.x ?? 0) - pStart[0], (base.location?.y ?? 0) - pStart[1])
        if (d < bestDist) {
          bestDist = d
          found = rec
        }
      }
    }
  }
  if (!found) return { ok: false, error: `No living NPC or monster matched "${q}"` }

  const sourceId = String(found.sourcePath ?? found.id ?? q)
  const displayName = b.resolveEntityDisplayName(found)
  const base = found.base as {
    location?: { x?: number; y?: number }
    health?: { damage?: number }
    flags?: { add?: (f: string) => void }
  }
  const tx = Math.round(base.location?.x ?? 0)
  const ty = Math.round(base.location?.y ?? 0)
  const equippedWeapon =
    b.localEquippedSlots.get('weapon') ??
    (b.latestInventory?.items ?? []).find(i => i.equippedSlot === 'weapon')
  const weaponName = equippedWeapon?.label ?? 'Fists'
  const heroAptitudeForWep = b.controller.viewModel.snapshot?.actor.aptitude ?? 0
  const weaponProfile = resolveOamodWeaponCombatProfile(b, equippedWeapon, heroAptitudeForWep)
  const rangedKind: 'firearm' | 'bow' | 'thrown' | null = weaponProfile.rangedKind

  if (options?.calledShot) {
    b.controller.setCalledShot(options.calledShot)
    b.syncCursorSprite()
  }
  const calledZone: CalledShotZoneKind = options?.calledShot ?? b.controller.viewModel.calledShot
  const curMode = b.controller.viewModel.combatMode
  const attackEpoch = options?.fromAutoAttack ? b.playerActionEpoch : b.interruptPlayerActions({ keepAutoAttack: true })
  if (!options?.fromAutoAttack && curMode === 'realtime') {
    startRealtimeAutoAttack(b, sourceId)
  }
  if (curMode !== 'realtime' && !b.controller.viewModel.snapshot?.combat.active) {
    const fVis = (found.visual as { classes?: { current?: Record<string, unknown> } } | undefined)?.classes?.current
    const targetSpeed = resolveNpcEntityLocomotionMetrics(found, fVis, fVis?.sprite, true, {
      fallbackName: displayName,
    }).effectiveSpeed
    await b.dispatchGameplay('start-encounter', {
      mode: curMode,
      enemyIds: [sourceId],
      enemySpeeds: { [sourceId]: targetSpeed },
    })
    if (b.playerActionEpoch !== attackEpoch) {
      return { ok: false, code: 'ACTION_INTERRUPTED', targetId: sourceId, name: displayName, error: 'Attack interrupted' }
    }
    if (!b.inCombatMusicActive) {
      b.inCombatMusicActive = true
      b.syncAreaSoundScheme({ inCombat: true })
    }
  }
  const requiredAp = weaponProfile.apCost
  if (b.controller.viewModel.snapshot?.combat.active) {
    const curAp = b.controller.viewModel.remainingAp
    if (curAp < requiredAp) {
      const msg = `Insufficient Action Points (${curAp}/${requiredAp} AP for ${weaponName}) — end your turn to restore AP!`
      b.pushLog(msg)
      b.scheduleSync(0)
      return {
        ok: false,
        code: 'INSUFFICIENT_AP',
        targetId: sourceId,
        name: displayName,
        combatMode: curMode,
        apRemaining: curAp,
        error: msg,
      }
    }
  }

  const distToTarget = Math.hypot(tx - pStart[0], ty - pStart[1])
  if (rangedKind) {
    if (distToTarget > weaponProfile.maxRangeTiles) {
      const targetDist = Math.max(4, weaponProfile.maxRangeTiles - 3)
      const ratio = (distToTarget - targetDist) / distToTarget
      const stepX = Math.round(pStart[0] + (tx - pStart[0]) * ratio)
      const stepY = Math.round(pStart[1] + (ty - pStart[1]) * ratio)
      const reached = await b.approachWorldTile([[stepX, stepY]], 6000, attackEpoch)
      if (!reached || b.playerActionEpoch !== attackEpoch) {
        return { ok: false, code: 'ACTION_INTERRUPTED', targetId: sourceId, name: displayName, error: 'Attack interrupted' }
      }
    }
  } else if (distToTarget > weaponProfile.maxRangeTiles) {
    const offsets: readonly (readonly [number, number])[] = [
      [0, -1],
      [-1, 0],
      [0, 1],
      [1, 0],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]
    const reached = await b.approachWorldTile(
      offsets.map(([dx, dy]) => [tx + dx, ty + dy] as const),
      7500,
      attackEpoch,
    )
    if (!reached || b.playerActionEpoch !== attackEpoch) {
      return { ok: false, code: 'ACTION_INTERRUPTED', targetId: sourceId, name: displayName, error: 'Attack interrupted' }
    }
    await new Promise(resolve => setTimeout(resolve, 120))
    if (b.playerActionEpoch !== attackEpoch) {
      return { ok: false, code: 'ACTION_INTERRUPTED', targetId: sourceId, name: displayName, error: 'Attack interrupted' }
    }
  }
  b.syncFollowerPositions()

  const pAfterMove = getHeroTile(b)
  const postMoveDist = Math.hypot(tx - pAfterMove[0], ty - pAfterMove[1])
  const reachCheck = isAttackWithinWeaponReach(postMoveDist, weaponProfile.maxRangeTiles, rangedKind !== null)
  if (!reachCheck.reachable) {
    const msg = `${displayName} is out of ${rangedKind ? 'weapon range' : 'melee reach'} (${postMoveDist.toFixed(1)} tiles > ${reachCheck.maxAllowedTiles} tiles)!`
    b.pushLog(msg)
    b.scheduleSync(0)
    return {
      ok: false,
      code: 'OUT_OF_REACH',
      targetId: sourceId,
      name: displayName,
      distanceTiles: Number(postMoveDist.toFixed(2)),
      maxRangeTiles: weaponProfile.maxRangeTiles,
      combatMode: curMode,
      apRemaining: b.controller.viewModel.remainingAp,
      error: msg,
    }
  }
  if (b.controller.viewModel.snapshot?.combat.active) {
    await b.dispatchGameplay('beta-state').catch(() => {})
    const apAfterMove = b.controller.viewModel.remainingAp
    if (apAfterMove < requiredAp) {
      const msg = `Moved into position (${postMoveDist.toFixed(1)} tiles), but insufficient Action Points (${apAfterMove}/${requiredAp} AP) remain to attack!`
      b.pushLog(msg)
      b.scheduleSync(0)
      return {
        ok: false,
        code: 'INSUFFICIENT_AP_AFTER_MOVE',
        targetId: sourceId,
        name: displayName,
        distanceTiles: Number(postMoveDist.toFixed(2)),
        combatMode: curMode,
        apRemaining: apAfterMove,
        error: msg,
      }
    }
  }

  const critter = (found.critter ?? {}) as {
    flags?: { has?: (f: string) => boolean } | string[]
    deathTime?: number
    stats?: { level?: number }
  }
  const isAnimal = Array.isArray(critter.flags)
    ? critter.flags.includes('Animal')
    : Boolean(critter.flags?.has?.('Animal'))
  const targetCombatRec = resolveOamodEntityCombatRecord(b, found, displayName)
  let stats = b.retailCombatStats.get(sourceId)
  if (!stats) {
    stats = { hp: targetCombatRec.initialHp, maxHp: targetCombatRec.maxHp }
    b.retailCombatStats.set(sourceId, stats)
  }
  const wasAlreadyHostile = isWorldNpcCurrentlyHostile(b, found, sourceId)
  provokeNpcAndWitnesses(b, sourceId, found)

  const preWeaponDur = equippedWeapon ? b.getItemDurability(equippedWeapon) : null
  const weaponBrokenBefore = Boolean(preWeaponDur && preWeaponDur.condition <= 0)
  if (weaponBrokenBefore && rangedKind !== null) {
    const msg = `${weaponName} is broken (0/${preWeaponDur?.maxCondition ?? 100} durability) — repair it before firing!`
    playWorldSfx(b, 'sfx:out-of-ammo', pStart)
    b.pushLog(msg)
    b.scheduleSync(0)
    return {
      ok: false,
      code: 'WEAPON_BROKEN',
      targetId: sourceId,
      name: displayName,
      weapon: weaponName,
      ranged: true,
      error: msg,
    }
  }
  const effectiveWeaponProfile =
    weaponBrokenBefore && rangedKind === null ? resolveOamodWeaponCombatProfile(b, undefined, heroAptitudeForWep) : weaponProfile
  const actorSnap = b.controller.viewModel.snapshot?.actor
  const effSt = b.getEffectiveAttribute('strength')
  const effDx = b.getEffectiveAttribute('dexterity')
  const effIn = b.getEffectiveAttribute('intelligence')
  const effPe = b.getEffectiveAttribute('perception')
  const skills = actorSnap?.skills ?? {}
  const relevantSkill =
    effectiveWeaponProfile.rangedKind === 'firearm'
      ? (skills.firearms?.ranks ?? 0)
      : effectiveWeaponProfile.rangedKind === 'bow'
        ? (skills.bow?.ranks ?? 0)
        : effectiveWeaponProfile.rangedKind === 'thrown'
          ? (skills.throwing?.ranks ?? 0)
          : (skills.melee?.ranks ?? 0)
  const wepChannel = effectiveWeaponProfile.fromOamodPrototype
    ? effectiveWeaponProfile.primaryChannel
    : inferWeaponDamageChannel(weaponBrokenBefore ? 'Fists' : weaponName)
  const targetChannelRes = resolveTargetChannelResistance(
    wepChannel,
    targetCombatRec.resistance,
    targetCombatRec.resistance.normal,
  )
  const oracleAtk = computeOracleAttackResolution({
    baseMinDamage:
      !weaponBrokenBefore && weaponProfile.channelLower[0] > 0
        ? weaponProfile.channelLower[0]
        : effectiveWeaponProfile.minDamage,
    baseMaxDamage:
      !weaponBrokenBefore && weaponProfile.channelUpper[0] > 0
        ? weaponProfile.channelUpper[0]
        : effectiveWeaponProfile.maxDamage,
    baseFatigueDamage: effectiveWeaponProfile.fatigueDamage,
    isRanged: effectiveWeaponProfile.rangedKind !== null,
    isTechWeapon:
      effectiveWeaponProfile.complexity < 0 ||
      effectiveWeaponProfile.weaponClass === 'pistol' ||
      effectiveWeaponProfile.weaponClass === 'rifle' ||
      effectiveWeaponProfile.weaponClass === 'tech-gun',
    isUnarmed: effectiveWeaponProfile.weaponClass === 'unarmed',
    isMagickalWeapon:
      !weaponBrokenBefore &&
      (weaponProfile.complexity > 0 || /arcane|magick|falchion|mystic|elven/i.test(weaponName)),
    attackerSkillRanks: relevantSkill + (rangedKind !== null ? Math.floor((effPe - 8) / 2) : 0),
    attackerStrength: effSt,
    attackerDexterity: effDx,
    attackerIntelligence: effIn,
    attackerAptitude: actorSnap?.aptitude ?? 0,
    targetArmorClass: targetCombatRec.armorClass,
    targetNormalResistance: targetChannelRes,
    targetDodgeRanks: targetCombatRec.dodgeRanks,
    targetDexterity: targetCombatRec.dexterity,
    calledShotZone: calledZone,
  })
  const prowlingBeforeAttack = Boolean(b.controller.viewModel.prowling || actorSnap?.prowling)
  const masterStealthKeepProwl =
    b.getEffectiveSkillState('prowling').training === 'master' ||
    b.getEffectiveSkillState('backstab').training === 'master'
  let heroDamage = oracleAtk.hit ? oracleAtk.finalDamage : 0
  // Add multi-channel elemental damage (`poison`, `electrical`, `fire`) from `.oamod` Weapon prototype!
  if (
    oracleAtk.hit &&
    !weaponBrokenBefore &&
    weaponProfile.fromOamodPrototype &&
    (weaponProfile.channelUpper[1] > 0 || weaponProfile.channelUpper[2] > 0 || weaponProfile.channelUpper[3] > 0)
  ) {
    const elemRoll = rollOamodMultiChannelDamage(
      [0, weaponProfile.channelLower[1], weaponProfile.channelLower[2], weaponProfile.channelLower[3], 0],
      [0, weaponProfile.channelUpper[1], weaponProfile.channelUpper[2], weaponProfile.channelUpper[3], 0],
      targetCombatRec.resistance,
    )
    heroDamage += elemRoll.finalDamage
  }
  if (oracleAtk.hit && heroDamage <= 0) heroDamage = rollWeaponProfileDamage(effectiveWeaponProfile)
  let shotsFired = 1
  let ammoRemaining: number | undefined
  let criticalTier: 'critical-hit' | 'critical-miss' | 'normal' = oracleAtk.criticalTier
  let criticalEffect = oracleAtk.techBackfire ? 'tech-backfire' : 'normal'
  let selfDamage = 0
  let selfFatigueDamage = 0
  let weaponDamagePenalty = 0
  let targetKnockedDown = false
  let targetStunned = false
  let backstabTriggered = false
  let fateUsed = false

  if (rangedKind || weaponProfile.ammoKind === 'charge' || weaponProfile.ammoKind === 'fuel') {
    const neededAmmoKind =
      weaponProfile.ammoKind === 'charge'
        ? 'charge'
        : weaponProfile.ammoKind === 'fuel'
          ? 'fuel'
          : rangedKind === 'firearm'
            ? 'bullet'
            : rangedKind === 'bow'
              ? 'arrow'
              : null
    if (neededAmmoKind) {
      const ammoLabel =
        neededAmmoKind === 'bullet'
          ? 'Bullet'
          : neededAmmoKind === 'arrow'
            ? 'Arrow'
            : neededAmmoKind === 'charge'
              ? 'Charge'
              : 'Fuel'
      const avail = b
        .getUnifiedInventoryItems()
        .filter(r => matchesAmmoInventoryLabel(neededAmmoKind, r.label))
        .reduce((s, r) => s + (r.quantity ?? 1), 0)
      if (avail <= 0) {
        const msg = `Out of ${ammoLabel}${neededAmmoKind === 'fuel' ? '' : 's'} for ${weaponName}!`
        playWorldSfx(b, 'sfx:out-of-ammo', pStart)
        b.pushLog(msg)
        b.scheduleSync(0)
        return {
          ok: false,
          code: 'OUT_OF_AMMO',
          targetId: sourceId,
          name: displayName,
          weapon: weaponName,
          ranged: true,
          ammoRemaining: 0,
          error: msg,
        }
      }
      const pNow = clientAny.player?.base?.location
        ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
        : pStart
      const liveDist = Math.max(1, Math.round(Math.hypot(tx - pNow[0], ty - pNow[1])))
      const rangedRes = (await b.dispatchGameplay('ranged-attack', {
        weaponKind: rangedKind ?? 'firearm',
        weaponId: equippedWeapon?.id ?? `ranged-${rangedKind ?? neededAmmoKind}`,
        distanceTiles: Math.min(14, liveDist),
        ammoAvailable: avail,
        apCost: requiredAp,
        weaponBroken: weaponBrokenBefore,
        allowOverreach: false,
      })) as { shotsFired?: number; damage?: number; fateUsed?: boolean } | null
      const spent = b.consumeInventoryAmmo(neededAmmoKind)
      ammoRemaining = spent.remaining
      shotsFired = rangedRes?.shotsFired ?? 1
      fateUsed = Boolean(rangedRes?.fateUsed)
      if (oracleAtk.techBackfire && !fateUsed) {
        criticalTier = 'critical-miss'
        criticalEffect = 'weapon-break'
        selfDamage = Math.max(3, Math.round((weaponProfile.maxDamage || 10) * 0.45))
        selfFatigueDamage = 3
        weaponDamagePenalty = 15
        heroDamage = 0
        await b.dispatchGameplay('drain-fatigue', { amount: selfFatigueDamage, hpDamage: selfDamage, reason: 'backfire' }).catch(() => {})
      } else if (!oracleAtk.hit && !fateUsed) {
        heroDamage = 0
      } else {
        const msPenalty = evaluateWeaponMinStrength(
          effSt,
          weaponName,
          weaponProfile.fromOamodPrototype ? weaponProfile.minStrength : undefined,
        ).toHitPenaltyPct
        const msScale = Math.max(0.5, 1 - msPenalty / 100)
        const zoneMult = calledZone === 'head' ? 1.5 : calledZone === 'arms' || calledZone === 'legs' ? 1.25 : 1
        const baseRangedDmg = weaponProfile.fromOamodPrototype
          ? rollOamodMultiChannelDamage(weaponProfile.channelLower, weaponProfile.channelUpper, targetCombatRec.resistance)
              .finalDamage
          : (rangedRes?.damage ?? 11)
        const fateMult = fateUsed ? 2 : 1
        heroDamage = Math.max(1, Math.round(baseRangedDmg * shotsFired * zoneMult * msScale * fateMult))
        if (calledZone === 'head') criticalEffect = 'head-shot-stun'
        else if (calledZone === 'arms') criticalEffect = 'arm-shot-disarm'
        else if (calledZone === 'legs') criticalEffect = 'leg-shot-cripple'
      }
    } else {
      heroDamage = oracleAtk.hit ? heroDamage : 0
    }
    if (prowlingBeforeAttack && !masterStealthKeepProwl) {
      await b.dispatchGameplay('toggle-prowl', { enabled: false })
      b.syncPlayerStealthVisual(false)
    }
  } else {
    // Oracle Backstab evaluated BEFORE server snapshot sync clears Prowling!
    const bsSkill = (
      actorSnap?.skills as Record<string, { ranks?: number; training?: 'none' | 'apprentice' | 'expert' | 'master' }> | undefined
    )?.backstab
    const bsRes = computeOracleBackstab({
      prowling: prowlingBeforeAttack,
      isMeleeWeapon: true,
      isDaggerOrSword: /dagger|knife|sword|blade|rapier/i.test(weaponName),
      backstabRanks: bsSkill?.ranks ?? 0,
      backstabTraining: bsSkill?.training ?? 'none',
    })
    if (bsRes.triggered && heroDamage > 0) {
      backstabTriggered = true
      heroDamage = Math.max(1, Math.round(heroDamage * bsRes.damageMultiplier))
      if (bsRes.guaranteedCrit) criticalTier = 'critical-hit'
      spawnFloatingCombatText(b, tx, ty, `BACKSTAB ×${bsRes.damageMultiplier}!`, 'crit', { offsetY: -22 })
      b.pushLog(`Backstab! Sneak attack with ${weaponName} multiplies damage ×${bsRes.damageMultiplier}!`)
    }
    const serverRoll =
      options?.forceCritical !== undefined
        ? undefined
        : criticalTier === 'critical-miss'
          ? 2
          : criticalTier === 'critical-hit'
            ? 97
            : calledZone !== 'none' && oracleAtk.hit
              ? 88
              : 50
    const csRes = (await b.dispatchGameplay('called-shot', {
      targetId: sourceId,
      zone: calledZone,
      baseDamage: heroDamage,
      apCost: requiredAp,
      hit: oracleAtk.hit,
      clientResolved: true,
      weaponClass: effectiveWeaponProfile.weaponClass,
      killed: oracleAtk.hit && stats.hp - heroDamage <= 0,
      ...(serverRoll !== undefined ? { roll: serverRoll } : {}),
      ...(options?.forceCritical ? { forceCritical: options.forceCritical } : {}),
      allowOverreach: false,
    })) as {
      damage?: number
      criticalTier?: 'critical-hit' | 'critical-miss' | 'normal'
      effect?: string
      selfDamage?: number
      selfFatigueDamage?: number
      weaponDamagePenalty?: number
      targetKnockedDown?: boolean
      targetStunned?: boolean
      backstab?: boolean
      fateUsed?: boolean
    } | null
    if (csRes && typeof csRes.damage === 'number') {
      heroDamage = csRes.damage
      criticalTier = csRes.criticalTier ?? criticalTier
      criticalEffect = csRes.effect ?? criticalEffect
      selfDamage = csRes.selfDamage ?? 0
      selfFatigueDamage = csRes.selfFatigueDamage ?? 0
      weaponDamagePenalty = csRes.weaponDamagePenalty ?? 0
      targetKnockedDown = Boolean(csRes.targetKnockedDown)
      targetStunned = Boolean(csRes.targetStunned)
      backstabTriggered = backstabTriggered || Boolean(csRes.backstab)
      fateUsed = Boolean(csRes.fateUsed)
    }
    if (!masterStealthKeepProwl) {
      b.syncPlayerStealthVisual(false)
    }
  }

  // Critical Miss (Fumble / Tech Firearm Backfire) — 0 target dmg, 0 XP, auto-resolve TB turn loss
  if (criticalTier === 'critical-miss') {
    const wearExtra =
      equippedWeapon && weaponDamagePenalty > 0
        ? b.degradeItemDurability(equippedWeapon, weaponDamagePenalty)
        : null
    const fumbleMsg =
      oracleAtk.techBackfire
        ? `TECH BACKFIRE! Magickal aptitude caused ${weaponName} to misfire (${selfDamage} self-dmg, -${weaponDamagePenalty} durability)!`
        : criticalEffect === 'weapon-break'
          ? `CRITICAL MISS! ${weaponName} struck hard stone and suffered -${weaponDamagePenalty} durability!${wearExtra ? ` (${wearExtra.condition}/${wearExtra.maxCondition})` : ''}`
          : criticalEffect === 'fumble-knockdown'
            ? `CRITICAL MISS! Slipped and fell prone (${selfDamage} self-dmg, -${selfFatigueDamage} FT, turn lost)!`
            : `CRITICAL MISS! Self-hit with ${weaponName} for ${selfDamage} HP and ${selfFatigueDamage} FT (0 XP)!`
    b.lastCriticalCallout = fumbleMsg
    b.pushLog(fumbleMsg)
    spawnFloatingCombatText(b, tx, ty, oracleAtk.techBackfire ? 'BACKFIRE!' : 'FUMBLE!', 'miss')
    if (selfDamage > 0) {
      const [hx, hy] = getHeroTile(b)
      spawnFloatingCombatText(b, hx, hy, `-${selfDamage}`, 'enemy-hit', { delayMs: 80 })
    }
    if (b.controller.viewModel.snapshot?.combat.active) {
      await endTurnBasedRound(b).catch(() => {})
    }
    b.scheduleSync(0)
    const vmMiss = b.controller.viewModel
    return {
      ok: true,
      targetId: sourceId,
      name: displayName,
      weapon: weaponName,
      ...(wearExtra ? { weaponCondition: [wearExtra.condition, wearExtra.maxCondition] as const } : {}),
      ranged: rangedKind !== null,
      shotsFired,
      ...(typeof ammoRemaining === 'number' ? { ammoRemaining } : {}),
      calledShot: calledZone,
      criticalTier,
      criticalEffect,
      selfDamage,
      selfFatigueDamage,
      targetKnockedDown: false,
      targetStunned: false,
      backstab: false,
      fateUsed: false,
      combatMode: vmMiss.combatMode,
      apRemaining: vmMiss.remainingAp,
      damage: 0,
      followerDamage: 0,
      remainingHp: stats.hp,
      maxHp: stats.maxHp,
      killed: false,
      xpAwarded: 0,
    }
  }
  const isGolemOrElementalTarget = /golem|fire elemental|ore golem|stone|seething mass|automaton/i.test(displayName)
  const isBluntMelee = /hammer|mace|maul|club|staff|gloves|gauntlet/i.test(weaponName)
  const recoilWear =
    rangedKind === null &&
    heroDamage > 0 &&
    equippedWeapon &&
    !weaponBrokenBefore &&
    isGolemOrElementalTarget &&
    !isBluntMelee &&
    !b.isItemUnbreakable(equippedWeapon)
      ? 8
      : 2
  const weaponWear = equippedWeapon && heroDamage > 0 ? b.degradeItemDurability(equippedWeapon, recoilWear) : null
  if (recoilWear > 2 && weaponWear && equippedWeapon) {
    b.pushLog(
      `${weaponName} chips against ${displayName}'s hard body (-${recoilWear} durability → ${weaponWear.condition}/${weaponWear.maxCondition})!`,
    )
  }
  // Recruited followers and summoned allies fight autonomously on their own AI ticks/turns in live-combat-loop.ts
  const followerDamage = 0

  if (criticalTier === 'critical-hit' && heroDamage > 0) {
    const critFx = rollOracleCritHitEffect()
    if (critFx.extraDamageMultiplier > 1) {
      heroDamage = Math.round(heroDamage * critFx.extraDamageMultiplier)
    }
    if (critFx.kind === 'knockdown') targetKnockedDown = true
    else if (critFx.kind === 'stun') targetStunned = true
    spawnFloatingCombatText(b, tx, ty, critFx.label, 'status', { offsetY: -36, delayMs: 120 })
  }

  const totalDmg = heroDamage + followerDamage
  const isKerghanBoss = sourceId.includes('36A0BF2E') || /\bkerghan\b/i.test(displayName)
  const wieldingKryggirdsFalchion =
    equippedWeapon?.prototypeId === 6097 || /falchion|kryggird/i.test(weaponName)
  const hasVendigrothDeviceReady = b
    .getUnifiedInventoryItems()
    .some(it => it.prototypeId === 8278 || /vendigroth device/i.test(it.label))
  const shellFloorHp = Math.max(1, Math.ceil(stats.maxHp * 0.25))
  if (
    isKerghanBoss &&
    stats.hp - totalDmg <= 0 &&
    !wieldingKryggirdsFalchion &&
    !hasVendigrothDeviceReady &&
    b.dialogueGlobalFlags.get(2675) !== 1
  ) {
    stats.hp = shellFloorHp
    spawnFloatingCombatText(b, tx, ty, 'CRYSTAL SHELL (IMMUNE!)', 'status', { offsetY: -28 })
    b.pushLog(
      "Kerghan retreats into an impenetrable necromantic crystal shell! Only Kryggird's Falchion or the Vendigroth Device can shatter his essence!",
    )
  } else {
    stats.hp = Math.max(0, stats.hp - totalDmg)
  }

  // Milestone AG: World-space combat VFX (travelling projectile, muzzle flash, impact burst, hit-flash, floating numbers)
  const heroTileNow = getHeroTile(b)
  if (weaponProfile.weaponClass === 'explosive') {
    playWorldSfx(b, 'sfx:explosion', [tx, ty])
  } else if (weaponProfile.weaponClass === 'rifle' || weaponProfile.weaponClass === 'tech-gun') {
    playWorldSfx(b, 'sfx:rifle', heroTileNow)
  } else if (weaponProfile.weaponClass === 'pistol') {
    playWorldSfx(b, 'sfx:pistol', heroTileNow)
  } else if (weaponProfile.weaponClass === 'bow') {
    playWorldSfx(b, 'sfx:bow', heroTileNow)
  } else if (heroDamage <= 0) {
    playWorldSfx(
      b,
      weaponProfile.weaponClass === 'heavy-melee'
        ? 'sfx:swing-heavy'
        : weaponProfile.weaponClass === 'dagger' || weaponProfile.weaponClass === 'unarmed'
          ? 'sfx:swing-light'
          : 'sfx:swing-medium',
      heroTileNow,
    )
  } else {
    const targetMat = /automaton|arachnid|iron|steel|metal|mechanized/i.test(displayName)
      ? 'metal'
      : /stone|rock|earth|ore|golem/i.test(displayName)
        ? 'stone'
        : /wood|tree|barrel|door|chest/i.test(displayName)
          ? 'wood'
          : 'flesh'
    const meleeCue =
      resolveArchiveMeleeSfxCue({
        unarmed: weaponProfile.weaponClass === 'unarmed',
        targetMaterial: targetMat,
        critical: criticalTier === 'critical-hit' || fateUsed,
      }) ?? (criticalTier === 'critical-hit' || fateUsed ? 'sfx:crit-hit' : 'sfx:melee-hit')
    playWorldSfx(b, meleeCue, [tx, ty])
    if (criticalTier === 'critical-hit') {
      const hitCry = resolveOracleCreatureHitSfx(displayName)
      if (hitCry) playWorldSfx(b, hitCry, [tx, ty])
    }
  }
  if (weaponProfile.projectileStyle) {
    spawnProjectileTracer(b, heroTileNow, [tx, ty], weaponProfile.projectileStyle)
    spawnImpactBurst(b, tx, ty, weaponProfile.impactBurstKind)
  } else {
    spawnImpactBurst(b, tx, ty, weaponProfile.impactBurstKind)
  }
  if (heroDamage <= 0) {
    spawnFloatingCombatText(b, tx, ty, 'MISS', 'miss')
  } else {
    flashActorSprite(found, criticalTier === 'critical-hit' ? 0xffbb33 : 0xff6655, 160)
    spawnFloatingCombatText(
      b,
      tx,
      ty,
      criticalTier === 'critical-hit' || fateUsed ? `CRIT -${heroDamage}!` : `-${heroDamage}`,
      criticalTier === 'critical-hit' || fateUsed ? 'crit' : 'damage',
    )
  }
  // Blunt / explosive fatigue stun chance
  if (!targetStunned && !targetKnockedDown && weaponProfile.fatigueDamage >= 6 && heroDamage > 0 && Math.random() < 0.3) {
    targetStunned = true
  }
  if (heroDamage > 0 && (calledZone === 'legs' || criticalEffect === 'crippled-leg' || criticalEffect === 'leg-shot-cripple')) {
    b.retailEnemyStatuses.set(sourceId, {
      ...(b.retailEnemyStatuses.get(sourceId) ?? {}),
      crippledLegsUntil: performance.now() + 18000,
    })
    spawnFloatingCombatText(b, tx, ty, 'CRIPPLED LEG', 'status', { offsetY: -20, delayMs: 90 })
  } else if (
    heroDamage > 0 &&
    (calledZone === 'arms' || criticalEffect === 'crippled-arm' || criticalEffect === 'disarm' || criticalEffect === 'arm-shot-disarm')
  ) {
    b.retailEnemyStatuses.set(sourceId, {
      ...(b.retailEnemyStatuses.get(sourceId) ?? {}),
      crippledArmsUntil: performance.now() + 18000,
    })
    spawnFloatingCombatText(b, tx, ty, 'CRIPPLED ARM', 'status', { offsetY: -20, delayMs: 90 })
  } else if (heroDamage > 0 && calledZone === 'head') {
    targetStunned = true
  }
  if (targetStunned) {
    b.retailEnemyStatuses.set(sourceId, {
      ...(b.retailEnemyStatuses.get(sourceId) ?? {}),
      stunnedUntil: performance.now() + 3600,
    })
    spawnFloatingCombatText(b, tx, ty, 'STUNNED', 'status', { offsetY: -20, delayMs: 90 })
  } else if (targetKnockedDown) {
    b.retailEnemyStatuses.set(sourceId, {
      ...(b.retailEnemyStatuses.get(sourceId) ?? {}),
      knockedDownUntil: performance.now() + 4000,
    })
    spawnFloatingCombatText(b, tx, ty, 'KNOCKDOWN', 'status', { offsetY: -20, delayMs: 90 })
  }
  // Explosive / Flame AoE splash damage to nearby hostiles
  if (weaponProfile.aoeRadiusTiles > 0 && heroDamage > 0) {
    const splashDmg = Math.max(4, Math.round(heroDamage * 0.65))
    const allEnts = clientAny.world?.entityManager?.entities
    if (allEnts && typeof allEnts.values === 'function') {
      for (const other of allEnts.values()) {
        const rec = other as Record<string, unknown>
        if (rec === found) continue
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const oBase = rec.base as { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } } | undefined
        if (!oBase || oBase.type !== 'Npc' || !oBase.location) continue
        if (oBase.flags?.has?.('Off') || oBase.flags?.has?.('Destroyed')) continue
        const ox = Math.round(oBase.location.x ?? 0)
        const oy = Math.round(oBase.location.y ?? 0)
        if (Math.hypot(ox - tx, oy - ty) > weaponProfile.aoeRadiusTiles) continue
        const oid = String(rec.sourcePath ?? rec.id ?? '')
        if (!oid) continue
        const oName = b.resolveEntityDisplayName(rec)
        const allowFF = b.controller.viewModel.snapshot?.hostRules?.friendlyFireDamage === true
        if (!allowFF && b.recruitedNpcNames.has(oName)) continue
        let oStat = b.retailCombatStats.get(oid)
        if (!oStat) {
          oStat = { hp: 18, maxHp: 18 }
          b.retailCombatStats.set(oid, oStat)
        }
        if (oStat.hp <= 0) continue
        oStat.hp = Math.max(0, oStat.hp - splashDmg)
        flashActorSprite(rec, 0xff7722, 180)
        spawnImpactBurst(b, ox, oy, 'fire')
        spawnFloatingCombatText(b, ox, oy, `-${splashDmg} AoE`, 'crit', { delayMs: 80 })
        b.pushLog(`${weaponName} blast catches ${oName} for ${splashDmg} splash damage!`)
      }
    }
  }
  if (followerDamage > 0) {
    spawnFloatingCombatText(b, tx, ty, `-${followerDamage}`, 'follower', { offsetX: 28, offsetY: -8, delayMs: 120 })
  }

  const attackDescParts: string[] = []
  if (heroDamage <= 0) {
    attackDescParts.push(`${rangedKind ? `Fired ${weaponName}` : `Swung ${weaponName}`} — missed ${displayName}`)
  } else if (rangedKind) {
    attackDescParts.push(`Fired ${weaponName}${shotsFired > 1 ? ` (${shotsFired}x Expert Volley)` : ''}`)
  } else if (backstabTriggered) {
    attackDescParts.push(`Backstabbed with ${weaponName}`)
  } else {
    attackDescParts.push(`Hit with ${weaponName}`)
  }
  if (calledZone !== 'none') attackDescParts.push(`[${calledZone.toUpperCase()} Called Shot]`)
  if (criticalTier === 'critical-hit' && heroDamage > 0) {
    attackDescParts.push(`[CRITICAL HIT: ${criticalEffect.toUpperCase()}!]`)
    b.lastCriticalCallout = `CRITICAL HIT (${criticalEffect.toUpperCase()}) on ${displayName} for ${heroDamage} dmg!`
  }
  if (fateUsed) attackDescParts.push('[FATE CRITICAL!]')
  b.pushLog(
    heroDamage <= 0
      ? `${attackDescParts.join(' ')}.${typeof ammoRemaining === 'number' ? ` (${ammoRemaining} ammo left)` : ''}`
      : `${attackDescParts.join(' ')} → ${displayName} takes ${heroDamage} dmg!${typeof ammoRemaining === 'number' ? ` (${ammoRemaining} ammo left)` : ''}`,
  )

  let killed = false
  const targetLvl = targetCombatRec.level
  const perHitXp = heroDamage > 0 ? computeOraclePerHitXp(heroDamage, targetLvl) : 0
  let xpAwarded = perHitXp
  if (stats.hp > 0 && perHitXp > 0) {
    b.retailXpEarned += perHitXp
    void b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: perHitXp }).catch(() => {})
  }
  if (stats.hp <= 0) {
    killed = true
    playWorldSfx(b, resolveOracleCreatureDeathSfx(displayName), [tx, ty])
    const killBonusXp = targetCombatRec.killXp
    xpAwarded = killBonusXp + perHitXp
    spawnFloatingCombatText(b, tx, ty, `+${xpAwarded} XP`, 'xp', { offsetY: -26, delayMs: 220 })
    b.retailKills++
    b.retailXpEarned += xpAwarded
    const xpRes = await b
      .dispatchGameplay('grant-party-xp', {
        xp: xpAwarded,
        source: `Defeated ${displayName}`,
      })
      .catch(() => null)
    const heroLevelsGained = typeof xpRes?.heroLevelsGained === 'number' ? xpRes.heroLevelsGained : 0
    const heroNewLevel =
      typeof xpRes?.heroLevel === 'number' ? xpRes.heroLevel : (b.controller.viewModel.snapshot?.actor.level ?? 1)
    if (heroLevelsGained > 0) {
      const [hx, hy] = getHeroTile(b)
      playWorldSfx(b, 'sfx:levelup', [hx, hy])
      spawnFloatingCombatText(b, hx, hy, `LEVEL UP! (Lv ${heroNewLevel})`, 'xp', { offsetY: -44, delayMs: 280 })
      b.pushLog(`Level Up! Reached Level ${heroNewLevel}!`)
    }
    critter.deathTime = 1
    if (base.health) base.health.damage = 32000
    base.flags?.add?.('Flat')
    base.flags?.add?.('NoBlock')
    const iso = (
      found.visual as
        | { classes?: { current?: { sprite?: { iso?: { alpha?: number; angle?: number } } } } }
        | undefined
    )?.classes?.current?.sprite?.iso
    if (iso) {
      iso.alpha = 0.72
      iso.angle = -78
    }
    const curMapId = (clientAny.map as { id?: string } | undefined)?.id ?? ''
    const entProto = (base as { prototype?: number }).prototype ?? 0
    const isVoidBeast =
      curMapId === 'Void' && ((entProto >= 28456 && entProto <= 28459) || /lizard|beast|stalker/i.test(displayName))
    if (!b.retailLootInventories.has(sourceId)) {
      const builtLoot = b.buildRetailEntityLoot(found, sourceId)
      if (isVoidBeast && !builtLoot.some(i => i.prototypeId === 5620 || i.prototypeId === 15198)) {
        b.retailLootInventories.set(sourceId, [
          ...builtLoot,
          {
            id: `${sourceId}#carcass-5620`,
            label: 'Animal Carcass',
            quantity: 1,
            type: 'Generic',
            prototypeId: 5620,
          },
        ])
      } else if (builtLoot.length === 0) {
        b.retailLootInventories.set(
          sourceId,
          isAnimal
            ? [
                {
                  id: `${sourceId}#pelt`,
                  label: `${displayName} Pelt`,
                  quantity: 1,
                  type: 'Generic',
                  prototypeId: 15100,
                },
              ]
            : [{ id: `${sourceId}#coins`, label: 'Gold Coins', quantity: 12, type: 'Gold', prototypeId: 9076 }],
        )
      }
    }
    b.pushLog(`Defeated ${displayName}! (+${xpAwarded} XP)`)
    if (/lukan/i.test(displayName)) {
      await b.awardFatePoint('deed:slay-lukan-bridge-thieves')
    }
    if (sourceId.includes('9B69841C') || /warven/i.test(displayName)) {
      b.dialogueGlobalFlags.set(2091, 1)
      b.dialogueGlobalFlags.set(2068, 1)
      b.dialogueGlobalFlags.set(2060, 1)
      b.retailQuestStates.set(1057, 4)
      b.syncStoryDrivenWorldEntities()
      b.pushLog("With the Warven slain, Arronax's magickal prison shell shatters!")
      await b.awardFatePoint('deed:free-arronax')
    }
    if (sourceId.includes('36A0BF2E') || /kerghan/i.test(displayName)) {
      b.advanceRetailQuest(1030, 4)
      b.retailStoryState = 24
      b.dialogueGlobalFlags.set(2676, 1)
      b.triggerRetailEndgameEpilogue(wieldingKryggirdsFalchion ? 'kryggirds-falchion' : 'combat')
    }
    void b.dispatchGameplay('npc-attack', {
      targetNpcId: sourceId,
      damage: heroDamage + followerDamage,
      killed: true,
    })
    if (b.controller.viewModel.snapshot?.combat.active && !b.findNearbyLivingHostile(8)) {
      await b.dispatchGameplay('end-encounter')
    }
  }

  // Unprovoked civilian assault/murder: shift alignment, alert nearby Town Guards, and check good-aligned follower backlash
  if (!wasAlreadyHostile && !isAnimal && (heroDamage > 0 || killed)) {
    const alignDelta = killed ? -10 : -2
    b.pcAlignment = Math.max(-100, Math.min(100, b.pcAlignment + alignDelta))
    const townName = b.retailGameAreas[String(b.currentOverlandAreaId)]?.name ?? ''
    if (townName && entities && typeof entities.values === 'function') {
      let guardWitness: string | null = null
      for (const other of entities.values()) {
        const oRec = other as Record<string, unknown>
        if (oRec === found) continue
        if (clientAny.map && oRec.map && oRec.map !== clientAny.map) continue
        const ob = oRec.base as { type?: string; location?: { x?: number; y?: number }; health?: { damage?: number } } | undefined
        if (!ob || ob.type !== 'Npc' || !ob.location || (ob.health?.damage ?? 0) >= 1000) continue
        const gd = Math.hypot((ob.location.x ?? 0) - tx, (ob.location.y ?? 0) - ty)
        if (gd > 18) continue
        const gName = b.resolveEntityDisplayName(oRec)
        const gNpc = oRec.npc as { socialClass?: string | number } | undefined
        if (String(gNpc?.socialClass ?? '') === '5' || /\bguard|constable|officer|watchman\b/i.test(gName)) {
          const gid = String(oRec.sourcePath ?? oRec.id ?? '')
          if (gid) provokeNpcAndWitnesses(b, gid, oRec)
          if (!guardWitness) guardWitness = gName
        }
      }
      if (guardWitness) {
        b.pushLog(`${guardWitness} witnessed your ${killed ? 'murder' : 'assault'} of ${displayName} (${alignDelta} Alignment)!`)
        void b
          .dispatchGameplay('commit-crime', {
            town: townName,
            crimeKind: killed ? 'murder' : 'assault',
            witnessed: true,
            witnessName: guardWitness,
          })
          .catch(() => {})
      }
    }
    if (killed && b.pcAlignment <= -25 && b.recruitedNpcNames.size > 0) {
      for (const fName of [...b.recruitedNpcNames]) {
        if (/magnus|raven|sebastian|dante|jormund/i.test(fName)) {
          b.recruitedNpcNames.delete(fName)
          b.recruitedFollowerOrders.delete(fName)
          b.recruitedFollowerEntities.delete(fName)
          void b.dispatchGameplay('dismiss-follower', { followerId: `npc:${fName.toLowerCase()}` }).catch(() => {})
          b.pushLog(`${fName} refuses to travel with a cold-blooded murderer and leaves your party!`)
        }
      }
    }
  }

  const vmAfter = b.controller.viewModel
  if (killed) {
    stopRealtimeAutoAttack(b)
    void triggerEntityScript(b, found, sourceId, displayName, 'Dying')
    if (vmAfter.snapshot?.combat.active && !b.findNearbyLivingHostile(10)) {
      await b.dispatchGameplay('end-encounter').catch(() => {})
      b.inCombatMusicActive = false
      b.syncAreaSoundScheme({ inCombat: false })
      b.pushLog('Combat ended — all nearby enemies defeated.')
    }
  } else if (!options?.fromAutoAttack && vmAfter.combatMode === 'realtime') {
    if (!b.inCombatMusicActive) {
      b.inCombatMusicActive = true
      b.syncAreaSoundScheme({ inCombat: true })
    }
    startRealtimeAutoAttack(b, sourceId)
  }
  b.controller.setSelectedTarget({
    id: sourceId,
    name: displayName,
    kind: killed ? 'corpse' : 'npc',
    hp: stats.hp,
    maxHp: stats.maxHp,
    hostile: !killed,
    corpseId: killed ? sourceId : null,
  })
  b.scheduleSync(0)
  return {
    ok: true,
    targetId: sourceId,
    name: displayName,
    weapon: weaponName,
    ...(weaponWear ? { weaponCondition: [weaponWear.condition, weaponWear.maxCondition] as const } : {}),
    ranged: rangedKind !== null,
    shotsFired,
    ...(typeof ammoRemaining === 'number' ? { ammoRemaining } : {}),
    calledShot: calledZone,
    criticalTier,
    criticalEffect,
    selfDamage,
    selfFatigueDamage,
    targetKnockedDown,
    targetStunned,
    backstab: backstabTriggered,
    fateUsed,
    combatMode: vmAfter.combatMode,
    apRemaining: vmAfter.remainingAp,
    damage: heroDamage,
    followerDamage,
    remainingHp: stats.hp,
    maxHp: stats.maxHp,
    killed,
    xpAwarded,
  }
}
