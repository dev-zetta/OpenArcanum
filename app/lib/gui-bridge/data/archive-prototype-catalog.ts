// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Direct `.oamod` Prototype & Rule Combat Stat Resolver.
 *
 * Eliminates heuristic/regex mock tables during `.oamod` gameplay by reading
 * converted `Prototypes/{Weapon,Armor,Npc,Item}` directly from
 * `client.world.entityManager.prototypes` (populated synchronously at world boot
 * from `arcanum-core.oamod`) together with `rules/Description.json` and
 * `rules/InvenSource.json`:
 *
 *  - `0x0043D5A0`: Critter Max HP = `WP + 4 + 2*(LV + ST) + 4*HP_PTS + HP_ADJ`
 *  - `0x0043D880`: Critter AC = `clamp(baseAC + critterAcAdj + wornArmorAC + (DX - 10), 0, 95)`
 *  - `0x004614A0`: Magick/Tech item complexity scaling on `magicArmorClassAdjustment` & `magicResistanceAdjustment`
 *  - `0x004B7C30`: Weapon AP cost from `.oamod` `Weapon.speedFactor + Weapon.magic.speedAdjustment`
 *  - `0x004C5EB0`: Packed `Critter.basicSkills` / `techSkills` (`(packed & 0x3F) * 4`) & `forcedMelee` monster skill cap
 *  - 5-channel weapon & `Npc.damage` arrays: `[0]=Normal, [1]=Poison, [2]=Electrical, [3]=Fire, [4]=Fatigue`
 */

import {
  computeOriginalWeaponApCost,
  computeRuntimeAttackCadenceMs,
} from '@openarcanum/agate/browser'
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import type { ActorBodySize } from '../actions/oracle-equipment-rules'
import {
  computeOracleCritterKillXp,
  oracleItemEffectivenessPercent,
  oracleMeleeEffectiveness,
  oracleResistedDamage,
  oracleStrengthDamageBonus,
  type OracleDamageChannel,
  type OracleResistanceProfile,
} from '../actions/oracle-combat-math'
import type { NpcCombatProfile, NpcCombatRole } from '../actions/oracle-npc-ai'
import {
  resolveWeaponCombatProfile,
  type WeaponClassKind,
  type WeaponCombatProfile,
} from '../actions/weapon-combat-profiles'
import { getLoadedArchiveLoreSync } from './archive-lore-catalog'

const MAX_SKILL_BY_DX = [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20] as const

interface RawPrototypeLike {
  readonly base?: {
    readonly type?: string
    readonly prototype?: number
    readonly nameIndex?: number
    readonly descIndex?: number
    readonly armorClass?: number
    readonly soundEffect?: number
    readonly flags?: { readonly has?: (f: string) => boolean } | readonly string[]
    readonly health?: { readonly points?: number; readonly adjustment?: number; readonly damage?: number }
    readonly resistance?: {
      readonly damage?: number
      readonly fire?: number
      readonly electrical?: number
      readonly poison?: number
      readonly magic?: number
    }
  }
  readonly item?: {
    readonly invAid?: number
    readonly weight?: number
    readonly magicWeightAdj?: number
    readonly worth?: number
    readonly magicTechComplexity?: number
  }
  readonly armor?: {
    readonly armorClassAdjustment?: number
    readonly magicArmorClassAdjustment?: number
    readonly silentMoveAdjustment?: number
    readonly magicSilentMoveAdjustment?: number
    readonly unarmedBonusDamage?: number
    readonly flags?: { readonly has?: (f: string) => boolean } | readonly string[]
    readonly resistanceAdjustment?: {
      readonly damage?: number
      readonly fire?: number
      readonly electrical?: number
      readonly poison?: number
      readonly magic?: number
    }
    readonly magicResistanceAdjustment?: {
      readonly damage?: number
      readonly fire?: number
      readonly electrical?: number
      readonly poison?: number
      readonly magic?: number
    }
  }
  readonly weapon?: {
    readonly bonusToHit?: number
    readonly speedFactor?: number
    readonly range?: number
    readonly minStrength?: number
    readonly ammoType?: number
    readonly ammoConsumption?: number
    readonly flags?: { readonly has?: (f: string) => boolean } | readonly string[]
    readonly magic?: {
      readonly hitAdjustment?: number
      readonly speedAdjustment?: number
      readonly rangeAdjustment?: number
      readonly minStrengthAdjustment?: number
    }
    readonly damageLower?: readonly number[]
    readonly damageUpper?: readonly number[]
    readonly magicDamageAdjustment?: readonly number[]
  }
  readonly critter?: {
    readonly flags?: { readonly has?: (f: string) => boolean } | readonly string[]
    readonly inventorySource?: number
    readonly inventory?: ReadonlyArray<{ readonly id: string; readonly slot: number }>
    readonly basicSkills?: readonly number[]
    readonly techSkills?: readonly number[]
    readonly spellTech?: readonly number[]
    readonly stats?: {
      readonly strength?: number
      readonly dexterity?: number
      readonly constitution?: number
      readonly beauty?: number
      readonly intelligence?: number
      readonly perception?: number
      readonly willpower?: number
      readonly charisma?: number
      readonly armorClassAdjustment?: number
      readonly speed?: number
      readonly level?: number
      readonly magicTechAptitude?: number
      readonly race?: string
    }
  }
  readonly npc?: {
    readonly aiData?: number
    readonly expWorth?: number
    readonly faction?: number | string
    readonly origin?: number | string
    readonly damage?: readonly number[]
    readonly flags?: { readonly has?: (f: string) => boolean } | readonly string[]
  }
}

interface PrototypeNameIndex {
  readonly protoCount: number
  readonly descCount: number
  readonly weaponByName: Map<string, number>
  readonly armorByName: Map<string, number>
  readonly itemByName: Map<string, number>
  readonly npcByName: Map<string, number>
}

export interface OamodPrototypeTelemetry {
  loadedPrototypes: number
  indexedWeaponNames: number
  indexedArmorNames: number
  indexedNpcNames: number
  weaponOamodHits: number
  weaponHeuristicFallbacks: number
  armorOamodHits: number
  armorHeuristicFallbacks: number
  npcOamodHits: number
  npcHeuristicFallbacks: number
}

const telemetry: OamodPrototypeTelemetry = {
  loadedPrototypes: 0,
  indexedWeaponNames: 0,
  indexedArmorNames: 0,
  indexedNpcNames: 0,
  weaponOamodHits: 0,
  weaponHeuristicFallbacks: 0,
  armorOamodHits: 0,
  armorHeuristicFallbacks: 0,
  npcOamodHits: 0,
  npcHeuristicFallbacks: 0,
}

function publishTelemetry(): void {
  const g = globalThis as unknown as { __oaPrototypeTelemetry?: OamodPrototypeTelemetry }
  g.__oaPrototypeTelemetry = { ...telemetry }
}

export function getOamodPrototypeTelemetry(): Readonly<OamodPrototypeTelemetry> {
  return { ...telemetry }
}

const indexCache = new WeakMap<object, PrototypeNameIndex>()

function normalizeLookupName(raw: string | null | undefined): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function hasFlag(
  flags: { readonly has?: (f: string) => boolean } | readonly string[] | undefined,
  flag: string,
): boolean {
  if (!flags) return false
  if (Array.isArray(flags)) return flags.includes(flag)
  if (typeof (flags as { has?: (f: string) => boolean }).has === 'function') {
    return Boolean((flags as { has: (f: string) => boolean }).has(flag))
  }
  return false
}

function getPrototypesMap(b: AuthoritativeGuiBridge): Map<string, RawPrototypeLike> | null {
  const protos = (
    b.client as unknown as {
      world?: { entityManager?: { prototypes?: Map<string, RawPrototypeLike> } }
    }
  )?.world?.entityManager?.prototypes
  return protos instanceof Map && protos.size > 0 ? protos : null
}

function getEntitiesMap(b: AuthoritativeGuiBridge): Map<string, RawPrototypeLike> | null {
  const ents = (
    b.client as unknown as {
      world?: { entityManager?: { entities?: Map<string, RawPrototypeLike> } }
    }
  )?.world?.entityManager?.entities
  return ents instanceof Map ? ents : null
}

function ensureNameIndex(b: AuthoritativeGuiBridge, protos: Map<string, RawPrototypeLike>): PrototypeNameIndex {
  const desc = b.retailDescriptions ?? {}
  const descCount = Object.keys(desc).length
  const cached = indexCache.get(protos)
  if (cached && cached.protoCount === protos.size && cached.descCount === descCount) {
    return cached
  }
  const weaponByName = new Map<string, number>()
  const armorByName = new Map<string, number>()
  const itemByName = new Map<string, number>()
  const npcByName = new Map<string, number>()

  for (const [key, proto] of protos.entries()) {
    const pid = proto.base?.prototype ?? Number.parseInt(key, 10)
    if (!Number.isInteger(pid) || pid <= 0) continue
    const di = proto.base?.descIndex
    const ni = proto.base?.nameIndex
    const label = (di !== undefined ? desc[String(di)] : undefined) ?? (ni !== undefined ? desc[String(ni)] : undefined)
    const norm = normalizeLookupName(label)
    if (!norm) continue
    const bType = proto.base?.type
    if (bType === 'Weapon' || proto.weapon) {
      if (!weaponByName.has(norm)) weaponByName.set(norm, pid)
      if (!itemByName.has(norm)) itemByName.set(norm, pid)
    } else if (bType === 'Armor' || proto.armor) {
      if (!armorByName.has(norm)) armorByName.set(norm, pid)
      if (!itemByName.has(norm)) itemByName.set(norm, pid)
    } else if (bType === 'Npc' || proto.npc) {
      if (!npcByName.has(norm)) npcByName.set(norm, pid)
    } else if (proto.item) {
      if (!itemByName.has(norm)) itemByName.set(norm, pid)
    }
  }

  const built: PrototypeNameIndex = {
    protoCount: protos.size,
    descCount,
    weaponByName,
    armorByName,
    itemByName,
    npcByName,
  }
  indexCache.set(protos, built)
  telemetry.loadedPrototypes = protos.size
  telemetry.indexedWeaponNames = weaponByName.size
  telemetry.indexedArmorNames = armorByName.size
  telemetry.indexedNpcNames = npcByName.size
  publishTelemetry()
  return built
}

function extractEmbeddedPrototypeId(rawId?: string | null): number | null {
  if (!rawId) return null
  const m = /(?:^|[^0-9])([5-9][0-9]{3}|1[0-9]{4}|2[0-9]{4})(?:$|[^0-9])/.exec(rawId)
  if (!m) return null
  const n = Number.parseInt(m[1]!, 10)
  return Number.isInteger(n) ? n : null
}

function lookupPrototypeForItem(
  b: AuthoritativeGuiBridge,
  query: { readonly prototypeId?: number; readonly id?: string | null; readonly label?: string | null },
  preferDomain?: 'weapon' | 'armor' | 'item',
): { readonly prototypeId: number; readonly proto: RawPrototypeLike } | null {
  const protos = getPrototypesMap(b)
  if (!protos) return null
  if (typeof query.prototypeId === 'number' && Number.isInteger(query.prototypeId)) {
    const direct = protos.get(String(query.prototypeId))
    if (direct) return { prototypeId: query.prototypeId, proto: direct }
  }
  // Check live entity by ID first (in case query.id is a live entity UUID/path)
  if (query.id) {
    const liveEnt = getEntitiesMap(b)?.get(query.id)
    const livePid = liveEnt?.base?.prototype
    if (typeof livePid === 'number' && Number.isInteger(livePid)) {
      const fromEnt = protos.get(String(livePid))
      if (fromEnt) return { prototypeId: livePid, proto: fromEnt }
    }
    const embeddedPid = extractEmbeddedPrototypeId(query.id)
    if (embeddedPid !== null) {
      const fromId = protos.get(String(embeddedPid))
      if (fromId) return { prototypeId: embeddedPid, proto: fromId }
    }
  }
  const norm = normalizeLookupName(query.label)
  if (!norm) return null
  const idx = ensureNameIndex(b, protos)
  const mapOrder =
    preferDomain === 'weapon'
      ? [idx.weaponByName, idx.itemByName]
      : preferDomain === 'armor'
        ? [idx.armorByName, idx.itemByName]
        : [idx.itemByName, idx.weaponByName, idx.armorByName]
  for (const m of mapOrder) {
    const exactPid = m.get(norm)
    if (exactPid !== undefined) {
      const p = protos.get(String(exactPid))
      if (p) return { prototypeId: exactPid, proto: p }
    }
  }
  // Prefix/substring match against indexed `.oamod` names (e.g. "Smoking Jacket" / "Fine Revolver")
  for (const m of mapOrder) {
    for (const [k, pid] of m.entries()) {
      if (k.length >= 4 && (norm === k || norm.endsWith(` ${k}`) || k.endsWith(` ${norm}`))) {
        const p = protos.get(String(pid))
        if (p) return { prototypeId: pid, proto: p }
      }
    }
  }
  return null
}

function scaleMagicAdj(magicAdj: number, complexity: number, wearerAptitude: number): number {
  if (!magicAdj) return 0
  if (!complexity) return magicAdj
  const pct = oracleItemEffectivenessPercent(complexity, wearerAptitude)
  return Math.trunc((magicAdj * pct) / 100)
}

export interface OamodItemCombatStats {
  readonly prototypeId: number
  readonly invAid: number | null
  readonly maxCondition: number | null
  readonly weight: number | null
  readonly worth: number | null
  readonly complexity: number
  readonly acAdj: number | null
  readonly drAdj: number | null
  readonly resistanceAdj: Required<Pick<OracleResistanceProfile, 'normal' | 'fire' | 'electrical' | 'poison' | 'magic'>>
  readonly armorBodySize: ActorBodySize | null
  readonly silentMoveAdjustment: number
  readonly unarmedBonusDamage: number
  readonly damageLower: number | null
  readonly damageUpper: number | null
  readonly minStrength: number | null
  readonly weaponSpeed: number | null
  readonly weaponRange: number | null
  readonly twoHanded: boolean | null
}

export function resolveOamodItemCombatStats(
  b: AuthoritativeGuiBridge,
  query: { readonly prototypeId?: number; readonly id?: string | null; readonly label?: string | null },
  wearerAptitude = 0,
): OamodItemCombatStats | null {
  const hit = lookupPrototypeForItem(b, query)
  if (!hit) return null
  const { prototypeId, proto } = hit
  const complexity = proto.item?.magicTechComplexity ?? 0
  const arm = proto.armor
  const wep = proto.weapon

  const acAdj = arm
    ? (arm.armorClassAdjustment ?? 0) + scaleMagicAdj(arm.magicArmorClassAdjustment ?? 0, complexity, wearerAptitude)
    : null
  const resOrd = arm?.resistanceAdjustment
  const resMag = arm?.magicResistanceAdjustment
  const normalDr = arm
    ? (resOrd?.damage ?? 0) + scaleMagicAdj(resMag?.damage ?? 0, complexity, wearerAptitude)
    : null
  const fireRes = arm ? (resOrd?.fire ?? 0) + scaleMagicAdj(resMag?.fire ?? 0, complexity, wearerAptitude) : 0
  const elecRes = arm
    ? (resOrd?.electrical ?? 0) + scaleMagicAdj(resMag?.electrical ?? 0, complexity, wearerAptitude)
    : 0
  const poisonRes = arm ? (resOrd?.poison ?? 0) + scaleMagicAdj(resMag?.poison ?? 0, complexity, wearerAptitude) : 0
  const magicRes = arm ? (resOrd?.magic ?? 0) + scaleMagicAdj(resMag?.magic ?? 0, complexity, wearerAptitude) : 0

  let armorBodySize: ActorBodySize | null = null
  if (arm?.flags) {
    if (hasFlag(arm.flags, 'SizeSmall')) armorBodySize = 'small'
    else if (hasFlag(arm.flags, 'SizeLarge')) armorBodySize = 'large'
    else if (hasFlag(arm.flags, 'SizeMedium')) armorBodySize = 'medium'
  }

  const weaponSpeed = wep
    ? Math.max(1, (wep.speedFactor ?? 10) + scaleMagicAdj(wep.magic?.speedAdjustment ?? 0, complexity, wearerAptitude))
    : null
  const weaponRange = wep ? Math.max(1, (wep.range ?? 1) + (wep.magic?.rangeAdjustment ?? 0)) : null
  const minStrength = wep ? Math.max(1, (wep.minStrength ?? 1) + (wep.magic?.minStrengthAdjustment ?? 0)) : null
  const twoHanded = wep ? hasFlag(wep.flags, 'TwoHanded') : null

  return {
    prototypeId,
    invAid: typeof proto.item?.invAid === 'number' ? proto.item.invAid : null,
    maxCondition: typeof proto.base?.health?.points === 'number' ? proto.base.health.points : null,
    weight:
      typeof proto.item?.weight === 'number' ? proto.item.weight + (proto.item.magicWeightAdj ?? 0) : null,
    worth: typeof proto.item?.worth === 'number' ? proto.item.worth : null,
    complexity,
    acAdj,
    drAdj: normalDr,
    resistanceAdj: {
      normal: normalDr ?? 0,
      fire: fireRes,
      electrical: elecRes,
      poison: poisonRes,
      magic: magicRes,
    },
    armorBodySize,
    silentMoveAdjustment:
      (arm?.silentMoveAdjustment ?? 0) + scaleMagicAdj(arm?.magicSilentMoveAdjustment ?? 0, complexity, wearerAptitude),
    unarmedBonusDamage: arm?.unarmedBonusDamage ?? 0,
    damageLower: Array.isArray(wep?.damageLower) && typeof wep.damageLower[0] === 'number' ? wep.damageLower[0] : null,
    damageUpper: Array.isArray(wep?.damageUpper) && typeof wep.damageUpper[0] === 'number' ? wep.damageUpper[0] : null,
    minStrength,
    weaponSpeed,
    weaponRange,
    twoHanded,
  }
}

export interface OamodWeaponCombatProfile extends WeaponCombatProfile {
  readonly fromOamodPrototype: boolean
  readonly prototypeId: number | null
  readonly weaponSpeed: number
  readonly minStrength: number
  readonly twoHanded: boolean
  readonly bonusToHit: number
  readonly complexity: number
  readonly primaryChannel: OracleDamageChannel
  /** 5-channel `[normal, poison, electrical, fire, fatigue]` min/max arrays from `.oamod`. */
  readonly channelLower: readonly [number, number, number, number, number]
  readonly channelUpper: readonly [number, number, number, number, number]
}

export function resolveOamodWeaponCombatProfile(
  b: AuthoritativeGuiBridge,
  item?: { readonly prototypeId?: number; readonly id?: string | null; readonly label?: string | null } | null,
  wearerAptitude = 0,
): OamodWeaponCombatProfile {
  const gauntlets = b.localEquippedSlots.get('gauntlets')
  const gauntletBonus = gauntlets
    ? (resolveOamodItemCombatStats(b, gauntlets, wearerAptitude)?.unarmedBonusDamage ?? 0)
    : 0
  const label = item?.label?.trim() ?? ''
  if (!item || !label || /^fists?$|^unarmed$/i.test(label)) {
    telemetry.weaponOamodHits++
    publishTelemetry()
    const weaponSpeed = 14
    return {
      weaponClass: 'unarmed',
      rangedKind: null,
      ammoKind: null,
      apCost: computeOriginalWeaponApCost(weaponSpeed),
      swingIntervalMs: computeRuntimeAttackCadenceMs({ effectiveSpeed: 10, baseSwingMs: 900, weaponSpeed }),
      minDamage: 1 + gauntletBonus,
      maxDamage: 2 + gauntletBonus,
      fatigueDamage: 4,
      maxRangeTiles: 1.5,
      aoeRadiusTiles: 0,
      projectileStyle: null,
      impactBurstKind: 'melee',
      backstabMultiplier: 1,
      fromOamodPrototype: true,
      prototypeId: null,
      weaponSpeed,
      minStrength: 1,
      twoHanded: false,
      bonusToHit: 0,
      complexity: 0,
      primaryChannel: 'normal',
      channelLower: [1 + gauntletBonus, 0, 0, 0, 1],
      channelUpper: [2 + gauntletBonus, 0, 0, 0, 4],
    }
  }

  const hit = lookupPrototypeForItem(b, item, 'weapon')
  const wep = hit?.proto.weapon
  if (hit && wep) {
    telemetry.weaponOamodHits++
    publishTelemetry()
    const complexity = hit.proto.item?.magicTechComplexity ?? 0
    const weaponSpeed = Math.max(
      1,
      (wep.speedFactor ?? 10) + scaleMagicAdj(wep.magic?.speedAdjustment ?? 0, complexity, wearerAptitude),
    )
    const range = Math.max(1, (wep.range ?? 1) + (wep.magic?.rangeAdjustment ?? 0))
    const minStrength = Math.max(1, (wep.minStrength ?? 1) + (wep.magic?.minStrengthAdjustment ?? 0))
    const bonusToHit = (wep.bonusToHit ?? 0) + scaleMagicAdj(wep.magic?.hitAdjustment ?? 0, complexity, wearerAptitude)
    const twoHanded = hasFlag(wep.flags, 'TwoHanded')
    const throwable = hasFlag(wep.flags, 'Throwable')
    const ammoType = wep.ammoType ?? 10000

    const loRaw = wep.damageLower ?? [1, 0, 0, 0, 1]
    const hiRaw = wep.damageUpper ?? [4, 0, 0, 0, 2]
    const magRaw = wep.magicDamageAdjustment ?? [0, 0, 0, 0, 0]
    const chLo: [number, number, number, number, number] = [0, 0, 0, 0, 0]
    const chHi: [number, number, number, number, number] = [0, 0, 0, 0, 0]
    for (let i = 0; i < 5; i++) {
      const mAdj = scaleMagicAdj(magRaw[i] ?? 0, complexity, wearerAptitude)
      const lo = Math.max(0, (loRaw[i] ?? 0) + mAdj)
      const hi = Math.max(lo, (hiRaw[i] ?? 0) + mAdj)
      chLo[i] = lo
      chHi[i] = hi
    }

    // ammoType in Arcanum.exe `.pro`: 0=Arrow, 1=Bullet, 2=PowerCell/Charge, 3=Fuel, 10000=None
    const ammoKind: WeaponCombatProfile['ammoKind'] =
      ammoType === 0
        ? 'arrow'
        : ammoType === 1
          ? 'bullet'
          : ammoType === 2
            ? 'charge'
            : ammoType === 3
              ? 'fuel'
              : throwable && range > 2
                ? 'self'
                : null

    const rangedKind: WeaponCombatProfile['rangedKind'] =
      ammoType === 0
        ? 'bow'
        : ammoType === 1 || ((ammoType === 2 || ammoType === 3) && range > 2)
          ? 'firearm'
          : throwable && range > 2
            ? 'thrown'
            : null

    // [0]=Normal, [1]=Poison, [2]=Electrical, [3]=Fire, [4]=Fatigue
    const primaryChannel: OracleDamageChannel =
      chHi[3] >= chHi[0] && chHi[3] > 0
        ? 'fire'
        : chHi[2] >= chHi[0] && chHi[2] > 0
          ? 'electrical'
          : chHi[1] >= chHi[0] && chHi[1] > 0
            ? 'poison'
            : 'normal'

    const totalMinHp = Math.max(1, chLo[0] + chLo[1] + chLo[2] + chLo[3])
    const totalMaxHp = Math.max(totalMinHp, chHi[0] + chHi[1] + chHi[2] + chHi[3])
    const fatigueDamage = Math.max(0, Math.round((chLo[4] + chHi[4]) / 2))

    const weaponClass: WeaponClassKind =
      ammoType === 0
        ? 'bow'
        : ammoType === 2 || ammoType === 3
          ? 'tech-gun'
          : ammoType === 1
            ? twoHanded
              ? 'rifle'
              : 'pistol'
            : rangedKind === 'thrown'
              ? 'thrown'
              : weaponSpeed >= 15
                ? 'dagger'
                : twoHanded
                  ? 'heavy-melee'
                  : 'sword'

    const projectileStyle: WeaponCombatProfile['projectileStyle'] =
      rangedKind === 'bow'
        ? 'bow'
        : rangedKind === 'firearm'
          ? primaryChannel === 'fire'
            ? 'fire'
            : primaryChannel === 'electrical'
              ? 'arcane'
              : 'firearm'
          : rangedKind === 'thrown'
            ? 'thrown'
            : null

    const impactBurstKind: WeaponCombatProfile['impactBurstKind'] =
      primaryChannel === 'fire'
        ? 'fire'
        : primaryChannel === 'electrical'
          ? 'arcane'
          : rangedKind !== null
            ? 'ranged'
            : 'melee'

    return {
      weaponClass,
      rangedKind,
      ammoKind,
      apCost: computeOriginalWeaponApCost(weaponSpeed),
      swingIntervalMs: computeRuntimeAttackCadenceMs({ effectiveSpeed: 10, baseSwingMs: 950, weaponSpeed }),
      minDamage: totalMinHp,
      maxDamage: totalMaxHp,
      fatigueDamage,
      maxRangeTiles: rangedKind !== null ? Math.max(3, range) : Math.max(1.5, range),
      aoeRadiusTiles: ammoType === 3 && range <= 4 ? 1.5 : 0,
      projectileStyle,
      impactBurstKind,
      backstabMultiplier: weaponClass === 'dagger' ? 3 : rangedKind === null && !twoHanded ? 2 : 1,
      fromOamodPrototype: true,
      prototypeId: hit.prototypeId,
      weaponSpeed,
      minStrength,
      twoHanded,
      bonusToHit,
      complexity,
      primaryChannel,
      channelLower: chLo,
      channelUpper: chHi,
    }
  }

  // Fallback only for clean-room open-source workshops without `arcanum-core.oamod`
  telemetry.weaponHeuristicFallbacks++
  publishTelemetry()
  const fb = resolveWeaponCombatProfile(item.label, item.id)
  const approxSpeed = Math.max(4, Math.min(25, (8 - fb.apCost) * 3))
  return {
    ...fb,
    fromOamodPrototype: false,
    prototypeId: null,
    weaponSpeed: approxSpeed,
    minStrength: 5,
    twoHanded: fb.weaponClass === 'bow' || fb.weaponClass === 'rifle' || fb.weaponClass === 'heavy-melee',
    bonusToHit: 0,
    complexity: 0,
    primaryChannel: 'normal',
    channelLower: [fb.minDamage, 0, 0, 0, fb.fatigueDamage],
    channelUpper: [fb.maxDamage, 0, 0, 0, fb.fatigueDamage],
  }
}

export interface OamodEntityCombatRecord {
  readonly fromOamodPrototype: boolean
  readonly prototypeId: number | null
  readonly maxHp: number
  readonly initialHp: number
  readonly level: number
  readonly strength: number
  readonly dexterity: number
  readonly constitution: number
  readonly intelligence: number
  readonly perception: number
  readonly willpower: number
  readonly aptitude: number
  readonly armorClass: number
  readonly resistance: Required<Pick<OracleResistanceProfile, 'normal' | 'fire' | 'electrical' | 'poison' | 'magic'>>
  readonly dodgeRanks: number
  readonly attackSkillRanks: number
  readonly attackEffectiveness: number
  readonly killXp: number
  readonly profile: NpcCombatProfile
  /** 5-channel `[normal, poison, electrical, fire, fatigue]` min/max damage from `.oamod` Weapon or `Npc.damage`. */
  readonly channelLower: readonly [number, number, number, number, number]
  readonly channelUpper: readonly [number, number, number, number, number]
}

function decodePackedSkillRanks20(packed: number | undefined, dexterity: number): number {
  const p = typeof packed === 'number' && Number.isInteger(packed) ? packed : 0
  const raw = (p & 0x3f) * 4
  const dxCap = MAX_SKILL_BY_DX[Math.max(1, Math.min(20, Math.round(dexterity))) - 1] ?? 20
  return Math.max(0, Math.min(dxCap, raw))
}

export function resolveOamodEntityCombatRecord(
  b: AuthoritativeGuiBridge,
  entity: Record<string, unknown> | null | undefined,
  fallbackName = 'Enemy',
): OamodEntityCombatRecord {
  const protos = getPrototypesMap(b)
  const ents = getEntitiesMap(b)
  const rawEnt = (entity ?? {}) as RawPrototypeLike
  const pid = typeof rawEnt.base?.prototype === 'number' ? rawEnt.base.prototype : null
  const proto = pid !== null && protos ? protos.get(String(pid)) : undefined

  const base = rawEnt.base ?? proto?.base
  const critter = rawEnt.critter ?? proto?.critter
  const npc = rawEnt.npc ?? proto?.npc
  const stats = critter?.stats ?? proto?.critter?.stats

  const hasOamodStats = Boolean(stats && (typeof stats.level === 'number' || typeof stats.strength === 'number'))
  if (hasOamodStats) telemetry.npcOamodHits++
  else telemetry.npcHeuristicFallbacks++
  publishTelemetry()

  const level = Math.max(1, Math.round(stats?.level ?? 1))
  const strength = Math.max(1, Math.round(stats?.strength ?? 8))
  const dexterity = Math.max(1, Math.round(stats?.dexterity ?? 8))
  const constitution = Math.max(1, Math.round(stats?.constitution ?? 8))
  const intelligence = Math.max(1, Math.round(stats?.intelligence ?? 8))
  const perception = Math.max(1, Math.round(stats?.perception ?? 8))
  const willpower = Math.max(1, Math.round(stats?.willpower ?? 8))
  const aptitude = Math.round(stats?.magicTechAptitude ?? 0)

  // Exact Ghidra 0x0043D5A0 Critter Max Hit Points (`OriginalCritterResources.ts:245-246`):
  // WP + 4 + 2*(LV + ST) + 4*HP_PTS + HP_ADJ
  const hpPts = base?.health?.points ?? proto?.base?.health?.points ?? 0
  const hpAdj = base?.health?.adjustment ?? proto?.base?.health?.adjustment ?? 0
  const hpDmg = Math.max(0, base?.health?.damage ?? 0)
  const maxHp = Math.max(1, willpower + 4 + 2 * (level + strength) + 4 * hpPts + hpAdj)
  const initialHp = hpDmg >= maxHp ? maxHp : Math.max(1, maxHp - hpDmg)

  // Inspect actual inventory entities + `InvenSource.json` prototype loadout for Weapons & Armor!
  let equippedWeaponProto: RawPrototypeLike | null = null
  let wornArmorAc = 0
  const wornRes = { normal: 0, fire: 0, electrical: 0, poison: 0, magic: 0 }

  const considerItemProto = (itemProto: RawPrototypeLike | undefined) => {
    if (!itemProto) return
    if (itemProto.weapon && !equippedWeaponProto) {
      equippedWeaponProto = itemProto
    }
    if (itemProto.armor) {
      const comp = itemProto.item?.magicTechComplexity ?? 0
      wornArmorAc +=
        (itemProto.armor.armorClassAdjustment ?? 0) +
        scaleMagicAdj(itemProto.armor.magicArmorClassAdjustment ?? 0, comp, aptitude)
      wornRes.normal +=
        (itemProto.armor.resistanceAdjustment?.damage ?? 0) +
        scaleMagicAdj(itemProto.armor.magicResistanceAdjustment?.damage ?? 0, comp, aptitude)
      wornRes.fire +=
        (itemProto.armor.resistanceAdjustment?.fire ?? 0) +
        scaleMagicAdj(itemProto.armor.magicResistanceAdjustment?.fire ?? 0, comp, aptitude)
      wornRes.electrical +=
        (itemProto.armor.resistanceAdjustment?.electrical ?? 0) +
        scaleMagicAdj(itemProto.armor.magicResistanceAdjustment?.electrical ?? 0, comp, aptitude)
      wornRes.poison +=
        (itemProto.armor.resistanceAdjustment?.poison ?? 0) +
        scaleMagicAdj(itemProto.armor.magicResistanceAdjustment?.poison ?? 0, comp, aptitude)
      wornRes.magic +=
        (itemProto.armor.resistanceAdjustment?.magic ?? 0) +
        scaleMagicAdj(itemProto.armor.magicResistanceAdjustment?.magic ?? 0, comp, aptitude)
    }
  }

  for (const invEntry of critter?.inventory ?? []) {
    const itemEnt = ents?.get(invEntry.id)
    if (itemEnt) {
      const itemPid = itemEnt.base?.prototype
      const itemProto = typeof itemPid === 'number' && protos ? protos.get(String(itemPid)) : undefined
      considerItemProto(itemProto ?? itemEnt)
    }
  }
  const invSrcId = critter?.inventorySource ?? proto?.critter?.inventorySource ?? 0
  if (invSrcId > 0 && protos && b.retailInvenSources) {
    const src = b.retailInvenSources[String(invSrcId)]
    if (src?.items) {
      for (const row of src.items) {
        if ((row.chance ?? 0) >= 75) {
          considerItemProto(protos.get(String(row.prototype)))
        }
      }
    }
  }

  // Exact Ghidra 0x0043D880 Critter Armor Class
  const baseAc = (base?.armorClass ?? proto?.base?.armorClass ?? 0) + (stats?.armorClassAdjustment ?? 0)
  const dxAc = Math.max(-9, Math.min(95, dexterity - 10))
  const armorClass = Math.max(0, Math.min(95, baseAc + wornArmorAc + dxAc))

  const baseRes = base?.resistance ?? proto?.base?.resistance
  const resistance = {
    normal: Math.max(-100, Math.min(95, (baseRes?.damage ?? 0) + wornRes.normal)),
    fire: Math.max(-100, Math.min(95, (baseRes?.fire ?? 0) + wornRes.fire)),
    electrical: Math.max(-100, Math.min(95, (baseRes?.electrical ?? 0) + wornRes.electrical)),
    poison: Math.max(-100, Math.min(95, (baseRes?.poison ?? 0) + wornRes.poison)),
    magic: Math.max(-100, Math.min(95, (baseRes?.magic ?? 0) + wornRes.magic)),
  }

  // Packed skills (0x004C5EB0): basicSkills [0]=Bow, [1]=Dodge, [2]=Melee, [3]=Throwing; techSkills [1]=Firearms
  const basicSkills = critter?.basicSkills ?? proto?.critter?.basicSkills ?? []
  const techSkills = critter?.techSkills ?? proto?.critter?.techSkills ?? []
  const dodgeRanks = decodePackedSkillRanks20(basicSkills[1], dexterity)

  const wep = (equippedWeaponProto as RawPrototypeLike | null)?.weapon
  const npcDmg = npc?.damage ?? proto?.npc?.damage ?? []
  const hasNaturalMonsterDmg = npcDmg.some(v => typeof v === 'number' && v > 0)
  const spellTech = critter?.spellTech ?? proto?.critter?.spellTech ?? []
  const knownSpellCount = spellTech.filter(v => typeof v === 'number' && v > 0).length

  let role: NpcCombatRole = 'melee'
  let attackRange = 2.3
  let projectileKind: NpcCombatProfile['projectileKind'] = null
  let sfxId = 'sfx:melee-hit'
  let attackSkillRanks = 0
  const chLo: [number, number, number, number, number] = [1, 0, 0, 0, 0]
  const chHi: [number, number, number, number, number] = [4, 0, 0, 0, 0]

  if (wep) {
    const ammoType = wep.ammoType ?? 10000
    const range = Math.max(1, (wep.range ?? 1) + (wep.magic?.rangeAdjustment ?? 0))
    const loRaw = wep.damageLower ?? [1, 0, 0, 0, 0]
    const hiRaw = wep.damageUpper ?? [4, 0, 0, 0, 0]
    const strBonus = ammoType === 1 || ammoType === 2 || ammoType === 3 ? 0 : oracleStrengthDamageBonus(strength)
    chLo[0] = Math.max(1, (loRaw[0] ?? 1) + strBonus)
    chHi[0] = Math.max(chLo[0], (hiRaw[0] ?? 4) + strBonus)
    for (let i = 1; i < 5; i++) {
      chLo[i] = Math.max(0, loRaw[i] ?? 0)
      chHi[i] = Math.max(chLo[i], hiRaw[i] ?? 0)
    }
    if (ammoType === 0) {
      role = 'archer'
      attackRange = Math.max(5, Math.min(13, range))
      projectileKind = 'arrow'
      sfxId = 'sfx:bow-shot'
      attackSkillRanks = decodePackedSkillRanks20(basicSkills[0], dexterity)
    } else if (ammoType === 1 || ammoType === 2 || ammoType === 3) {
      role = 'gunner'
      attackRange = Math.max(4, Math.min(13, range))
      projectileKind = ammoType === 2 ? 'lightning' : ammoType === 3 ? 'fireball' : 'bullet'
      sfxId = 'sfx:gunshot'
      attackSkillRanks = decodePackedSkillRanks20(techSkills[1], perception)
    } else {
      role = 'melee'
      attackRange = Math.max(2.2, range + 1.1)
      attackSkillRanks = decodePackedSkillRanks20(basicSkills[2], dexterity)
    }
  } else if (knownSpellCount >= 2 && aptitude >= 15 && !hasNaturalMonsterDmg) {
    role = 'caster'
    attackRange = 8.5
    projectileKind = 'fireball'
    sfxId = 'sfx:spell:harm'
    attackSkillRanks = Math.min(20, Math.max(4, Math.round(level * 0.6)))
    chLo[3] = Math.max(4, Math.round(4 + level * 0.4))
    chHi[3] = Math.max(chLo[3], Math.round(10 + level * 0.7))
    chLo[0] = 0
    chHi[0] = 0
  } else {
    // Unarmed or Natural Monster `Npc.damage` 10-element array:
    // [normLo, normHi, poisLo, poisHi, elecLo, elecHi, fireLo, fireHi, fatLo, fatHi]
    const strBonus = oracleStrengthDamageBonus(strength)
    if (hasNaturalMonsterDmg) {
      for (let c = 0; c < 5; c++) {
        const lo = npcDmg[c * 2] ?? 0
        const hi = npcDmg[c * 2 + 1] ?? 0
        if (c === 0 && hi > 0) {
          chLo[0] = Math.max(1, lo + Math.max(0, Math.trunc(strBonus / 2)))
          chHi[0] = Math.max(chLo[0], hi + Math.max(0, Math.trunc(strBonus / 2)))
        } else {
          chLo[c] = Math.max(0, lo)
          chHi[c] = Math.max(chLo[c], hi)
        }
      }
      if (chHi[0] === 0 && chHi[1] === 0 && chHi[2] === 0 && chHi[3] === 0) {
        chLo[0] = 1
        chHi[0] = 3
      }
    } else {
      chLo[0] = Math.max(1, 1 + strBonus)
      chHi[0] = Math.max(chLo[0], 3 + strBonus)
      chLo[4] = 1
      chHi[4] = 4
    }
    // Ghidra 0x004C5EB0 `forcedMelee`: natural unarmed monsters use `20` capped by `MAX_SKILL_BY_DX[DX - 1]`
    const packedMelee = decodePackedSkillRanks20(basicSkills[2], dexterity)
    attackSkillRanks =
      packedMelee > 0
        ? packedMelee
        : hasNaturalMonsterDmg
          ? (MAX_SKILL_BY_DX[Math.max(1, Math.min(20, dexterity)) - 1] ?? 11)
          : Math.min(20, Math.max(1, Math.round(level * 0.5)))
  }

  const attackEffectiveness = oracleMeleeEffectiveness(attackSkillRanks, dexterity, intelligence)
  const effectiveSpeed = Math.max(1, dexterity + (dexterity >= 20 ? 5 : 0) + Math.round(stats?.speed ?? 0))
  const raceStr = String(stats?.race ?? '').toLowerCase()
  const fearless =
    hasFlag(critter?.flags, 'Undead') ||
    hasFlag(npc?.flags, 'NoFlee') ||
    willpower >= 18 ||
    raceStr === 'undead' ||
    raceStr === 'monster' && resistance.poison >= 100 ||
    /zombie|skeleton|ghoul|golem|automaton|arachnid|elemental|demon|kerghan/i.test(fallbackName)

  const rawExpWorth = npc?.expWorth ?? proto?.npc?.expWorth ?? 0
  const killXp =
    typeof rawExpWorth === 'number' && rawExpWorth > 0
      ? rawExpWorth
      : computeOracleCritterKillXp(level, getLoadedArchiveLoreSync().critterXpByLevel)

  return {
    fromOamodPrototype: hasOamodStats,
    prototypeId: pid,
    maxHp,
    initialHp,
    level,
    strength,
    dexterity,
    constitution,
    intelligence,
    perception,
    willpower,
    aptitude,
    armorClass,
    resistance,
    dodgeRanks,
    attackSkillRanks,
    attackEffectiveness,
    killXp,
    profile: {
      role,
      attackRange,
      projectileKind,
      sfxId,
      speed: effectiveSpeed,
      perception,
      fearless,
    },
    channelLower: chLo,
    channelUpper: chHi,
  }
}

/**
 * Rolls multi-channel `.oamod` attack damage (`[normal, poison, electrical, fire]`)
 * resisted per channel against the target's 5-channel resistance profile (`0x4B6860`).
 */
export function rollOamodMultiChannelDamage(
  channelLower: readonly [number, number, number, number, number],
  channelUpper: readonly [number, number, number, number, number],
  targetResistance?: OracleResistanceProfile | null,
  fallbackNormalDr = 0,
): { readonly rawTotal: number; readonly finalDamage: number; readonly fatigueDamage: number } {
  const res = {
    normal: targetResistance?.normal ?? targetResistance?.damage ?? fallbackNormalDr,
    poison: targetResistance?.poison ?? 0,
    electrical: targetResistance?.electrical ?? 0,
    fire: targetResistance?.fire ?? 0,
  }
  const chRes = [res.normal, res.poison, res.electrical, res.fire] as const
  let rawTotal = 0
  let finalDamage = 0
  for (let i = 0; i < 4; i++) {
    const lo = Math.max(0, channelLower[i] ?? 0)
    const hi = Math.max(lo, channelUpper[i] ?? 0)
    if (hi <= 0) continue
    const rolled = lo + Math.floor(Math.random() * (hi - lo + 1))
    rawTotal += rolled
    finalDamage += oracleResistedDamage(rolled, chRes[i]!, false)
  }
  const fLo = Math.max(0, channelLower[4] ?? 0)
  const fHi = Math.max(fLo, channelUpper[4] ?? 0)
  const rawFat = fHi > 0 ? fLo + Math.floor(Math.random() * (fHi - fLo + 1)) : 0
  const fatigueDamage = rawFat > 0 ? oracleResistedDamage(rawFat, res.normal, true) : 0
  return {
    rawTotal: Math.max(1, rawTotal),
    finalDamage: rawTotal > 0 ? Math.max(1, finalDamage) : 0,
    fatigueDamage,
  }
}

/**
 * Formats an authentic `.oamod` examine / tooltip summary for any Weapon, Armor,
 * Shield, Accessory, Ammo, Scroll, or Item in the backpack, paperdoll, loot, or barter grid.
 */
export function formatOamodItemExamineSummary(
  b: AuthoritativeGuiBridge,
  query: {
    readonly id?: string | null
    readonly label?: string | null
    readonly prototypeId?: number
    readonly quantity?: number
  },
  options?: {
    readonly wearerAptitude?: number
    readonly condition?: { readonly condition: number; readonly maxCondition: number } | null
    readonly priceLabel?: string
  },
): { readonly statsLine: string; readonly tooltip: string } {
  const label = (query.label ?? 'Item').trim()
  if (/^unidentified\b/i.test(label)) {
    const unidLine = 'Unidentified Magick Item (Visit a Wise Woman or cast Divination to identify)'
    return { statsLine: unidLine, tooltip: `${label} — ${unidLine}` }
  }
  const apt = options?.wearerAptitude ?? 0
  const hit = lookupPrototypeForItem(b, query)
  const itemStats = resolveOamodItemCombatStats(b, query, apt)
  const parts: string[] = []

  if (hit?.proto.weapon) {
    const wp = resolveOamodWeaponCombatProfile(b, query, apt)
    const [nLo, pLo, eLo, fLo, ftLo] = wp.channelLower
    const [nHi, pHi, eHi, fHi, ftHi] = wp.channelUpper
    const dmgSegments: string[] = []
    if (nHi > 0 || (pHi === 0 && eHi === 0 && fHi === 0)) dmgSegments.push(`${nLo}-${nHi}`)
    if (fHi > 0) dmgSegments.push(`+${fLo}-${fHi} Fire`)
    if (eHi > 0) dmgSegments.push(`+${eLo}-${eHi} Elec`)
    if (pHi > 0) dmgSegments.push(`+${pLo}-${pHi} Pois`)
    parts.push(`Dmg ${dmgSegments.join(' ')}`)
    if (ftHi > 0) parts.push(`FT ${ftLo}-${ftHi}`)
    parts.push(`Spd ${wp.weaponSpeed} (${wp.apCost} AP)`)
    if (wp.rangedKind !== null || wp.maxRangeTiles >= 3) parts.push(`Rng ${Math.round(wp.maxRangeTiles)}`)
    if (wp.minStrength > 1) parts.push(`MSR ${wp.minStrength}`)
    if (wp.twoHanded) parts.push('2H')
  } else if (itemStats && itemStats.acAdj !== null) {
    parts.push(`AC ${itemStats.acAdj >= 0 ? `+${itemStats.acAdj}` : itemStats.acAdj}`)
    const r = itemStats.resistanceAdj
    if (r.normal !== 0) parts.push(`DR ${r.normal > 0 ? `+${r.normal}` : r.normal}%`)
    if (r.fire !== 0) parts.push(`FR ${r.fire > 0 ? `+${r.fire}` : r.fire}%`)
    if (r.electrical !== 0) parts.push(`ER ${r.electrical > 0 ? `+${r.electrical}` : r.electrical}%`)
    if (r.poison !== 0) parts.push(`PR ${r.poison > 0 ? `+${r.poison}` : r.poison}%`)
    if (r.magic !== 0) parts.push(`MR ${r.magic > 0 ? `+${r.magic}` : r.magic}%`)
    if (itemStats.unarmedBonusDamage > 0) parts.push(`Unarmed +${itemStats.unarmedBonusDamage}`)
    if (itemStats.armorBodySize && itemStats.armorBodySize !== 'medium') {
      parts.push(itemStats.armorBodySize === 'small' ? 'Small' : 'Large')
    }
  }

  if (options?.condition) {
    const c = options.condition
    parts.push(`HP ${c.condition}/${c.maxCondition}${c.condition <= 0 ? ' [BROKEN]' : ''}`)
  }
  if (itemStats?.weight !== null && itemStats?.weight !== undefined && itemStats.weight > 0) {
    parts.push(`Wt ${itemStats.weight}`)
  }
  if (options?.priceLabel) {
    parts.push(options.priceLabel)
  } else if (itemStats?.worth !== null && itemStats?.worth !== undefined && itemStats.worth > 0) {
    parts.push(`Value ${itemStats.worth}g`)
  }
  if (itemStats && itemStats.complexity !== 0) {
    parts.push(
      itemStats.complexity > 0 ? `Magick (${itemStats.complexity}%)` : `Tech (${Math.abs(itemStats.complexity)}%)`,
    )
  }

  const statsLine = parts.join(' · ')
  const qtyLabel = (query.quantity ?? 1) > 1 ? ` (×${query.quantity})` : ''
  const tooltip = statsLine ? `${label}${qtyLabel} — ${statsLine}` : `${label}${qtyLabel}`
  return { statsLine, tooltip }
}
