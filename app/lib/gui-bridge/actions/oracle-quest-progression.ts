// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle + Ghidra (`Arcanum.exe 1.0.7.4`) Quest State Machine, Level-Scaled Quest XP,
 * Quest/Dialogue Alignment & Follower Moral Departure, Dynamic `The Tarantian` Broadsheet,
 * Overland Random Encounter Rolls, and Multi-Ending Epilogue Assembly.
 *
 * Verified against:
 *  - `FUN_004c4d20` (`quest_state_set`): 7-state lifecycle (`0=unknown, 1=mentioned, 2=accepted,
 *    3=achieved, 4=completed, 5=completed-other, 6=botched`), terminal guard preventing
 *    downgrade/re-award (`cur != 4 && cur != 5 && cur != 6 && cur < next`), XP award ONLY on `next == 4`
 *    via `FUN_004c53c0` (`mes/ExperienceQuest.mes`).
 *  - `FUN_004c4e60` (`quest_apply_to_critter`): `0x100` botched flag on state `6`, `stat_alignment` (`0x13`)
 *    signed adjustment clamped `[-1000, +1000]` (`[-100, +100]` UI display scale), quest-giver reaction
 *    floor (`41` on accept if `<= 40`) and `+10` reaction bonus on completion (`next == 4`).
 *  - `GameQuestLog.json` & `GameQuestLogDumb.json` (`Intelligence <= 4` dumb-dialogue quest log entries).
 */

import {
  getActiveModdableRules,
  rollModdableOverlandEncounter,
  type ModdableOverlandEncounterRecord,
  type ModdableQuestRecord,
} from '@openarcanum/agate/moddable-rules'
import type { ActiveOverlandEncounter } from '../types'

export type OracleQuestStatusKind = 'unknown' | 'mentioned' | 'accepted' | 'achieved' | 'completed' | 'botched'

export type OracleQuestCatalogMeta = ModdableQuestRecord

/**
 * Live proxy view over `data/rules/quest_xp.json` + active mod `rules/quest_xp.json`
 * (zero hardcoded XP numbers in TypeScript).
 */
export const ORACLE_EXPERIENCE_QUEST_BY_LEVEL: Readonly<Record<number, number>> = new Proxy(
  {} as Readonly<Record<number, number>>,
  {
    get(_target, prop) {
      const live = getActiveModdableRules().questXp.xpByLevel
      return Reflect.get(live, prop, live)
    },
    has(_target, prop) {
      return Reflect.has(getActiveModdableRules().questXp.xpByLevel, prop)
    },
    ownKeys() {
      return Reflect.ownKeys(getActiveModdableRules().questXp.xpByLevel)
    },
    getOwnPropertyDescriptor(_target, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(getActiveModdableRules().questXp.xpByLevel, prop)
      return desc ? { ...desc, configurable: true, writable: true } : undefined
    },
  },
)

/**
 * Live proxy view over `data/rules/quests.json` + active mod `db-overrides/quests/<id>.json`
 * (zero hardcoded quest records in TypeScript).
 */
export const ORACLE_QUEST_CATALOG: Readonly<Record<number, OracleQuestCatalogMeta>> = new Proxy(
  {} as Readonly<Record<number, OracleQuestCatalogMeta>>,
  {
    get(_target, prop) {
      const live = getActiveModdableRules().questsById
      return Reflect.get(live, prop, live)
    },
    has(_target, prop) {
      return Reflect.has(getActiveModdableRules().questsById, prop)
    },
    ownKeys() {
      return Reflect.ownKeys(getActiveModdableRules().questsById)
    },
    getOwnPropertyDescriptor(_target, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(getActiveModdableRules().questsById, prop)
      return desc ? { ...desc, configurable: true, writable: true } : undefined
    },
  },
)

/** Maps raw `Arcanum.exe` quest state integers (`0..6` or `0x100` botched bit) to canonical UI status. */
export function mapOracleQuestNumericState(rawState: number): OracleQuestStatusKind {
  if (!Number.isFinite(rawState) || rawState <= 0) return 'unknown'
  if ((rawState & 0x100) !== 0 || rawState >= 6) return 'botched'
  if (rawState === 4 || rawState === 5) return 'completed'
  if (rawState === 3) return 'achieved'
  if (rawState === 2) return 'accepted'
  return 'mentioned'
}

/** Looks up level-scaled quest XP from `ExperienceQuest.json` (with verbatim retail fallback). */
export function lookupOracleQuestXpForLevel(
  level: number,
  archiveQuestXpByLevel?: Readonly<Record<number, number>>,
): number {
  const clamped = Math.max(1, Math.min(50, Math.round(level || 1)))
  const fromArchive = archiveQuestXpByLevel?.[clamped]
  if (typeof fromArchive === 'number' && Number.isFinite(fromArchive) && fromArchive > 0) {
    return Math.trunc(fromArchive)
  }
  return ORACLE_EXPERIENCE_QUEST_BY_LEVEL[clamped] ?? 1000
}

/** Extracts a concise, human-readable quest title when only raw `GameQuestLog.json` prose is available. */
export function summarizeOracleQuestProseTitle(questId: number, prose: string | null | undefined): string {
  const trimmed = (prose ?? '').trim()
  if (!trimmed) return `Quest #${questId}`
  const firstSentence = trimmed.split(/(?<=[.!?])\s+/)[0] ?? trimmed
  if (firstSentence.length <= 62) return firstSentence.replace(/[.]+$/, '')
  return `${firstSentence.slice(0, 59).trimEnd()}...`
}

/** Resolves human-readable quest title & log body, honoring `Intelligence <= 4` dumb quest logs! */
export function resolveOracleQuestDisplay(input: {
  readonly questId: number | string
  readonly rawNumericState?: number
  readonly rawStatus?: string
  readonly heroIntelligence?: number
  readonly normalProse?: string | null
  readonly dumbProse?: string | null
}): {
  readonly questId: number | null
  readonly title: string
  readonly text: string
  readonly status: OracleQuestStatusKind
  readonly isDumbLog: boolean
} {
  const rawKey = String(input.questId).trim()
  const idMatch = /^(?:quest-)?(\d+)$/i.exec(rawKey)
  const qNum = idMatch ? Number(idMatch[1]) : null
  const intel = input.heroIntelligence ?? 8
  const useDumb = intel <= 4
  const meta = qNum !== null ? ORACLE_QUEST_CATALOG[qNum] : undefined

  const chosenProse =
    useDumb && input.dumbProse && input.dumbProse.trim().length > 0
      ? input.dumbProse.trim()
      : (input.normalProse ?? '').trim()
  const isDumbLog = Boolean(useDumb && ((input.dumbProse && input.dumbProse.trim().length > 0) || meta?.dumbTitle))

  let title: string
  if (meta) {
    title = useDumb && meta.dumbTitle ? meta.dumbTitle : meta.title
  } else if (qNum !== null) {
    title = summarizeOracleQuestProseTitle(qNum, chosenProse)
  } else {
    title = rawKey
  }

  let status: OracleQuestStatusKind
  if (typeof input.rawNumericState === 'number') {
    status = mapOracleQuestNumericState(input.rawNumericState)
  } else {
    const s = (input.rawStatus ?? 'accepted').toLowerCase()
    status =
      s === 'botched' || s === 'failed'
        ? 'botched'
        : s === 'completed'
          ? 'completed'
          : s === 'achieved'
            ? 'achieved'
            : s === 'mentioned'
              ? 'mentioned'
              : 'accepted'
  }

  return {
    questId: qNum,
    title,
    text: chosenProse,
    status,
    isDumbLog,
  }
}

export interface OracleQuestTransitionInput {
  readonly questId: number
  readonly prevState: number
  readonly nextState: number
  readonly heroLevel?: number
  readonly heroIntelligence?: number
  readonly giverReaction?: number
  readonly archiveQuestXpByLevel?: Readonly<Record<number, number>>
  readonly questProse?: string | null
  readonly dumbQuestProse?: string | null
  readonly forceRedeem?: boolean
}

export interface OracleQuestTransitionResult {
  readonly applied: boolean
  readonly rejectedReason?: 'already-terminal' | 'non-advancing'
  readonly effectiveState: number
  readonly status: OracleQuestStatusKind
  readonly sharedQuestStatus: 'mentioned' | 'accepted' | 'completed' | 'botched'
  readonly title: string
  readonly xpAwarded: number
  readonly alignmentDelta: number
  readonly updatedGiverReaction: number
  readonly storyStateFloor: number | null
  readonly newspaperHeadline: { readonly title: string; readonly body: string; readonly reputation?: string } | null
}

/**
 * Executes `Arcanum.exe` `FUN_004c4d20` + `FUN_004c4e60` quest state transition rules:
 *  - Terminal quests (`4=completed`, `5=completed-other`, `6=botched`, or `>=5`) cannot be downgraded
 *    or re-completed for duplicate XP unless `forceRedeem` is explicitly true.
 *  - State `4` awards `ExperienceQuest.json` XP for the quest's level (never flat 1000 XP!) and applies
 *    the quest's moral alignment adjustment + `+10` giver reaction bonus.
 *  - State `5` / `6` marks the quest `'botched'`, awards `0` XP, and optionally emits a failure headline.
 */
export function resolveOracleQuestTransition(input: OracleQuestTransitionInput): OracleQuestTransitionResult {
  const prev = Math.max(0, Math.trunc(input.prevState || 0))
  const next = Math.max(0, Math.trunc(input.nextState || 0))
  const meta = ORACLE_QUEST_CATALOG[input.questId]
  const display = resolveOracleQuestDisplay({
    questId: input.questId,
    rawNumericState: next,
    heroIntelligence: input.heroIntelligence,
    normalProse: input.questProse,
    dumbProse: input.dumbQuestProse,
  })
  const baseReaction = Math.max(0, Math.min(100, Math.round(input.giverReaction ?? 50)))

  const prevTerminal = prev === 4 || prev === 5 || prev === 6 || (prev & 0x100) !== 0
  if (!input.forceRedeem && prevTerminal) {
    const keptStatus = mapOracleQuestNumericState(prev)
    return {
      applied: false,
      rejectedReason: 'already-terminal',
      effectiveState: prev,
      status: keptStatus,
      sharedQuestStatus: keptStatus === 'achieved' ? 'accepted' : keptStatus === 'unknown' ? 'mentioned' : keptStatus,
      title: display.title,
      xpAwarded: 0,
      alignmentDelta: 0,
      updatedGiverReaction: baseReaction,
      storyStateFloor: null,
      newspaperHeadline: null,
    }
  }
  if (!input.forceRedeem && next <= prev) {
    const keptStatus = mapOracleQuestNumericState(prev)
    return {
      applied: false,
      rejectedReason: 'non-advancing',
      effectiveState: prev,
      status: keptStatus,
      sharedQuestStatus: keptStatus === 'achieved' ? 'accepted' : keptStatus === 'unknown' ? 'mentioned' : keptStatus,
      title: display.title,
      xpAwarded: 0,
      alignmentDelta: 0,
      updatedGiverReaction: baseReaction,
      storyStateFloor: null,
      newspaperHeadline: null,
    }
  }

  const status = mapOracleQuestNumericState(next)
  const questLevel = meta?.level ?? Math.max(1, Math.min(50, Math.round(input.heroLevel ?? 2)))
  const xpAwarded =
    next === 4
      ? typeof meta?.xpOverride === 'number' && meta.xpOverride >= 0
        ? meta.xpOverride
        : lookupOracleQuestXpForLevel(questLevel, input.archiveQuestXpByLevel)
      : 0
  const alignmentDelta = next === 4 ? (meta?.alignmentDelta ?? 0) : 0

  // FUN_004c4e60 lines 60-70: accept raises hostile/cold giver reaction up to reaction floor (default 41); complete adds +10
  let updatedGiverReaction = baseReaction
  const acceptFloor = meta?.giverReactionFloor ?? 41
  const completeBonus = meta?.completionReactionBonus ?? 10
  if (next === 2 && baseReaction < acceptFloor) {
    updatedGiverReaction = acceptFloor
  } else if (next === 4) {
    updatedGiverReaction = Math.max(0, Math.min(100, baseReaction + completeBonus))
  }

  const newspaperHeadline =
    next === 4
      ? (meta?.newspaperHeadline ?? null)
      : status === 'botched' && meta?.botchedHeadline
        ? meta.botchedHeadline
        : null

  return {
    applied: true,
    effectiveState: next,
    status,
    sharedQuestStatus: status === 'achieved' ? 'accepted' : status === 'unknown' ? 'mentioned' : status,
    title: display.title,
    xpAwarded,
    alignmentDelta,
    updatedGiverReaction,
    storyStateFloor: next === 4 && meta?.storyStateFloor !== undefined ? meta.storyStateFloor : null,
    newspaperHeadline,
  }
}

export interface OracleAlignmentShiftResult {
  /** New clamped UI alignment in `[-100, +100]`. */
  readonly alignment: number
  /** Applied delta on `[-100, +100]` scale. */
  readonly appliedDelta: number
  readonly warnings: readonly string[]
  readonly departedFollowers: readonly string[]
}

/**
 * Applies a dialogue (`al +/-N`) or quest alignment shift on the `-100..+100` scale,
 * evaluating follower morality warnings & departures from `data/rules/follower_morality.json`
 * + active mod `db-overrides/follower-morality/*.json`.
 */
export function applyOracleAlignmentShift(input: {
  readonly currentAlignment: number
  readonly rawDelta: number
  readonly isDirectUiScale?: boolean
  readonly recruitedFollowers?: Iterable<string>
  readonly persuasionMaster?: boolean
}): OracleAlignmentShiftResult {
  const before = Math.max(-100, Math.min(100, Math.round(input.currentAlignment || 0)))
  const scaledDelta = input.isDirectUiScale
    ? Math.round(input.rawDelta)
    : Math.abs(input.rawDelta) >= 25
      ? Math.round(input.rawDelta / 10)
      : Math.round(input.rawDelta)
  const after = Math.max(-100, Math.min(100, before + scaledDelta))
  const appliedDelta = after - before

  const warnings: string[] = []
  const departedFollowers: string[] = []
  const moralityRules = getActiveModdableRules().followerMorality

  if (appliedDelta !== 0 && input.recruitedFollowers) {
    for (const follower of input.recruitedFollowers) {
      const lower = follower.toLowerCase()
      const rule = moralityRules.find(r => r.matchTokens.some(tok => lower.includes(tok)))
      if (!rule) continue
      if (rule.ethos === 'good' && appliedDelta < 0) {
        if (after <= rule.departAt && !input.persuasionMaster) {
          departedFollowers.push(follower)
          warnings.push(`${follower}: ${rule.departureLine}`)
        } else if (after <= rule.warnAt && before > rule.warnAt) {
          warnings.push(rule.warningLine)
        }
      } else if (rule.ethos === 'evil' && appliedDelta > 0) {
        if (after >= rule.departAt && !input.persuasionMaster) {
          departedFollowers.push(follower)
          warnings.push(`${follower}: ${rule.departureLine}`)
        } else if (after >= rule.warnAt && before < rule.warnAt) {
          warnings.push(rule.warningLine)
        }
      }
    }
  }

  return {
    alignment: after,
    appliedDelta,
    warnings,
    departedFollowers,
  }
}

/** Builds a reactive multi-page edition of `The Tarantian` reflecting completed & botched quests across Arcanum. */
export function buildReactiveTarantianPages(
  questStates: ReadonlyMap<number, number>,
  storyState: number,
  heroName: string,
): readonly string[] {
  const pages: string[] = []

  // Lead reactive articles from completed / botched quests (newest/highest-tier first)
  const sortedEntries = [...questStates.entries()].sort((a, b) => b[0] - a[0])
  for (const [qId, st] of sortedEntries) {
    const meta = ORACLE_QUEST_CATALOG[qId]
    if (!meta) continue
    const status = mapOracleQuestNumericState(st)
    if (status === 'completed' && meta.newspaperHeadline) {
      pages.push(
        `THE TARANTIAN — SPECIAL DISPATCH\n\n${meta.newspaperHeadline.title}\n\n${meta.newspaperHeadline.body}\n\nWitnesses credit ${heroName} and companions with decisive action in the affair.`,
      )
    } else if (status === 'botched' && meta.botchedHeadline) {
      pages.push(`THE TARANTIAN — REGIONAL DESK\n\n${meta.botchedHeadline.title}\n\n${meta.botchedHeadline.body}`)
    }
  }

  // Always include the iconic IFS Zephyr front-page story + Industrial Council / Caladon dispatches
  pages.push(
    `THE TARANTIAN — LATE EDITION (Jan 2, 1885)\n\nZEPPELIN CRASHES NEAR SHROUDED HILLS!\n\nTragedy struck the maiden voyage of the luxury passenger dirigible I.F.S. Zephyr yesterday afternoon over the Stonewall Range. Constable Owens of Shrouded Hills reports only a single survivor (${heroName}) emerged alive from the burning wreckage.`,
  )
  if (storyState >= 5) {
    pages.push(
      `THE TARANTIAN — METROPOLITAN CHRONICLE\n\nINDUSTRIAL COUNCIL DEBATES STEAM EXPANSION\n\nRepresentatives of Bates Steamworks and the Unified Kingdom Chamber of Commerce convened on Kensington Broadway to expand railway lines linking Tarant, Ashbury, and Black Root.`,
    )
  }
  return pages
}

export interface OverlandRandomEncounterRollInput {
  readonly totalDistanceWorld: number
  readonly totalHours: number
  readonly storyState: number
  readonly heroLevel?: number
  readonly biome?: 'road' | 'plains' | 'forest' | 'mountains'
  readonly timeOfDay?: 'day' | 'night'
  readonly prowlingRanks?: number
  readonly perception?: number
  readonly wearingMolocheanAmulet?: boolean
  readonly equippedPrototypeIds?: readonly number[]
  readonly equippedItemLabels?: readonly string[]
  /** Deterministic `[0, 1)` roll override for reproducible testing. */
  readonly rngValue?: number
}

export interface OverlandRandomEncounterRollResult {
  readonly triggered: boolean
  readonly triggerFraction: number | null
  readonly encounterKind: string
  readonly encounter?: ModdableOverlandEncounterRecord | null
  readonly evadedByStealth: boolean
  readonly chance: number
}

/**
 * Rolls Arcanum overland World Map random encounters from `data/rules/overland_encounters.json`
 * + active mod `db-overrides/encounters/*.json` overrides.
 */
export function rollOracleOverlandEncounter(
  input: OverlandRandomEncounterRollInput,
): OverlandRandomEncounterRollResult {
  const res = rollModdableOverlandEncounter(input)
  return {
    triggered: res.triggered,
    triggerFraction: res.triggerFraction,
    encounterKind: res.encounterKind,
    encounter: res.encounter,
    evadedByStealth: res.evadedByStealth,
    chance: res.chance,
  }
}

/**
 * Builds an `ActiveOverlandEncounter` HUD/runtime ambush specification from the externalized
 * `overland_encounters.json` + mod override registry (eliminating hardcoded encounter switches).
 */
export function buildActiveOverlandEncounterSpec(options: {
  readonly encounterKind: string
  readonly originAreaId: number
  readonly originName: string
  readonly destAreaId: number
  readonly destName: string
  readonly destTile: readonly [number, number]
  readonly midpointW: number
  readonly midpointS: number
  readonly travelHours: number
}): ActiveOverlandEncounter {
  const rules = getActiveModdableRules()
  const record = rules.encountersById[options.encounterKind] ?? rules.encountersById.wolves ?? rules.encountersList[0]
  const enemies = record
    ? record.squad.map(s => (s.countMax > 1 ? `${s.label} ×${s.countMin}` : s.label))
    : ['Wilderness Marauder']
  const topLoot = record?.lootTable[0]
  return {
    id: `enc-${record?.id ?? options.encounterKind}-${Date.now()}`,
    title: record?.title ?? `Overland Ambush (${options.encounterKind})`,
    subtitle: record?.subtitle ?? 'Hostile forces block the trail ahead!',
    kind: record?.id ?? options.encounterKind,
    originAreaId: options.originAreaId,
    originName: options.originName,
    destAreaId: options.destAreaId,
    destName: options.destName,
    destTile: options.destTile,
    midpointW: options.midpointW,
    midpointS: options.midpointS,
    travelHours: Math.max(1, Math.round(options.travelHours)),
    enemies,
    lootDropLabel: topLoot?.label ?? 'Recovered Supplies',
    lootPrototypeId: topLoot?.prototypeId ?? 6001,
  }
}

/** Builds choice-reactive `GameEnd.mes`-style Epilogue slides from actual regional quest outcomes! */
export function buildChoiceReactiveEpilogueSlides(input: {
  readonly endingKind: 'vendigroth-device' | 'kryggirds-falchion' | 'combat' | 'dark-alliance'
  readonly heroName: string
  readonly pcAlignment: number
  readonly questStates: ReadonlyMap<number, number>
  readonly recruitedFollowers: ReadonlySet<string>
}): ReadonlyArray<{ readonly id: string; readonly heading: string; readonly text: string }> {
  const { endingKind, heroName, pcAlignment, questStates, recruitedFollowers } = input
  if (endingKind === 'dark-alliance') {
    return [
      {
        id: 'dark-void-silence',
        heading: 'The Silence of Kerghan',
        text: `Standing beside Kerghan the Terrible, ${heroName} shattered the veil between the Void and Arcanum. Across mountain and sea, steam engines cooled and arcane towers fell forever silent beneath an eternal twilight.`,
      },
    ]
  }

  const qDone = (id: number) => mapOracleQuestNumericState(questStates.get(id) ?? 0) === 'completed'
  const qBotched = (id: number) => mapOracleQuestNumericState(questStates.get(id) ?? 0) === 'botched'
  const hasFollower = (re: RegExp) => [...recruitedFollowers].some(n => re.test(n))

  const slides: { id: string; heading: string; text: string }[] = [
    {
      id: 'arcanum-restored',
      heading: 'The Fate of Arcanum',
      text:
        endingKind === 'vendigroth-device'
          ? `In the heart of the Void, ${heroName} answered Kerghan's two-thousand-year despair with wisdom rather than hatred — activating the Vendigroth Device to sever the First Necromancer peacefully from the wheel of life and seal the rift to Arcanum forever.`
          : endingKind === 'kryggirds-falchion'
            ? `Wielding Kryggird's Falchion in the heart of Kerghan's Castle, ${heroName} severed the First Necromancer's immortal tether and sealed the rift between the Void and Arcanum.`
            : `Upon the obsidian dais of Kerghan's Castle, ${heroName} struck down Kerghan the Terrible in mortal combat, shattering his necrotic dominion and sealing the rift between the Void and Arcanum.`,
    },
  ]

  // Slide 2: Shrouded Hills & Tarant Industrial Destiny
  const shroudedText =
    qDone(1036) && qDone(1037)
      ? 'Freed from banditry and bank raiders, Shrouded Hills prospered into a bustling mining crossroads.'
      : qBotched(1039) || qDone(1039)
        ? 'Without its steam engine, Shrouded Hills remained a quiet pastoral hamlet in the shadow of Bessie Toone’s mine.'
        : 'Shrouded Hills endured at the foot of the Stonewall Range, forever famous as the landing site of the Living One.'
  const tarantText = qDone(1040)
    ? 'In Tarant, the rivalry between Cedric Appleby and Gilbert Bates reshaped Factory Row under the watchful Industrial Council.'
    : 'Under Gilbert Bates’s patronage, Tarant’s steam railways expanded peacefully across the Unified Kingdom.'
  slides.push({
    id: 'shrouded-hills-and-tarant',
    heading: 'Shrouded Hills & The Industrial Metropolis',
    text: `${shroudedText} ${tarantText}`,
  })

  // Slide 3: Kingdoms, Dwarven Clans & Panarii Reform
  const restoredLoghaire = qDone(1058) || hasFollower(/loghaire/i)
  const dernholmText = qDone(1000)
    ? 'With Black Root’s taxes restored, King Praetor stabilized Dernholm’s treasury and mended old wounds in Cumbria.'
    : qDone(1002)
      ? 'Following Prince Farad’s assassination, bitter suspicion lingered between Caladon and Dernholm for a generation.'
      : 'Across Cumbria and Caladon, merchants and mages cautiously navigated the dawn of the modern age.'
  slides.push({
    id: 'kingdoms-and-clans',
    heading: 'Cumbria, Caladon & The Dwarven Clans',
    text: `${restoredLoghaire ? 'King Loghaire Thunder Stone returned to his throne in the Wheel Clan, welcoming home the liberated dwarves of the Black Mountain Clan and forging an enduring treaty with Tarant.' : 'Freed from their enslavement in the Void, the survivors of the Black Mountain Clan returned to the Stonewall Range.'} ${dernholmText}${qDone(1026) ? " In Caladon, Saint Mannox's recovered journal exposed K'an Hua's betrayal and reformed the Panarii faith in truth." : ''}`,
  })

  // Slide 4: Companions & Personal Legacy
  const companionSentences: string[] = []
  if (hasFollower(/arronax/i)) {
    companionSentences.push(
      'Redeemed at last, Arronax returned from his two-millennia exile to rebuild the scarred wastes of Vendigroth in quiet penance.',
    )
  }
  if (hasFollower(/torian/i)) {
    companionSentences.push(
      'Restored to mortal flesh, Torian Kel reclaimed his ancestral blade and founded a vigilant watch over the ancient temples of the Derian-Ka.',
    )
  }
  if (hasFollower(/gorgoth|kraka|bane/i)) {
    companionSentences.push(
      'Released from the Void alongside the Living One, the ancient exiles carved new legends across the wild frontiers of Arcanum.',
    )
  }
  if (hasFollower(/raven/i)) {
    companionSentences.push(
      'Princess Raven ascended beside the Silver Lady in Qintarra, healing the rift between forest and city.',
    )
  }
  if (hasFollower(/magnus/i)) {
    companionSentences.push(
      'Magnus Shalefist reclaimed his lost clan heritage, teaching ancient dwarven smithcraft to a new generation.',
    )
  }
  if (hasFollower(/virgil/i)) {
    companionSentences.push(
      'And faithful Virgil walked once more under open skies beside the friend whose journey had begun in the burning wreckage of the I.F.S. Zephyr.',
    )
  }
  const ethosCoda =
    pcAlignment >= 35
      ? `Remembered across the continent as a paragon of compassion (Alignment +${pcAlignment}), ${heroName}'s name became a blessing spoken around hearths for centuries.`
      : pcAlignment <= -35
        ? `Feared across the continent for ruthless resolve (Alignment ${pcAlignment}), ${heroName}'s legend lingered in whispered awe from Tarant to Ashbury.`
        : `Walking the balance between magick and steam, ${heroName} passed quietly from history into timeless legend.`
  companionSentences.push(ethosCoda)

  slides.push({
    id: 'companions-of-the-living-one',
    heading: 'Companions & Legacy of the Living One',
    text: companionSentences.join(' '),
  })

  return slides
}
