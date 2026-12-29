// SPDX-License-Identifier: GPL-3.0-or-later
import { AUTHORITY_PROTOCOL_VERSION } from '../../../shared/AuthorityProtocol'
import {
  advanceActorExperience,
  getArcanumLevelXpThreshold,
  MAX_ARCANUM_CHARACTER_LEVEL,
} from '../../../shared/character/ExperienceLevelTable'
import type { ActorSessionRecord } from '../ActorSessionStateStore'
import type { BetaCommandContext, BetaCommandOutcome } from '../GameplayRuntime'
import type { BetaExtendedRuntimeMaps } from './extended-checkpoint'

export interface ExtendedRpgHandlerHost {
  readonly maps: BetaExtendedRuntimeMaps
  readonly actorAlignments: Map<string, number>
  readonly npcReactions: Map<string, number>
  readonly partyFollowers: Map<
    string,
    Array<{ id: string; name: string; alignment: number; order: 'follow' | 'wait' | 'backoff' | 'attack'; exemptFromCap: boolean }>
  >
  readonly state: { coopLootTurnIndex: number }
  readonly nextRollCounter: () => number
  readonly markTouched: () => void
  readonly snapshotFor: (actorId: string, mapId: string) => unknown
}

function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.trunc(value)))
}

/**
 * Handles extended RPG domain commands extracted from GameplayRuntime.
 * Returns null if `command` is not owned by this handler group.
 */
export function executeExtendedRpgCommand(
  command: string,
  raw: Record<string, unknown>,
  ctx: BetaCommandContext,
  actor: ActorSessionRecord,
  host: ExtendedRpgHandlerHost,
): BetaCommandOutcome | null {
  switch (command) {
    case 'commit-crime': {
      const town = typeof raw.town === 'string' && raw.town.trim() ? raw.town.trim() : 'Shrouded Hills'
      const crimeKind: 'theft' | 'assault' | 'trespass' | 'murder' =
        raw.crimeKind === 'assault' || raw.crimeKind === 'trespass' || raw.crimeKind === 'murder'
          ? raw.crimeKind
          : 'theft'
      const witnessed = raw.witnessed !== false
      const witnessName = typeof raw.witnessName === 'string' && raw.witnessName.trim() ? raw.witnessName.trim() : 'Town Guard'
      const key = `${ctx.actorId}:${town.toLowerCase()}`
      const record = host.maps.townBounties.get(key) ?? {
        town,
        bountyGold: 0,
        crimes: [],
        guardsHostile: false,
        witnessCount: 0,
      }
      if (!witnessed) {
        return {
          ok: true,
          mutated: false,
          result: {
            kind: 'commit-crime',
            town,
            crimeKind,
            witnessed: false,
            witnessName,
            bountyGold: record.bountyGold,
            guardsHostile: record.guardsHostile,
            guardsAlerted: false,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      const bountyByCrime: Record<typeof crimeKind, number> = {
        trespass: 100,
        theft: 150,
        assault: 300,
        murder: 1000,
      }
      const alignPenaltyByCrime: Record<typeof crimeKind, number> = {
        trespass: -2,
        theft: -5,
        assault: -10,
        murder: -25,
      }
      record.bountyGold += bountyByCrime[crimeKind]
      record.crimes.push(crimeKind)
      record.guardsHostile = true
      record.witnessCount += 1
      host.maps.townBounties.set(key, record)
      const prevAlign = host.actorAlignments.get(ctx.actorId) ?? 0
      const alignment = clampInt(prevAlign + alignPenaltyByCrime[crimeKind], -100, 100)
      host.actorAlignments.set(ctx.actorId, alignment)
      const reactKey = `${ctx.actorId}:${witnessName.toLowerCase()}`
      const reaction = clampInt((host.npcReactions.get(reactKey) ?? 50) - 25, 0, 100)
      host.npcReactions.set(reactKey, reaction)
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'commit-crime',
          town,
          crimeKind,
          witnessed: true,
          witnessName,
          bountyGold: record.bountyGold,
          guardsHostile: record.guardsHostile,
          guardsAlerted: true,
          witnessCount: record.witnessCount,
          alignment,
          reaction,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:guard-alert', sourceTile: ctx.location }],
      }
    }

    case 'resolve-bounty': {
      const town = typeof raw.town === 'string' && raw.town.trim() ? raw.town.trim() : 'Shrouded Hills'
      const method: 'pay-fine' | 'bribe' | 'persuade' =
        raw.method === 'bribe' || raw.method === 'persuade' ? raw.method : 'pay-fine'
      const key = `${ctx.actorId}:${town.toLowerCase()}`
      const record = host.maps.townBounties.get(key) ?? {
        town,
        bountyGold: 0,
        crimes: [],
        guardsHostile: false,
        witnessCount: 0,
      }
      if (record.bountyGold <= 0 && !record.guardsHostile) {
        return {
          ok: true,
          mutated: false,
          result: {
            kind: 'resolve-bounty',
            town,
            method,
            cleared: true,
            paidGold: 0,
            bountyGold: 0,
            guardsHostile: false,
            gold: actor.gold,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      if (method === 'pay-fine') {
        if (actor.gold < record.bountyGold) {
          return { ok: false, code: 'INSUFFICIENT_GOLD', message: `Need ${record.bountyGold} gold to pay fine in ${town}.` }
        }
        const paidGold = record.bountyGold
        actor.gold -= paidGold
        record.bountyGold = 0
        record.guardsHostile = false
        host.maps.townBounties.set(key, record)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'resolve-bounty',
            town,
            method,
            cleared: true,
            paidGold,
            bountyGold: 0,
            guardsHostile: false,
            gold: actor.gold,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location }],
        }
      }
      if (method === 'bribe') {
        const bribeGold = Math.max(50, Math.round(record.bountyGold * 0.5))
        if (actor.gold < bribeGold) {
          return { ok: false, code: 'INSUFFICIENT_GOLD', message: `Need ${bribeGold} gold to bribe guards in ${town}.` }
        }
        actor.gold -= bribeGold
        record.bountyGold = 0
        record.guardsHostile = false
        host.maps.townBounties.set(key, record)
        const alignment = clampInt((host.actorAlignments.get(ctx.actorId) ?? 0) - 3, -100, 100)
        host.actorAlignments.set(ctx.actorId, alignment)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'resolve-bounty',
            town,
            method,
            cleared: true,
            paidGold: bribeGold,
            bountyGold: 0,
            guardsHostile: false,
            alignment,
            gold: actor.gold,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location }],
        }
      }
      const persuasionRanks =
        typeof raw.persuasionOverride === 'number' && Number.isFinite(raw.persuasionOverride)
          ? Math.max(0, Math.round(raw.persuasionOverride))
          : (actor.skills.persuasion?.ranks ?? 0)
      const charisma = actor.attributes.charisma ?? 8
      const score = persuasionRanks * 2 + Math.floor((charisma - 8) / 2)
      const dc = Math.max(1, Math.ceil(record.bountyGold / 150))
      const cleared = score >= dc
      if (cleared) {
        record.bountyGold = 0
        record.guardsHostile = false
        host.maps.townBounties.set(key, record)
        host.markTouched()
      }
      return {
        ok: true,
        mutated: cleared,
        result: {
          kind: 'resolve-bounty',
          town,
          method,
          cleared,
          paidGold: 0,
          score,
          dc,
          bountyGold: record.bountyGold,
          guardsHostile: record.guardsHostile,
          gold: actor.gold,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'use-arcane-item': {
      const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Scroll of Harm'
      const itemKind: 'scroll' | 'staff' =
        raw.kind === 'scroll' || raw.kind === 'staff'
          ? raw.kind
          : itemName.toLowerCase().includes('scroll')
            ? 'scroll'
            : 'staff'
      const spellName =
        typeof raw.spellName === 'string' && raw.spellName.trim()
          ? raw.spellName.trim()
          : itemName.replace(/^scroll of\s+/i, '').replace(/^staff of\s+/i, '').replace(/^arcane staff$/i, 'Harm')
      const aptitude =
        typeof raw.aptitudeOverride === 'number' && Number.isFinite(raw.aptitudeOverride)
          ? clampInt(raw.aptitudeOverride, -100, 100)
          : actor.aptitude
      const recharge = typeof raw.recharge === 'number' && Number.isFinite(raw.recharge) ? Math.max(0, Math.round(raw.recharge)) : 0
      const maxCharges = typeof raw.maxCharges === 'number' && Number.isFinite(raw.maxCharges) ? Math.max(10, Math.round(raw.maxCharges)) : 80
      const chargeCost = typeof raw.chargeCost === 'number' && Number.isFinite(raw.chargeCost) ? Math.max(1, Math.round(raw.chargeCost)) : 15
      const key = `${ctx.actorId}:${itemName.toLowerCase()}`

      if (itemKind === 'staff' && recharge > 0) {
        const cur = host.maps.arcaneStaffCharges.get(key) ?? { itemName, charges: maxCharges, maxCharges }
        cur.charges = Math.min(cur.maxCharges, cur.charges + recharge)
        host.maps.arcaneStaffCharges.set(key, cur)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'use-arcane-item',
            itemKind,
            itemName,
            spellName,
            recharged: recharge,
            chargesRemaining: cur.charges,
            maxCharges: cur.maxCharges,
            fatigueCost: 0,
            heroFatigue: actor.fatiguePoints,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }

      if (aptitude <= -50) {
        return {
          ok: false,
          code: 'MAGICK_INTERFERENCE',
          message: `${itemName} fizzled due to high Technological Aptitude (${aptitude}).`,
        }
      }

      if (itemKind === 'scroll') {
        const effectAmount = Math.max(12, Math.round(24 * (1 + Math.max(0, aptitude) / 100)))
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'use-arcane-item',
            itemKind: 'scroll',
            itemName,
            spellName,
            consumedScroll: true,
            fatigueCost: 0,
            heroFatigue: actor.fatiguePoints,
            effectAmount,
            aptitude,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:spell-scroll', sourceTile: ctx.location }],
        }
      }

      const staff = host.maps.arcaneStaffCharges.get(key) ?? { itemName, charges: maxCharges, maxCharges }
      if (staff.charges < chargeCost) {
        return {
          ok: false,
          code: 'OUT_OF_MANA',
          message: `${itemName} has only ${staff.charges}/${staff.maxCharges} mana (needs ${chargeCost}).`,
        }
      }
      staff.charges -= chargeCost
      host.maps.arcaneStaffCharges.set(key, staff)
      const effectAmount = Math.max(15, Math.round(28 * (1 + Math.max(0, aptitude) / 100)))
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'use-arcane-item',
          itemKind: 'staff',
          itemName,
          spellName,
          chargeCost,
          chargesRemaining: staff.charges,
          maxCharges: staff.maxCharges,
          fatigueCost: 0,
          heroFatigue: actor.fatiguePoints,
          effectAmount,
          aptitude,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:spell-staff', sourceTile: ctx.location }],
      }
    }

    case 'tick-maintained-spells': {
      const action: 'cast' | 'tick' | 'list' =
        raw.action === 'cast' || raw.action === 'list' ? raw.action : 'tick'
      const intelligence =
        typeof raw.intelligenceOverride === 'number' && Number.isFinite(raw.intelligenceOverride)
          ? clampInt(raw.intelligenceOverride, 1, 20)
          : (actor.attributes.intelligence ?? 8)
      const maxSlots = Math.max(1, Math.min(5, Math.floor(intelligence / 4)))
      const slots = host.maps.activeMaintainedSlots.get(ctx.actorId) ?? []
      host.maps.activeMaintainedSlots.set(ctx.actorId, slots)

      if (action === 'cast') {
        const spellName =
          typeof raw.spellName === 'string' && raw.spellName.trim() ? raw.spellName.trim() : 'Shield of Protection'
        const upkeepPerTick =
          typeof raw.upkeepPerTick === 'number' && Number.isFinite(raw.upkeepPerTick)
            ? Math.max(1, Math.round(raw.upkeepPerTick))
            : 4
        const existing = slots.find(s => s.spellName.toLowerCase() === spellName.toLowerCase())
        if (existing) {
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'tick-maintained-spells',
              action: 'cast',
              spellName,
              alreadyActive: true,
              stacked: false,
              activeSlots: slots.map(s => ({ ...s })),
              maxSlots,
              totalUpkeepPerTick: slots.reduce((sum, s) => sum + s.upkeepPerTick, 0),
              fatigue: actor.fatiguePoints,
              snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }
        if (slots.length >= maxSlots) {
          return {
            ok: false,
            code: 'MAINTAINED_SLOT_CAP',
            message: `Cannot maintain ${spellName}: at IN/4 slot cap (${slots.length}/${maxSlots} for IN ${intelligence}).`,
          }
        }
        slots.push({ spellName, upkeepPerTick })
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'tick-maintained-spells',
            action: 'cast',
            spellName,
            alreadyActive: false,
            stacked: false,
            activeSlots: slots.map(s => ({ ...s })),
            maxSlots,
            totalUpkeepPerTick: slots.reduce((sum, s) => sum + s.upkeepPerTick, 0),
            fatigue: actor.fatiguePoints,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }

      if (action === 'list') {
        return {
          ok: true,
          mutated: false,
          result: {
            kind: 'tick-maintained-spells',
            action: 'list',
            activeSlots: slots.map(s => ({ ...s })),
            maxSlots,
            totalUpkeepPerTick: slots.reduce((sum, s) => sum + s.upkeepPerTick, 0),
            fatigue: actor.fatiguePoints,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }

      const ticks = typeof raw.ticks === 'number' && Number.isFinite(raw.ticks) ? Math.max(1, Math.round(raw.ticks)) : 1
      const totalUpkeepPerTick = slots.reduce((sum, s) => sum + s.upkeepPerTick, 0)
      const drained = totalUpkeepPerTick * ticks
      actor.fatiguePoints = Math.max(0, actor.fatiguePoints - drained)
      let autoCancelled: string[] = []
      if (actor.fatiguePoints <= 0 && slots.length > 0) {
        autoCancelled = slots.map(s => s.spellName)
        slots.length = 0
      }
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'tick-maintained-spells',
          action: 'tick',
          ticks,
          drainedFatigue: drained,
          fatigue: actor.fatiguePoints,
          maxFatigue: actor.maxFatigue,
          autoCancelled,
          activeSlots: slots.map(s => ({ ...s })),
          maxSlots,
          totalUpkeepPerTick: slots.reduce((sum, s) => sum + s.upkeepPerTick, 0),
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'degrade-equipment': {
      const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Rusty Dagger'
      const targetMaterial: 'flesh' | 'wood' | 'stone' | 'metal' =
        raw.targetMaterial === 'wood' || raw.targetMaterial === 'stone' || raw.targetMaterial === 'metal'
          ? raw.targetMaterial
          : 'flesh'
      const baseWear = typeof raw.wear === 'number' && Number.isFinite(raw.wear) ? Math.max(0, Math.round(raw.wear)) : 8
      const repairAmount = typeof raw.repair === 'number' && Number.isFinite(raw.repair) ? Math.max(0, Math.round(raw.repair)) : 0
      const unbreakable = raw.unbreakable === true || /^arcane\s+/i.test(itemName) || /kryggird/i.test(itemName)
      const key = `${ctx.actorId}:${itemName.toLowerCase()}`
      const rec = host.maps.equipmentCondition.get(key) ?? {
        itemName,
        condition: 100,
        maxCondition: 100,
        broken: false,
        unbreakable,
      }
      if (repairAmount > 0) {
        rec.condition = Math.min(rec.maxCondition, rec.condition + repairAmount)
        rec.broken = rec.condition <= 0
        host.maps.equipmentCondition.set(key, rec)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'degrade-equipment',
            itemName,
            repaired: repairAmount,
            condition: rec.condition,
            maxCondition: rec.maxCondition,
            broken: rec.broken,
            damageMultiplier: rec.broken ? 0.25 : 1,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:repair', sourceTile: ctx.location }],
        }
      }
      const materialMult = targetMaterial === 'stone' ? 3 : targetMaterial === 'metal' ? 2 : targetMaterial === 'wood' ? 1.5 : 1
      const effectiveWear = rec.unbreakable ? 0 : Math.round(baseWear * materialMult)
      rec.condition = Math.max(0, rec.condition - effectiveWear)
      rec.broken = rec.condition <= 0
      host.maps.equipmentCondition.set(key, rec)
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'degrade-equipment',
          itemName,
          targetMaterial,
          materialMultiplier: materialMult,
          wearApplied: effectiveWear,
          unbreakable: rec.unbreakable,
          condition: rec.condition,
          maxCondition: rec.maxCondition,
          broken: rec.broken,
          damageMultiplier: rec.broken ? 0.25 : rec.condition < 30 ? 0.75 : 1,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: rec.broken ? 'sfx:weapon-break' : 'sfx:hit-stone',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'evaluate-lighting': {
      const ambientLight: 'daylight' | 'dusk' | 'night' | 'dungeon' =
        raw.ambientLight === 'dusk' || raw.ambientLight === 'night' || raw.ambientLight === 'dungeon'
          ? raw.ambientLight
          : 'daylight'
      const lightSource: 'none' | 'torch' | 'lantern' | 'illuminate' | 'helm-of-light' =
        raw.lightSource === 'torch' ||
        raw.lightSource === 'lantern' ||
        raw.lightSource === 'illuminate' ||
        raw.lightSource === 'helm-of-light'
          ? raw.lightSource
          : 'none'
      const prowling = raw.prowling === true
      const basePenaltyByAmbient: Record<typeof ambientLight, number> = {
        daylight: 0,
        dusk: -15,
        night: -30,
        dungeon: -40,
      }
      const radiusBySource: Record<typeof lightSource, number> = {
        none: 0,
        torch: 8,
        lantern: 12,
        illuminate: 14,
        'helm-of-light': 10,
      }
      const lightRadiusTiles = radiusBySource[lightSource]
      const toHitPenaltyPct = lightSource !== 'none' ? 0 : basePenaltyByAmbient[ambientLight]
      const stealthPenaltyPct = prowling && lightSource !== 'none' ? -50 : 0
      const revealedByLight = prowling && lightSource !== 'none'
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'evaluate-lighting',
          ambientLight,
          lightSource,
          lightRadiusTiles,
          toHitPenaltyPct,
          prowling,
          stealthPenaltyPct,
          revealedByLight,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'grant-party-xp': {
      const xp = typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.max(1, Math.round(raw.xp)) : 1200
      const source = typeof raw.source === 'string' && raw.source.trim() ? raw.source.trim() : 'Quest Completion'
      const prevHeroLevel = actor.level
      const lvRes = advanceActorExperience(actor, xp)
      const heroLevelsGained = lvRes.levelsGained
      const party = host.partyFollowers.get(ctx.actorId) ?? []
      const activeFollowers =
        party.length > 0
          ? party
          : [{ id: 'follower:virgil', name: 'Virgil', alignment: 20, order: 'follow' as const, exemptFromCap: false }]
      const schemeFor = (name: string): { scheme: string; upgrade: string } => {
        const lower = name.toLowerCase()
        if (lower.includes('virgil')) return { scheme: 'Cleric / Melee', upgrade: 'Minor Healing + Melee' }
        if (lower.includes('magnus')) return { scheme: 'Dwarven Smith / Melee', upgrade: 'Smithy + Strength' }
        if (lower.includes('sogg')) return { scheme: 'Half-Ogre Fighter', upgrade: 'Strength + Melee + Dodge' }
        if (lower.includes('mutt') || lower.includes('dog')) return { scheme: 'Worthless Mutt Brawler', upgrade: 'Melee + Dodge + Dexterity' }
        return { scheme: 'Balanced Adventurer', upgrade: 'Melee + Constitution' }
      }
      const followerUpdates: Array<{
        name: string
        scheme: string
        prevLevel: number
        level: number
        levelsGained: number
        xp: number
        maxHp: number
        upgrades: string[]
      }> = []
      for (const f of activeFollowers) {
        const fKey = `${ctx.actorId}:${f.name.toLowerCase()}`
        const info = schemeFor(f.name)
        const prog = host.maps.followerProgression.get(fKey) ?? {
          name: f.name,
          scheme: info.scheme,
          level: 1,
          xp: 0,
          maxHp: 32,
          upgrades: [],
        }
        const prevLevel = prog.level
        prog.xp += xp
        let targetLevel = prog.level
        while (
          targetLevel < MAX_ARCANUM_CHARACTER_LEVEL &&
          prog.xp >= getArcanumLevelXpThreshold(targetLevel + 1)
        ) {
          targetLevel += 1
        }
        const gained = Math.max(0, targetLevel - prog.level)
        if (gained > 0) {
          prog.level += gained
          prog.maxHp += gained * 5
          for (let i = 0; i < gained; i++) prog.upgrades.push(`Lv ${prevLevel + i + 1}: ${info.upgrade}`)
        }
        host.maps.followerProgression.set(fKey, prog)
        followerUpdates.push({
          name: prog.name,
          scheme: prog.scheme,
          prevLevel,
          level: prog.level,
          levelsGained: gained,
          xp: prog.xp,
          maxHp: prog.maxHp,
          upgrades: [...prog.upgrades],
        })
      }
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'grant-party-xp',
          source,
          xpGranted: xp,
          heroPrevLevel: prevHeroLevel,
          heroLevel: actor.level,
          heroLevelsGained,
          pointsAwarded: lvRes.pointsAwarded,
          heroXp: actor.experiencePoints,
          followerUpdates,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues:
          heroLevelsGained > 0 || followerUpdates.some(f => f.levelsGained > 0)
            ? [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:level-up', sourceTile: ctx.location }]
            : [],
      }
    }

    case 'perform-backstab': {
      const targetName = typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Bandit'
      const weaponKind: 'dagger' | 'sword' | 'axe' | 'firearm' =
        raw.weaponKind === 'sword' || raw.weaponKind === 'axe' || raw.weaponKind === 'firearm'
          ? raw.weaponKind
          : 'dagger'
      const behindTarget = raw.behindTarget !== false
      const prowling = raw.prowling === true
      const baseDamage = typeof raw.baseDamage === 'number' && Number.isFinite(raw.baseDamage) ? Math.max(1, Math.round(raw.baseDamage)) : 12
      const backstabRanks =
        typeof raw.ranksOverride === 'number' && Number.isFinite(raw.ranksOverride)
          ? clampInt(raw.ranksOverride, 0, 5)
          : (actor.skills.backstab?.ranks ?? 0)
      const training: 'none' | 'apprentice' | 'expert' | 'master' =
        raw.trainingOverride === 'apprentice' || raw.trainingOverride === 'expert' || raw.trainingOverride === 'master'
          ? raw.trainingOverride
          : (actor.skills.backstab?.training ?? 'none')
      if (weaponKind === 'firearm') {
        return { ok: false, code: 'INVALID_BACKSTAB_WEAPON', message: 'Cannot perform Backstab with a firearm.' }
      }
      if (weaponKind === 'axe' && training !== 'expert' && training !== 'master') {
        return { ok: false, code: 'NEEDS_EXPERT_BACKSTAB', message: 'Axes require Expert or Master Backstab training.' }
      }
      const qualified = behindTarget && (prowling || backstabRanks > 0)
      const multiplier = qualified
        ? Number((1.5 + backstabRanks * 0.25 + (training === 'master' ? 0.5 : training === 'expert' ? 0.25 : 0)).toFixed(2))
        : 1
      const finalDamage = Math.round(baseDamage * multiplier)
      const remainedProwling = prowling && training === 'master'
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'perform-backstab',
          targetName,
          weaponKind,
          behindTarget,
          prowling,
          backstabRanks,
          training,
          qualified,
          multiplier,
          baseDamage,
          finalDamage,
          remainedProwling,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: qualified ? 'sfx:critical-hit' : 'sfx:melee-hit',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'evaluate-rumors': {
      const town = typeof raw.town === 'string' && raw.town.trim() ? raw.town.trim() : 'Shrouded Hills'
      const reaction = typeof raw.reaction === 'number' && Number.isFinite(raw.reaction) ? clampInt(raw.reaction, 0, 100) : 55
      if (reaction < 35) {
        return {
          ok: false,
          code: 'LOW_REACTION',
          message: `Locals in ${town} refuse to share rumors at reaction ${reaction} (needs >= 35).`,
        }
      }
      const rumorCatalog: Record<string, { id: string; text: string; unlockedLocation: string }> = {
        'shrouded hills': {
          id: 'rumor:bessie-toone-mine',
          text: 'Old Bessie Toone’s ghost still haunts the abandoned silver mine east of Shrouded Hills.',
          unlockedLocation: 'Bessie Toone Mine',
        },
        tarant: {
          id: 'rumor:schuyler-sons',
          text: 'Strange noises echo beneath Schuyler & Sons Jewellers at 44 Devonshire Way.',
          unlockedLocation: 'Schuyler & Sons',
        },
        'black root': {
          id: 'rumor:liams-workshop',
          text: 'Liam Cameron’s workshop in the woods south of Black Root has been overrun by strange beasts.',
          unlockedLocation: "Liam's Workshop",
        },
        caladon: {
          id: 'rumor:roseborough-inn',
          text: 'Panarii pilgrims whisper of an ancient tomb buried beneath the cliffs of Roseborough.',
          unlockedLocation: 'Roseborough',
        },
      }
      const picked = rumorCatalog[town.toLowerCase()] ?? {
        id: `rumor:${town.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        text: `Travelers in ${town} speak of forgotten ruins beyond the ridge.`,
        unlockedLocation: `${town} Outskirts`,
      }
      const list = host.maps.recordedRumors.get(ctx.actorId) ?? []
      const alreadyKnown = list.some(r => r.id === picked.id)
      if (!alreadyKnown) {
        list.push({ id: picked.id, town, text: picked.text, unlockedLocation: picked.unlockedLocation })
        host.maps.recordedRumors.set(ctx.actorId, list)
        host.markTouched()
      }
      return {
        ok: true,
        mutated: !alreadyKnown,
        result: {
          kind: 'evaluate-rumors',
          town,
          reaction,
          rumorId: picked.id,
          text: picked.text,
          unlockedLocation: picked.unlockedLocation,
          alreadyKnown,
          totalRumors: list.length,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: !alreadyKnown ? [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:journal' }] : [],
      }
    }

    case 'resolve-damage-resistance': {
      const channel: 'normal' | 'fire' | 'electrical' | 'poison' | 'magick' =
        raw.channel === 'fire' || raw.channel === 'electrical' || raw.channel === 'poison' || raw.channel === 'magick'
          ? raw.channel
          : 'normal'
      const rawDamage = typeof raw.rawDamage === 'number' && Number.isFinite(raw.rawDamage) ? Math.max(1, Math.round(raw.rawDamage)) : 40
      const resistanceInput = typeof raw.resistance === 'number' && Number.isFinite(raw.resistance) ? Math.round(raw.resistance) : 0
      const effectiveResistance = clampInt(resistanceInput, -100, 95)
      const armorClass = typeof raw.armorClass === 'number' && Number.isFinite(raw.armorClass) ? clampInt(raw.armorClass, 0, 100) : 0
      const mitigated = Math.max(1, Math.round(rawDamage * (1 - effectiveResistance / 100)))
      const acBlocked = channel === 'normal' ? Math.min(Math.floor(mitigated * 0.25), Math.floor(armorClass / 5)) : 0
      const finalDamage = Math.max(1, mitigated - acBlocked)
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'resolve-damage-resistance',
          channel,
          rawDamage,
          resistanceInput,
          effectiveResistance,
          cappedAt95: resistanceInput > 95,
          armorClass,
          acBlocked,
          finalDamage,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'evaluate-pickpocket-risk': {
      const targetName = typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Ristezze'
      const itemWeight = typeof raw.itemWeight === 'number' && Number.isFinite(raw.itemWeight) ? Math.max(1, Math.round(raw.itemWeight)) : 20
      const targetPerception =
        typeof raw.targetPerception === 'number' && Number.isFinite(raw.targetPerception)
          ? clampInt(raw.targetPerception, 1, 20)
          : 8
      const behindTarget = raw.behindTarget !== false
      const darkAmbient = raw.darkAmbient === true
      const pickRanks =
        typeof raw.ranksOverride === 'number' && Number.isFinite(raw.ranksOverride)
          ? clampInt(raw.ranksOverride, 0, 5)
          : (actor.skills.pick_pocket?.ranks ?? 0)
      const training: 'none' | 'apprentice' | 'expert' | 'master' =
        raw.trainingOverride === 'apprentice' || raw.trainingOverride === 'expert' || raw.trainingOverride === 'master'
          ? raw.trainingOverride
          : (actor.skills.pick_pocket?.training ?? 'none')
      const dex = actor.attributes.dexterity ?? 8
      const successChancePct = clampInt(
        35 + pickRanks * 12 + (dex - 8) * 3 - targetPerception * 2 - Math.floor(itemWeight / 20) * 5 + (behindTarget ? 15 : -20) + (darkAmbient ? 10 : 0) + (training === 'master' ? 20 : training === 'expert' ? 10 : 0),
        5,
        95,
      )
      const roll = typeof raw.roll === 'number' && Number.isFinite(raw.roll) ? clampInt(raw.roll, 1, 100) : 50
      const succeeded = roll <= successChancePct
      const detected = !succeeded && training !== 'master'
      const reactionDelta = detected ? -30 : 0
      if (detected) {
        const reactKey = `${ctx.actorId}:${targetName.toLowerCase()}`
        host.npcReactions.set(reactKey, clampInt((host.npcReactions.get(reactKey) ?? 50) + reactionDelta, 0, 100))
        host.markTouched()
      }
      return {
        ok: true,
        mutated: detected,
        result: {
          kind: 'evaluate-pickpocket-risk',
          targetName,
          itemWeight,
          targetPerception,
          behindTarget,
          darkAmbient,
          pickRanks,
          training,
          successChancePct,
          roll,
          succeeded,
          detected,
          reactionDelta,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: succeeded ? 'sfx:pickpocket-ok' : detected ? 'sfx:guard-alert' : 'sfx:pickpocket-miss',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'evaluate-pagan-altar': {
      const god = typeof raw.god === 'string' && raw.god.trim() ? raw.god.trim() : "Ter'el"
      const offering = typeof raw.offering === 'string' && raw.offering.trim() ? raw.offering.trim() : "Li'tani"
      const altarSpec: Record<string, { circle: 'good' | 'evil' | 'neutral' | 'all-father'; requiredOffering: string; bonus: string }> = {
        "ter'el": { circle: 'good', requiredOffering: "Li'tani", bonus: '+1 PE, +4 Bow' },
        makaal: { circle: 'good', requiredOffering: 'Heartstone', bonus: '+1 DX, +4 Prowl' },
        alberich: { circle: 'good', requiredOffering: 'Lava Rock', bonus: '+1 ST' },
        geshtianna: { circle: 'good', requiredOffering: 'Passion Root', bonus: '+1 BE' },
        halcyon: { circle: 'good', requiredOffering: 'Olive Branch', bonus: '+2 WP, +2 PE, +4 Heal' },
        torg: { circle: 'evil', requiredOffering: 'Ruby', bonus: '+1 CN, +4 Melee' },
        bolo: { circle: 'evil', requiredOffering: 'Ring', bonus: '+4 Pick Locks, +4 Pick Pocket' },
        kerlin: { circle: 'evil', requiredOffering: '100 Gold', bonus: '+4 Haggle, +4 Persuasion' },
        shakar: { circle: 'evil', requiredOffering: 'Bone Dagger', bonus: '+4 Melee, +4 Dodge' },
        moorindal: { circle: 'evil', requiredOffering: 'Black Diamond', bonus: '+8 Backstab, +8 Prowl' },
        "kai'tan": { circle: 'neutral', requiredOffering: 'Geode', bonus: '+1 BE, +4 Bow, +4 Persuasion' },
        velorien: { circle: 'all-father', requiredOffering: 'Final Sacrifice', bonus: '+100 HP, +100 FT, +4 DX, +30% DR/MR' },
      }
      const spec = altarSpec[god.toLowerCase()]
      if (!spec) {
        return { ok: false, code: 'UNKNOWN_ALTAR', message: `Unknown Ancient Pagan God altar: ${god}.` }
      }
      if (spec.requiredOffering.toLowerCase() !== offering.toLowerCase()) {
        return {
          ok: false,
          code: 'WRONG_OFFERING',
          message: `Altar of ${god} requires '${spec.requiredOffering}', not '${offering}'.`,
        }
      }
      const state = host.maps.paganBlessings.get(ctx.actorId) ?? { activeGod: '', circle: 'neutral' as const, completedAltars: [] }
      const replacedConflictingCircle =
        state.activeGod !== '' &&
        ((state.circle === 'good' && spec.circle === 'evil') || (state.circle === 'evil' && spec.circle === 'good'))
      if (spec.circle === 'all-father' && state.completedAltars.length < 3 && raw.forceChain !== true) {
        return {
          ok: false,
          code: 'ALTAR_CHAIN_INCOMPLETE',
          message: `Altar of Velorien requires completing the prior pagan circles first (${state.completedAltars.length}/3 completed).`,
        }
      }
      const previousGod = state.activeGod || null
      state.activeGod = god
      state.circle = spec.circle
      if (!state.completedAltars.includes(god)) state.completedAltars.push(god)
      host.maps.paganBlessings.set(ctx.actorId, state)
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'evaluate-pagan-altar',
          god,
          circle: spec.circle,
          offering,
          bonus: spec.bonus,
          previousGod,
          replacedConflictingCircle,
          completedCount: state.completedAltars.length,
          completedAltars: [...state.completedAltars],
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:blessing', sourceTile: ctx.location }],
      }
    }

    case 'evaluate-throwing-range': {
      const weaponName = typeof raw.weaponName === 'string' && raw.weaponName.trim() ? raw.weaponName.trim() : 'Balanced Boomerang'
      const distanceTiles = typeof raw.distanceTiles === 'number' && Number.isFinite(raw.distanceTiles) ? Math.max(1, Math.round(raw.distanceTiles)) : 8
      const strength =
        typeof raw.strengthOverride === 'number' && Number.isFinite(raw.strengthOverride)
          ? clampInt(raw.strengthOverride, 1, 20)
          : (actor.attributes.strength ?? 8)
      const throwingRanks =
        typeof raw.ranksOverride === 'number' && Number.isFinite(raw.ranksOverride)
          ? clampInt(raw.ranksOverride, 0, 5)
          : (actor.skills.throwing?.ranks ?? 0)
      const training: 'none' | 'apprentice' | 'expert' | 'master' =
        raw.trainingOverride === 'apprentice' || raw.trainingOverride === 'expert' || raw.trainingOverride === 'master'
          ? raw.trainingOverride
          : (actor.skills.throwing?.training ?? 'none')
      const returnsToHand = /boomerang|chakram|aerial decapitator/i.test(weaponName)
      const maxRangeTiles = Math.max(6, Math.round(6 + strength * 0.75 + throwingRanks * 1.5))
      if (distanceTiles > maxRangeTiles) {
        return {
          ok: false,
          code: 'OUT_OF_THROW_RANGE',
          message: `${weaponName} target at ${distanceTiles} tiles exceeds max throw range (${maxRangeTiles} tiles for ST ${strength}).`,
        }
      }
      const rangePenaltyPct = training === 'master' ? 0 : Math.max(0, (distanceTiles - 6) * 4)
      const hitChancePct = clampInt(55 + throwingRanks * 8 + (training === 'expert' ? 10 : training === 'master' ? 20 : 0) - rangePenaltyPct, 10, 95)
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'evaluate-throwing-range',
          weaponName,
          distanceTiles,
          maxRangeTiles,
          strength,
          throwingRanks,
          training,
          returnsToHand,
          rangePenaltyPct,
          hitChancePct,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'evaluate-hex-curse': {
      const action: 'equip' | 'unequip' | 'remove-curse' =
        raw.action === 'unequip' || raw.action === 'remove-curse' ? raw.action : 'equip'
      const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Bangellian Scourge'
      const slot = typeof raw.slot === 'string' && raw.slot.trim() ? raw.slot.trim() : 'weapon'
      const key = `${ctx.actorId}:${itemName.toLowerCase()}`
      if (action === 'equip') {
        const alignmentPenalty = /bangellian|dark helm/i.test(itemName) ? -20 : -10
        host.maps.hexedItems.set(key, { itemName, slot, alignmentPenalty, cursed: true })
        const alignment = clampInt((host.actorAlignments.get(ctx.actorId) ?? 0) + alignmentPenalty, -100, 100)
        host.actorAlignments.set(ctx.actorId, alignment)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'evaluate-hex-curse',
            action: 'equip',
            itemName,
            slot,
            cursed: true,
            lockedEquipped: true,
            alignmentPenalty,
            alignment,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:curse', sourceTile: ctx.location }],
        }
      }
      if (action === 'unequip') {
        const rec = host.maps.hexedItems.get(key)
        if (rec?.cursed) {
          return {
            ok: false,
            code: 'CURSED_ITEM_LOCKED',
            message: `${itemName} is Hexed and cannot be unequipped until cleansed with Remove Curse.`,
          }
        }
        return {
          ok: true,
          mutated: false,
          result: {
            kind: 'evaluate-hex-curse',
            action: 'unequip',
            itemName,
            unequipped: true,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      const rec = host.maps.hexedItems.get(key)
      if (rec) {
        rec.cursed = false
        host.maps.hexedItems.set(key, rec)
      }
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'evaluate-hex-curse',
          action: 'remove-curse',
          itemName,
          cursed: false,
          lockedEquipped: false,
          cleansed: true,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:blessing', sourceTile: ctx.location }],
      }
    }

    case 'deploy-mechanical-trap': {
      const action: 'deploy' | 'trigger' | 'disarm' =
        raw.action === 'trigger' || raw.action === 'disarm' ? raw.action : 'deploy'
      const trapName = typeof raw.trapName === 'string' && raw.trapName.trim() ? raw.trapName.trim() : 'Bear Trap'
      const trapId = typeof raw.trapId === 'string' && raw.trapId.trim() ? raw.trapId.trim() : `trap:${trapName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
      const targetName = typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Ailing Wolf'
      if (action === 'deploy') {
        const damage = /explosive|electrocution/i.test(trapName) ? 45 : /spike/i.test(trapName) ? 30 : 22
        const immobilizeRounds = /bear/i.test(trapName) ? 2 : 0
        const rec = {
          trapId,
          trapName,
          mapId: ctx.mapId,
          tile: ctx.location,
          damage,
          immobilizeRounds,
          armed: true,
        }
        host.maps.deployedTraps.set(trapId, rec)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'deploy-mechanical-trap',
            action: 'deploy',
            ...rec,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:trap-arm', sourceTile: ctx.location }],
        }
      }
      const trap = host.maps.deployedTraps.get(trapId)
      if (!trap || !trap.armed) {
        return { ok: false, code: 'NO_ARMED_TRAP', message: `No armed trap found for '${trapId}'.` }
      }
      trap.armed = false
      host.maps.deployedTraps.set(trapId, trap)
      host.markTouched()
      if (action === 'disarm') {
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'deploy-mechanical-trap',
            action: 'disarm',
            trapId,
            trapName: trap.trapName,
            disarmed: true,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'deploy-mechanical-trap',
          action: 'trigger',
          trapId,
          trapName: trap.trapName,
          targetName,
          damageDealt: trap.damage,
          immobilizeRounds: trap.immobilizeRounds,
          armed: false,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:trap-snap', sourceTile: ctx.location }],
      }
    }

    case 'distribute-coop-loot': {
      const mode: 'equal-gold-split' | 'round-robin' | 'need-greed' =
        raw.mode === 'round-robin' || raw.mode === 'need-greed' ? raw.mode : 'equal-gold-split'
      const members =
        Array.isArray(raw.members) && raw.members.length > 0
          ? raw.members.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
          : [actor.name || 'Living One', 'Virgil', 'Magnus']
      const goldAmount = typeof raw.goldAmount === 'number' && Number.isFinite(raw.goldAmount) ? Math.max(0, Math.round(raw.goldAmount)) : 300
      const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Fine Steel Dagger'
      if (mode === 'equal-gold-split') {
        const perMember = Math.floor(goldAmount / members.length)
        const remainder = goldAmount - perMember * members.length
        actor.gold += perMember + remainder
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'distribute-coop-loot',
            mode,
            totalGold: goldAmount,
            memberCount: members.length,
            perMemberGold: perMember,
            leaderRemainderGold: remainder,
            members,
            heroGold: actor.gold,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location }],
        }
      }
      if (mode === 'round-robin') {
        const recipient = members[host.state.coopLootTurnIndex % members.length]!
        host.state.coopLootTurnIndex += 1
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'distribute-coop-loot',
            mode,
            itemName,
            recipient,
            turnIndex: host.state.coopLootTurnIndex,
            members,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      const needBidder = typeof raw.needBidder === 'string' && raw.needBidder.trim() ? raw.needBidder.trim() : members[0]!
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'distribute-coop-loot',
          mode,
          itemName,
          winner: needBidder,
          winningBid: 'need',
          members,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'conjure-spirit': {
      const corpseName = typeof raw.corpseName === 'string' && raw.corpseName.trim() ? raw.corpseName.trim() : 'Preston Radcliffe'
      const disintegrated = raw.disintegrated === true
      const targetAptitude = typeof raw.targetAptitude === 'number' && Number.isFinite(raw.targetAptitude) ? clampInt(raw.targetAptitude, -100, 100) : 0
      if (disintegrated) {
        return { ok: false, code: 'CORPSE_DESTROYED', message: `Cannot cast Conjure Spirit: ${corpseName}'s remains are disintegrated.` }
      }
      if (targetAptitude <= -70) {
        return { ok: false, code: 'MAGICK_INTERFERENCE', message: `${corpseName}'s strong Technological Aptitude (${targetAptitude}) resisted Conjure Spirit.` }
      }
      const spiritLore: Record<string, { revelation: string; questHook: string }> = {
        'preston radcliffe': {
          revelation: 'Find the boy... take the ring to P. Schuyler and Sons in Tarant... the Molochean Hand is coming.',
          questHook: 'Schuyler & Sons Ring Investigation',
        },
        'bessie toone': {
          revelation: 'Sarah took the deed to Tarant... do not let Percival sell my mine to the industrialists.',
          questHook: "Bessie Toone's Mine Deed",
        },
        mannox: {
          revelation: 'The Panarii twisted my journals. Nasrudin lives still upon Thanatos.',
          questHook: 'Truth of the Panarii',
        },
      }
      const entry = spiritLore[corpseName.toLowerCase()] ?? {
        revelation: `The pale shade of ${corpseName} whispers its final memory before fading into the ether.`,
        questHook: `${corpseName} Spirit Clue`,
      }
      const fatigueCost = 10
      actor.fatiguePoints = Math.max(0, actor.fatiguePoints - fatigueCost)
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'conjure-spirit',
          corpseName,
          revelation: entry.revelation,
          questHook: entry.questHook,
          fatigueCost,
          fatigue: actor.fatiguePoints,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:spell-necromancy', sourceTile: ctx.location }],
      }
    }

    case 'craft-upgrade': {
      const schematic = typeof raw.schematic === 'string' && raw.schematic.trim() ? raw.schematic.trim() : 'Pyrotechnic Axe'
      const expertise = typeof raw.expertise === 'number' && Number.isFinite(raw.expertise) ? clampInt(raw.expertise, 0, 100) : 70
      const recipes: Record<string, { discipline: string; reqExpertise: number; ingredients: readonly [string, string]; resultValue: number }> = {
        'pyrotechnic axe': { discipline: 'smithy', reqExpertise: 60, ingredients: ['Feather-Weight Axe', 'Fuel'], resultValue: 1800 },
        'hand cannon': { discipline: 'gun_smithy', reqExpertise: 55, ingredients: ['Clarington Rifle', 'Large Bore Barrel'], resultValue: 1450 },
        'mechanized platemail': { discipline: 'mechanical', reqExpertise: 75, ingredients: ['Elite Plate', 'Clockwork Parts'], resultValue: 3200 },
        'wonder drug': { discipline: 'herbology', reqExpertise: 65, ingredients: ['Accelerate Healing', 'Poppy Flowers'], resultValue: 450 },
      }
      const rec = recipes[schematic.toLowerCase()] ?? {
        discipline: 'smithy',
        reqExpertise: 40,
        ingredients: ['Base Component', 'Catalyst'] as const,
        resultValue: 600,
      }
      if (expertise < rec.reqExpertise) {
        return {
          ok: false,
          code: 'INSUFFICIENT_EXPERTISE',
          message: `${schematic} requires ${rec.reqExpertise} ${rec.discipline} expertise (current: ${expertise}).`,
        }
      }
      const craftedId = `crafted-${schematic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${host.nextRollCounter()}`
      actor.inventory.push({
        id: craftedId,
        name: schematic,
        category: 'tech',
        quantity: 1,
        condition: 100,
        maxCondition: 100,
        weight: 60,
        baseValue: rec.resultValue,
        identified: true,
      })
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'craft-upgrade',
          schematic,
          discipline: rec.discipline,
          reqExpertise: rec.reqExpertise,
          expertise,
          ingredientsConsumed: rec.ingredients,
          craftedId,
          resultValue: rec.resultValue,
          inventoryCount: actor.inventory.length,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:craft', sourceTile: ctx.location }],
      }
    }

    case 'evaluate-schedule': {
      const npcName = typeof raw.npcName === 'string' && raw.npcName.trim() ? raw.npcName.trim() : 'Ristezze'
      const hour = typeof raw.hour === 'number' && Number.isFinite(raw.hour) ? clampInt(raw.hour, 0, 23) : 22
      const isShopkeeper = raw.isShopkeeper !== false
      const shopOpen = isShopkeeper ? hour >= 7 && hour < 20 : true
      const sleeping = hour >= 22 || hour < 6
      const trespassingIfInside = isShopkeeper && !shopOpen
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'evaluate-schedule',
          npcName,
          hour,
          isShopkeeper,
          shopOpen,
          sleeping,
          trespassingIfInside,
          statusLabel: sleeping ? 'Asleep (Shop Locked)' : shopOpen ? 'Open for Business' : 'Closing / Off-Duty',
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'cast-telekinesis': {
      const targetName = typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Rusty Key'
      const targetKind: 'item' | 'lever' | 'door' =
        raw.targetKind === 'lever' || raw.targetKind === 'door' ? raw.targetKind : 'item'
      const distanceTiles = typeof raw.distanceTiles === 'number' && Number.isFinite(raw.distanceTiles) ? Math.max(1, Math.round(raw.distanceTiles)) : 8
      if (distanceTiles > 12) {
        return {
          ok: false,
          code: 'OUT_OF_TELEKINESIS_RANGE',
          message: `${targetName} at ${distanceTiles} tiles exceeds Telekinesis max range (12 tiles).`,
        }
      }
      const fatigueCost = 8
      actor.fatiguePoints = Math.max(0, actor.fatiguePoints - fatigueCost)
      if (targetKind === 'item') {
        actor.inventory.push({
          id: `tk-${targetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${host.nextRollCounter()}`,
          name: targetName,
          category: 'supply',
          quantity: 1,
          condition: 100,
          maxCondition: 100,
          weight: 10,
          baseValue: 25,
          identified: true,
        })
      }
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'cast-telekinesis',
          targetName,
          targetKind,
          distanceTiles,
          bypassedFloorTraps: true,
          fatigueCost,
          fatigue: actor.fatiguePoints,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:spell-conveyance', sourceTile: ctx.location }],
      }
    }

    case 'evaluate-illusion-defense': {
      const defenseKind: 'invisibility' | 'mirror-image' | 'reflection-shield' =
        raw.defenseKind === 'mirror-image' || raw.defenseKind === 'reflection-shield' ? raw.defenseKind : 'invisibility'
      const attackerPerception = typeof raw.attackerPerception === 'number' && Number.isFinite(raw.attackerPerception) ? clampInt(raw.attackerPerception, 1, 20) : 8
      const attackerSeeInvisible = raw.attackerSeeInvisible === true
      const incomingSpell = raw.incomingSpell === true
      if (defenseKind === 'invisibility') {
        const negated = attackerSeeInvisible || attackerPerception >= 18
        return {
          ok: true,
          mutated: false,
          result: {
            kind: 'evaluate-illusion-defense',
            defenseKind,
            attackerHitPenaltyPct: negated ? 0 : -60,
            negated,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      if (defenseKind === 'mirror-image') {
        const decoys = typeof raw.decoys === 'number' && Number.isFinite(raw.decoys) ? clampInt(raw.decoys, 0, 5) : 3
        const absorbed = decoys > 0
        return {
          ok: true,
          mutated: false,
          result: {
            kind: 'evaluate-illusion-defense',
            defenseKind,
            absorbedByDecoy: absorbed,
            remainingDecoys: absorbed ? decoys - 1 : 0,
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'evaluate-illusion-defense',
          defenseKind,
          reflectedToCaster: incomingSpell,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'snapshot-extended-summary': {
      const bounties = [...host.maps.townBounties.entries()]
        .filter(([k]) => k.startsWith(`${ctx.actorId}:`))
        .map(([, v]) => ({ ...v }))
      const blessing = host.maps.paganBlessings.get(ctx.actorId) ?? null
      const rumors = host.maps.recordedRumors.get(ctx.actorId) ?? []
      const maintained = host.maps.activeMaintainedSlots.get(ctx.actorId) ?? []
      const hexed = [...host.maps.hexedItems.entries()]
        .filter(([k, v]) => k.startsWith(`${ctx.actorId}:`) && v.cursed)
        .map(([, v]) => ({ ...v }))
      const armedTraps = [...host.maps.deployedTraps.values()].filter(t => t.armed)
      const reputations = host.maps.earnedReputations.get(ctx.actorId) ?? []
      const blessingsAndCurses = (host.maps.blessingsAndCurses.get(ctx.actorId) ?? []).filter(b => b.active)
      const readDocuments = host.maps.readDocuments.get(ctx.actorId) ?? []
      const masteredColleges = host.maps.masteredColleges.get(ctx.actorId) ?? []
      const activeSummons = (host.maps.summonedAllies.get(ctx.actorId) ?? []).filter(a => a.active)
      const companionAiStates = host.maps.companionAiStates.get(ctx.actorId) ?? []
      const factionStandings = host.maps.factionStandings.get(ctx.actorId) ?? []
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'snapshot-extended-summary',
          bounties,
          blessing,
          rumorCount: rumors.length,
          maintainedCount: maintained.length,
          cursedItemCount: hexed.length,
          armedTrapCount: armedTraps.length,
          headlineCount: host.maps.tarantianHeadlines.length,
          reputationCount: reputations.length,
          blessingOrCurseCount: blessingsAndCurses.length,
          readDocumentCount: readDocuments.length,
          masteredCollegeCount: masteredColleges.length,
          activeSummonCount: activeSummons.length,
          companionAiCount: companionAiStates.length,
          factionStandingCount: factionStandings.length,
          weather: host.maps.weather,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'evaluate-weather': {
      const weather: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog' =
        raw.weather === 'overcast' || raw.weather === 'rain' || raw.weather === 'storm' || raw.weather === 'fog'
          ? raw.weather
          : 'clear'
      host.maps.weather = weather
      const rangedPenaltyPct = weather === 'storm' || weather === 'fog' ? -20 : weather === 'rain' ? -10 : 0
      const electricalDamageModPct = weather === 'rain' || weather === 'storm' ? 20 : 0
      const fireDamageModPct = weather === 'rain' || weather === 'storm' ? -15 : 0
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'evaluate-weather',
          weather,
          rangedPenaltyPct,
          electricalDamageModPct,
          fireDamageModPct,
          ambientSoundId: `ambient:weather-${weather}`,
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ambient', soundId: `ambient:weather-${weather}` }],
      }
    }

    case 'record-reputation': {
      const action: 'grant' | 'revoke' = raw.action === 'revoke' ? 'revoke' : 'grant'
      const repId = typeof raw.reputationId === 'string' && raw.reputationId.trim() ? raw.reputationId.trim() : '1001'
      const title =
        typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : `Reputation #${repId}`
      const description =
        typeof raw.description === 'string' && raw.description.trim()
          ? raw.description.trim()
          : title
      const alignmentDelta =
        typeof raw.alignmentDelta === 'number' && Number.isFinite(raw.alignmentDelta)
          ? clampInt(raw.alignmentDelta, -50, 50)
          : 0
      const reactionDelta =
        typeof raw.reactionDelta === 'number' && Number.isFinite(raw.reactionDelta)
          ? clampInt(raw.reactionDelta, -30, 30)
          : 0
      const list = host.maps.earnedReputations.get(ctx.actorId) ?? []
      if (action === 'revoke') {
        const next = list.filter(r => r.id !== repId)
        host.maps.earnedReputations.set(ctx.actorId, next)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'record-reputation',
            action,
            reputationId: repId,
            reputations: next.map(r => ({ ...r })),
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      const existing = list.find(r => r.id === repId)
      if (!existing) {
        list.push({ id: repId, title, description, alignmentDelta, reactionDelta })
        host.maps.earnedReputations.set(ctx.actorId, list)
        if (alignmentDelta !== 0) {
          const prevAlign = host.actorAlignments.get(ctx.actorId) ?? 0
          host.actorAlignments.set(ctx.actorId, clampInt(prevAlign + alignmentDelta, -100, 100))
        }
        host.markTouched()
      }
      return {
        ok: true,
        mutated: !existing,
        result: {
          kind: 'record-reputation',
          action,
          reputationId: repId,
          added: !existing,
          alignment: host.actorAlignments.get(ctx.actorId) ?? 0,
          reputations: list.map(r => ({ ...r })),
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: !existing
          ? [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:journal-update' }]
          : undefined,
      }
    }

    case 'apply-blessing-or-curse': {
      const action: 'apply' | 'remove' = raw.action === 'remove' ? 'remove' : 'apply'
      const kind: 'blessing' | 'curse' = raw.kind === 'curse' ? 'curse' : 'blessing'
      const entryId = typeof raw.entryId === 'string' && raw.entryId.trim() ? raw.entryId.trim() : '510'
      const effectId = typeof raw.effectId === 'string' && raw.effectId.trim() ? raw.effectId.trim() : '8'
      const label =
        typeof raw.label === 'string' && raw.label.trim()
          ? raw.label.trim()
          : kind === 'blessing'
            ? `Blessing #${entryId}`
            : `Curse #${entryId}`
      const logText =
        typeof raw.logText === 'string' && raw.logText.trim() ? raw.logText.trim() : label
      const list = host.maps.blessingsAndCurses.get(ctx.actorId) ?? []
      if (action === 'remove') {
        for (const item of list) {
          if (item.id === entryId && item.kind === kind) item.active = false
        }
        host.maps.blessingsAndCurses.set(ctx.actorId, list)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'apply-blessing-or-curse',
            action,
            entryKind: kind,
            entryId,
            activeEntries: list.filter(b => b.active).map(b => ({ ...b })),
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      const existing = list.find(b => b.id === entryId && b.kind === kind)
      if (existing) {
        existing.active = true
        existing.label = label
        existing.logText = logText
      } else {
        list.push({ id: entryId, kind, effectId, label, logText, active: true })
      }
      host.maps.blessingsAndCurses.set(ctx.actorId, list)
      if (kind === 'blessing' && !actor.blessings.includes(label)) {
        actor.blessings = [...actor.blessings, label]
      }
      if (kind === 'curse' && !actor.curses.includes(label)) {
        actor.curses = [...actor.curses, label]
      }
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'apply-blessing-or-curse',
          action,
          entryKind: kind,
          entryId,
          effectId,
          label,
          logText,
          activeEntries: list.filter(b => b.active).map(b => ({ ...b })),
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: kind === 'blessing' ? 'sfx:blessing' : 'sfx:curse',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'read-written-document': {
      const docId = typeof raw.docId === 'string' && raw.docId.trim() ? raw.docId.trim() : '1010'
      const docKind: 'book' | 'note' | 'telegram' =
        raw.docKind === 'note' || raw.docKind === 'telegram' ? raw.docKind : 'book'
      const title =
        typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : `${docKind} #${docId}`
      const unlockedLocation =
        typeof raw.unlockedLocation === 'string' && raw.unlockedLocation.trim()
          ? raw.unlockedLocation.trim()
          : undefined
      const firstReadXp =
        typeof raw.firstReadXp === 'number' && Number.isFinite(raw.firstReadXp)
          ? clampInt(raw.firstReadXp, 0, 5000)
          : 50
      const list = host.maps.readDocuments.get(ctx.actorId) ?? []
      const existing = list.find(d => d.id === docId && d.kind === docKind)
      const firstRead = !existing
      if (existing) {
        existing.readCount += 1
      } else {
        list.push({ id: docId, kind: docKind, title, readCount: 1, unlockedLocation })
        if (firstReadXp > 0) advanceActorExperience(actor, firstReadXp)
        if (unlockedLocation && !actor.discoveredLocations.includes(unlockedLocation)) {
          actor.discoveredLocations = [...actor.discoveredLocations, unlockedLocation]
        }
      }
      host.maps.readDocuments.set(ctx.actorId, list)
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'read-written-document',
          docId,
          docKind,
          title,
          firstRead,
          xpAwarded: firstRead ? firstReadXp : 0,
          unlockedLocation: unlockedLocation ?? null,
          totalReadCount: list.length,
          readDocuments: list.map(d => ({ ...d })),
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:page-turn' }],
      }
    }

    case 'evaluate-college-mastery': {
      const college =
        typeof raw.college === 'string' && raw.college.trim()
          ? raw.college.trim().toLowerCase()
          : 'conveyance'
      const action: 'check' | 'grant' = raw.action === 'grant' ? 'grant' : 'check'
      const baseFatigueCost =
        typeof raw.baseFatigueCost === 'number' && Number.isFinite(raw.baseFatigueCost)
          ? clampInt(raw.baseFatigueCost, 1, 200)
          : 20
      const mastered = host.maps.masteredColleges.get(ctx.actorId) ?? []
      let isMastered = mastered.includes(college)
      if (action === 'grant' && !isMastered) {
        mastered.push(college)
        host.maps.masteredColleges.set(ctx.actorId, mastered)
        isMastered = true
        host.markTouched()
      }
      // Original Arcanum Tulla College Mastery: halves fatigue casting & upkeep cost (min 1 FT)
      const effectiveFatigueCost = isMastered ? Math.max(1, Math.floor(baseFatigueCost / 2)) : baseFatigueCost
      return {
        ok: true,
        mutated: action === 'grant',
        result: {
          kind: 'evaluate-college-mastery',
          college,
          mastered: isMastered,
          baseFatigueCost,
          effectiveFatigueCost,
          fatigueSaved: baseFatigueCost - effectiveFatigueCost,
          masteredColleges: [...mastered],
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues:
          action === 'grant'
            ? [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:magick-mastery', sourceTile: ctx.location }]
            : undefined,
      }
    }

    case 'command-summoned-ally': {
      const action: 'summon' | 'order' | 'attack-turn' | 'dismiss' =
        raw.action === 'order' || raw.action === 'attack-turn' || raw.action === 'dismiss'
          ? raw.action
          : 'summon'
      const allyId = typeof raw.allyId === 'string' && raw.allyId.trim() ? raw.allyId.trim() : 'ally-1'
      const list = host.maps.summonedAllies.get(ctx.actorId) ?? []

      if (action === 'summon') {
        const kind: 'undead' | 'demon' | 'elemental' | 'nature' | 'automaton' | 'arachnid' =
          raw.kind === 'undead' ||
          raw.kind === 'demon' ||
          raw.kind === 'elemental' ||
          raw.kind === 'nature' ||
          raw.kind === 'automaton' ||
          raw.kind === 'arachnid'
            ? raw.kind
            : 'elemental'
        const isConstruct = kind === 'automaton' || kind === 'arachnid'
        const name =
          typeof raw.name === 'string' && raw.name.trim()
            ? raw.name.trim()
            : isConstruct
              ? 'Mechanical Automaton'
              : 'Summoned Ogre'
        const maxHp =
          typeof raw.maxHp === 'number' && Number.isFinite(raw.maxHp) ? clampInt(raw.maxHp, 10, 500) : isConstruct ? 160 : 120
        const attackDamage =
          typeof raw.attackDamage === 'number' && Number.isFinite(raw.attackDamage)
            ? clampInt(raw.attackDamage, 2, 120)
            : isConstruct
              ? 24
              : 18
        const mastered = host.maps.masteredColleges.get(ctx.actorId) ?? []
        const rawUpkeep = isConstruct ? 0 : typeof raw.upkeepFatigue === 'number' ? clampInt(raw.upkeepFatigue, 0, 20) : 4
        const upkeepFatigue =
          !isConstruct && (mastered.includes('summoning') || mastered.includes('necromantic-black'))
            ? Math.max(1, Math.floor(rawUpkeep / 2))
            : rawUpkeep
        const nextList = list.filter(a => a.id !== allyId)
        nextList.push({
          id: allyId,
          name,
          kind,
          hp: maxHp,
          maxHp,
          attackDamage,
          upkeepFatigue,
          order: 'follow',
          active: true,
        })
        host.maps.summonedAllies.set(ctx.actorId, nextList)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'command-summoned-ally',
            action,
            allyId,
            name,
            allyKind: kind,
            isConstruct,
            upkeepFatigue,
            activeAllies: nextList.filter(a => a.active).map(a => ({ ...a })),
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [
            {
              version: AUTHORITY_PROTOCOL_VERSION,
              category: 'sfx',
              soundId: isConstruct ? 'sfx:clockwork-deploy' : 'sfx:summon-creature',
              sourceTile: ctx.location,
            },
          ],
        }
      }

      const ally = list.find(a => a.id === allyId && a.active)
      if (!ally) {
        return { ok: false, code: 'ALLY_NOT_FOUND', message: `Active summoned ally "${allyId}" not found.` }
      }

      if (action === 'dismiss') {
        ally.active = false
        host.maps.summonedAllies.set(ctx.actorId, list)
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'command-summoned-ally',
            action,
            allyId,
            dismissed: true,
            activeAllies: list.filter(a => a.active).map(a => ({ ...a })),
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }

      if (action === 'order') {
        const order: 'attack' | 'guard' | 'follow' | 'wait' =
          raw.order === 'attack' || raw.order === 'guard' || raw.order === 'wait' ? raw.order : 'follow'
        ally.order = order
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'command-summoned-ally',
            action,
            allyId,
            order,
            activeAllies: list.filter(a => a.active).map(a => ({ ...a })),
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }

      // action === 'attack-turn': deduct upkeep fatigue (0 for mechanical constructs), strike target
      const targetName =
        typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Hostile Enemy'
      const targetAc =
        typeof raw.targetAc === 'number' && Number.isFinite(raw.targetAc) ? clampInt(raw.targetAc, 0, 95) : 10
      const upkeepPaid = Math.min(actor.fatiguePoints, ally.upkeepFatigue)
      if (ally.upkeepFatigue > 0 && actor.fatiguePoints < ally.upkeepFatigue) {
        ally.active = false
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'command-summoned-ally',
            action,
            allyId,
            unsummonedForFatigue: true,
            damageDealt: 0,
            activeAllies: list.filter(a => a.active).map(a => ({ ...a })),
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
        }
      }
      actor.fatiguePoints = Math.max(0, actor.fatiguePoints - upkeepPaid)
      const mitigated = Math.max(1, Math.round(ally.attackDamage * (1 - targetAc / 100)))
      ally.order = 'attack'
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'command-summoned-ally',
          action,
          allyId,
          allyName: ally.name,
          targetName,
          upkeepPaid,
          remainingFatigue: actor.fatiguePoints,
          damageDealt: mitigated,
          activeAllies: list.filter(a => a.active).map(a => ({ ...a })),
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:melee-hit', sourceTile: ctx.location }],
      }
    }

    case 'evaluate-companion-ai-turn': {
      const companionName =
        typeof raw.companionName === 'string' && raw.companionName.trim() ? raw.companionName.trim() : 'Virgil'
      const aptitude =
        typeof raw.aptitude === 'number' && Number.isFinite(raw.aptitude) ? clampInt(raw.aptitude, -100, 100) : 25
      const role: 'healer' | 'melee' | 'ranged' | 'mage' =
        raw.role === 'melee' || raw.role === 'ranged' || raw.role === 'mage' ? raw.role : 'healer'
      const autoHealEnabled = raw.autoHealEnabled !== false
      const targetName =
        typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Hero'
      const targetDowned = raw.targetDowned === true || actor.hitPoints <= 0
      const targetMaxHp =
        typeof raw.targetMaxHp === 'number' && Number.isFinite(raw.targetMaxHp)
          ? Math.max(10, Math.trunc(raw.targetMaxHp))
          : Math.max(10, actor.maxHitPoints)
      const targetHp =
        typeof raw.targetHp === 'number' && Number.isFinite(raw.targetHp)
          ? clampInt(raw.targetHp, 0, targetMaxHp)
          : actor.hitPoints
      const targetHpPct = Math.round((targetHp / targetMaxHp) * 100)
      const targetTechAptitude =
        typeof raw.targetTechAptitude === 'number' && Number.isFinite(raw.targetTechAptitude)
          ? clampInt(raw.targetTechAptitude, -100, 100)
          : actor.aptitude
      const enemyName =
        typeof raw.enemyName === 'string' && raw.enemyName.trim() ? raw.enemyName.trim() : 'Kite Raider'
      const enemyAc =
        typeof raw.enemyAc === 'number' && Number.isFinite(raw.enemyAc) ? clampInt(raw.enemyAc, 0, 95) : 10
      const baseAttackDamage =
        typeof raw.attackDamage === 'number' && Number.isFinite(raw.attackDamage)
          ? clampInt(raw.attackDamage, 2, 120)
          : role === 'melee'
            ? 18
            : role === 'ranged'
              ? 16
              : 14

      const states = host.maps.companionAiStates.get(ctx.actorId) ?? []
      let comp = states.find(c => c.name.toLowerCase() === companionName.toLowerCase())
      if (!comp) {
        comp = {
          name: companionName,
          aptitude,
          role,
          autoHealEnabled,
          salvesRemaining:
            typeof raw.salvesRemaining === 'number' && Number.isFinite(raw.salvesRemaining)
              ? clampInt(raw.salvesRemaining, 0, 20)
              : aptitude < 0
                ? 4
                : 0,
          manaFatigue:
            typeof raw.manaFatigue === 'number' && Number.isFinite(raw.manaFatigue)
              ? clampInt(raw.manaFatigue, 0, 200)
              : aptitude >= 0
                ? 60
                : 40,
          resurrectCount: 0,
          healsPerformed: 0,
          attacksPerformed: 0,
        }
        states.push(comp)
        host.maps.companionAiStates.set(ctx.actorId, states)
      } else {
        comp.aptitude = aptitude
        comp.role = role
        comp.autoHealEnabled = autoHealEnabled
        if (typeof raw.salvesRemaining === 'number' && Number.isFinite(raw.salvesRemaining)) {
          comp.salvesRemaining = clampInt(raw.salvesRemaining, 0, 20)
        }
        if (typeof raw.manaFatigue === 'number' && Number.isFinite(raw.manaFatigue)) {
          comp.manaFatigue = clampInt(raw.manaFatigue, 0, 200)
        }
      }

      // 1. Priority: Resurrect downed ally if magickal companion has >= 25 fatigue (or tech Reanimator)
      if (targetDowned && comp.aptitude >= 10 && comp.manaFatigue >= 25) {
        comp.manaFatigue -= 25
        comp.resurrectCount += 1
        const restoredHp = Math.max(1, Math.round(targetMaxHp * 0.5))
        actor.hitPoints = Math.min(actor.maxHitPoints, restoredHp)
        actor.alive = true
        actor.unconscious = false
        host.markTouched()
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'evaluate-companion-ai-turn',
            companionName: comp.name,
            actionTaken: 'resurrect',
            targetName,
            restoredHp,
            fatigueSpent: 25,
            remainingFatigue: comp.manaFatigue,
            companionState: { ...comp },
            snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:resurrect', sourceTile: ctx.location }],
        }
      }

      // 2. Priority: Auto-Heal injured party member (< 60% HP)
      if (autoHealEnabled && !targetDowned && targetHpPct < 60) {
        if (comp.aptitude >= 0 && comp.manaFatigue >= 10) {
          // Magickal Healing (Minor/Major Healing) — scales with companion aptitude, reduced by target Tech aptitude
          const spellName = comp.aptitude >= 40 ? 'Major Healing' : 'Minor Healing'
          const fatigueCost = comp.aptitude >= 40 ? 15 : 10
          comp.manaFatigue = Math.max(0, comp.manaFatigue - fatigueCost)
          const techInterference = targetTechAptitude <= -50
          const rawHeal = Math.round((comp.aptitude >= 40 ? 36 : 20) * (1 + comp.aptitude / 150))
          const healAmount = techInterference ? 0 : Math.max(5, rawHeal)
          if (!techInterference) {
            comp.healsPerformed += 1
            actor.hitPoints = Math.min(actor.maxHitPoints, Math.max(targetHp, actor.hitPoints) + healAmount)
          }
          host.markTouched()
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'evaluate-companion-ai-turn',
              companionName: comp.name,
              actionTaken: techInterference ? 'heal-fizzled' : 'cast-heal',
              spellName,
              targetName,
              healAmount,
              techInterference,
              fatigueSpent: fatigueCost,
              remainingFatigue: comp.manaFatigue,
              companionState: { ...comp },
              snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:heal-spell', sourceTile: ctx.location }],
          }
        }
        if (comp.aptitude < 0 && comp.salvesRemaining > 0) {
          // Technological Healing Salve — 0 fatigue, immune to magickal/tech interference
          comp.salvesRemaining -= 1
          comp.healsPerformed += 1
          const healAmount = Math.max(12, Math.round(18 + Math.abs(comp.aptitude) / 5))
          actor.hitPoints = Math.min(actor.maxHitPoints, Math.max(targetHp, actor.hitPoints) + healAmount)
          host.markTouched()
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'evaluate-companion-ai-turn',
              companionName: comp.name,
              actionTaken: 'apply-salve',
              itemUsed: 'Healing Salve',
              targetName,
              healAmount,
              fatigueSpent: 0,
              salvesRemaining: comp.salvesRemaining,
              companionState: { ...comp },
              snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:salve-apply', sourceTile: ctx.location }],
          }
        }
      }

      // 3. Fallback: Combat strike against hostile enemy
      const damageDealt = Math.max(1, Math.round(baseAttackDamage * (1 - enemyAc / 100)))
      comp.attacksPerformed += 1
      host.markTouched()
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'evaluate-companion-ai-turn',
          companionName: comp.name,
          actionTaken: 'combat-strike',
          enemyName,
          damageDealt,
          fatigueSpent: 0,
          companionState: { ...comp },
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:melee-hit', sourceTile: ctx.location }],
      }
    }

    case 'evaluate-faction-standing': {
      const action: 'adjust' | 'check' = raw.action === 'check' ? 'check' : 'adjust'
      const factionId =
        typeof raw.factionId === 'string' && raw.factionId.trim() ? raw.factionId.trim() : '3'
      const factionName =
        typeof raw.factionName === 'string' && raw.factionName.trim()
          ? raw.factionName.trim()
          : `Faction #${factionId}`
      const delta =
        typeof raw.delta === 'number' && Number.isFinite(raw.delta) ? clampInt(raw.delta, -100, 100) : 0
      const alliedFactionIds = Array.isArray(raw.alliedFactionIds)
        ? raw.alliedFactionIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        : []
      const rivalFactionIds = Array.isArray(raw.rivalFactionIds)
        ? raw.rivalFactionIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        : []

      const computeBand = (standing: number) => {
        if (standing <= -50) {
          return { band: 'Hostile', hostile: true, shopBanned: true, guardAggro: true, shopPriceMultiplier: 2.0 }
        }
        if (standing <= -20) {
          return { band: 'Suspicious', hostile: false, shopBanned: true, guardAggro: false, shopPriceMultiplier: 1.35 }
        }
        if (standing < 30) {
          return { band: 'Neutral', hostile: false, shopBanned: false, guardAggro: false, shopPriceMultiplier: 1.0 }
        }
        if (standing < 70) {
          return { band: 'Friendly', hostile: false, shopBanned: false, guardAggro: false, shopPriceMultiplier: 0.9 }
        }
        return { band: 'Revered', hostile: false, shopBanned: false, guardAggro: false, shopPriceMultiplier: 0.8 }
      }

      const list = host.maps.factionStandings.get(ctx.actorId) ?? []
      const upsertFaction = (id: string, name: string, change: number) => {
        let rec = list.find(f => f.factionId === id)
        const nextStanding = clampInt((rec?.standing ?? 0) + change, -100, 100)
        const evalBand = computeBand(nextStanding)
        if (!rec) {
          rec = {
            factionId: id,
            factionName: name,
            standing: nextStanding,
            hostile: evalBand.hostile,
            shopBanned: evalBand.shopBanned,
            shopPriceMultiplier: evalBand.shopPriceMultiplier,
          }
          list.push(rec)
        } else {
          rec.factionName = name || rec.factionName
          rec.standing = nextStanding
          rec.hostile = evalBand.hostile
          rec.shopBanned = evalBand.shopBanned
          rec.shopPriceMultiplier = evalBand.shopPriceMultiplier
        }
        return { rec, evalBand }
      }

      const primary = upsertFaction(factionId, factionName, action === 'adjust' ? delta : 0)
      const propagated: Array<{ factionId: string; standing: number; relation: 'ally' | 'rival' }> = []
      if (action === 'adjust' && delta !== 0) {
        const allyDelta = Math.trunc(delta * 0.5)
        const rivalDelta = Math.trunc(-delta * 0.5)
        for (const aid of alliedFactionIds) {
          if (aid === factionId) continue
          const res = upsertFaction(aid, `Faction #${aid}`, allyDelta)
          propagated.push({ factionId: aid, standing: res.rec.standing, relation: 'ally' })
        }
        for (const rid of rivalFactionIds) {
          if (rid === factionId) continue
          const res = upsertFaction(rid, `Faction #${rid}`, rivalDelta)
          propagated.push({ factionId: rid, standing: res.rec.standing, relation: 'rival' })
        }
      }
      host.maps.factionStandings.set(ctx.actorId, list)
      if (action === 'adjust' && delta !== 0) {
        host.markTouched()
      }

      return {
        ok: true,
        mutated: action === 'adjust' && delta !== 0,
        result: {
          kind: 'evaluate-faction-standing',
          action,
          factionId: primary.rec.factionId,
          factionName: primary.rec.factionName,
          standing: primary.rec.standing,
          band: primary.evalBand.band,
          hostile: primary.rec.hostile,
          shopBanned: primary.rec.shopBanned,
          guardAggro: primary.evalBand.guardAggro,
          shopPriceMultiplier: primary.rec.shopPriceMultiplier,
          propagated,
          standings: list.map(f => ({ ...f })),
          snapshot: host.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues:
          action === 'adjust' && delta !== 0
            ? [
                {
                  version: AUTHORITY_PROTOCOL_VERSION,
                  category: 'sfx',
                  soundId: primary.rec.hostile ? 'sfx:guard-alert' : 'sfx:reputation',
                  sourceTile: ctx.location,
                },
              ]
            : undefined,
      }
    }

    default:
      return null
  }
}
