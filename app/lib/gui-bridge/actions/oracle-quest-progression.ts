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

export type OracleQuestStatusKind = 'unknown' | 'mentioned' | 'accepted' | 'achieved' | 'completed' | 'botched'

export interface OracleQuestCatalogMeta {
  readonly questId: number
  readonly title: string
  readonly dumbTitle?: string
  readonly level: number
  /** Alignment shift on the -100..+100 UI scale when completed (`state === 4`). */
  readonly alignmentDelta: number
  readonly storyStateFloor?: number
  readonly newspaperHeadline?: {
    readonly title: string
    readonly body: string
    readonly reputation?: string
  }
  readonly botchedHeadline?: {
    readonly title: string
    readonly body: string
  }
}

/** Verbatim `mes/ExperienceQuest.json` level -> XP table (levels 1..50). */
export const ORACLE_EXPERIENCE_QUEST_BY_LEVEL: Readonly<Record<number, number>> = Object.freeze({
  1: 800,
  2: 1000,
  3: 1200,
  4: 1500,
  5: 1700,
  6: 2000,
  7: 2200,
  8: 2500,
  9: 2800,
  10: 3100,
  11: 3300,
  12: 3600,
  13: 3900,
  14: 4300,
  15: 4600,
  16: 4900,
  17: 5300,
  18: 5600,
  19: 6000,
  20: 6400,
  21: 6800,
  22: 7200,
  23: 7600,
  24: 8000,
  25: 8500,
  26: 9000,
  27: 9400,
  28: 9900,
  29: 10400,
  30: 10900,
  31: 11400,
  32: 12000,
  33: 12600,
  34: 13200,
  35: 13800,
  36: 14500,
  37: 15200,
  38: 15900,
  39: 16600,
  40: 17400,
  41: 18200,
  42: 19000,
  43: 19800,
  44: 20700,
  45: 21600,
  46: 22500,
  47: 23400,
  48: 24300,
  49: 25300,
  50: 26300,
})

/** Canonical Arcanum 1.0.7.4 main-arc & regional quest metadata (`rules/gamequest.mes` + `gamenewspaper.mes`). */
export const ORACLE_QUEST_CATALOG: Readonly<Record<number, OracleQuestCatalogMeta>> = Object.freeze({
  1: {
    questId: 1,
    title: "Mrs. Randolph's Lost Tome",
    dumbTitle: 'Find Old Book in Cave',
    level: 2,
    alignmentDelta: 2,
  },
  1000: {
    questId: 1000,
    title: 'Collect Black Root Taxes for King Praetor',
    dumbTitle: 'Get Gold Box for Sad King',
    level: 10,
    alignmentDelta: 3,
    newspaperHeadline: {
      title: 'BLACK ROOT REMITS ROYAL TAXES TO DERNHOLM',
      body: 'After months of bitter commercial dispute, Mayor-appointed envoys delivered the overdue royal tax chest to King Praetor at Dernholm Keep, averting armed intervention along the Cattan border.',
    },
  },
  1001: {
    questId: 1001,
    title: "Locate Princess Aria for King Praetor",
    level: 14,
    alignmentDelta: 5,
  },
  1002: {
    questId: 1002,
    title: 'Assassinate Prince Auguste Farad',
    level: 18,
    alignmentDelta: -25,
    newspaperHeadline: {
      title: 'CALADON MOURNS ASSASSINATED PRINCE FARAD',
      body: 'Bells tolled across Caladon today following a brazen attack inside the Royal Palace. Authorities suspect foreign agents in the tragedy.',
    },
  },
  1003: {
    questId: 1003,
    title: "Gladys's Family Heirloom Ring",
    level: 6,
    alignmentDelta: 3,
  },
  1004: {
    questId: 1004,
    title: 'Bow Mastery: The Bow of Ecclesiastes',
    level: 16,
    alignmentDelta: 2,
  },
  1005: {
    questId: 1005,
    title: 'Recover the Mayor of Black Root’s Ceremonial Dagger',
    dumbTitle: 'Get Shiny Knife Back from Thieves',
    level: 9,
    alignmentDelta: 4,
  },
  1010: {
    questId: 1010,
    title: 'Discover the Origins of the Strange Ring',
    dumbTitle: 'Find Boy From Pretty Ring',
    level: 3,
    alignmentDelta: 2,
    storyStateFloor: 1,
  },
  1011: {
    questId: 1011,
    title: 'Investigate P. Schuyler & Sons in Tarant',
    dumbTitle: 'Talk to Dead-Dirt Men About Ring',
    level: 6,
    alignmentDelta: 2,
    storyStateFloor: 2,
  },
  1012: {
    questId: 1012,
    title: 'Present the Strange Ring to Gilbert Bates',
    dumbTitle: 'Ask Rich Steam Man About Ring',
    level: 7,
    alignmentDelta: 3,
    storyStateFloor: 3,
  },
  1013: {
    questId: 1013,
    title: 'Search the Black Mountain Clan Mines for Bates',
    dumbTitle: 'Look in Dark Dwarf Cave',
    level: 11,
    alignmentDelta: 5,
    storyStateFloor: 5,
    newspaperHeadline: {
      title: 'BATES ESTATE WELCOMES DISTINGUISHED EXPLORER',
      body: 'Industrialist Gilbert Bates hosted a private audience at his Kensington Park estate following reports of an expedition returning from the sealed Black Mountain peaks.',
    },
  },
  1014: {
    questId: 1014,
    title: 'Uncover the Fate of the Black Mountain Clan',
    level: 11,
    alignmentDelta: -8,
  },
  1015: {
    questId: 1015,
    title: 'Seek the Black Mountain Clan on the Isle of Despair',
    level: 14,
    alignmentDelta: 3,
    storyStateFloor: 7,
  },
  1016: {
    questId: 1016,
    title: 'Learn What Befell the Black Mountain Clan',
    level: 15,
    alignmentDelta: 4,
    storyStateFloor: 8,
  },
  1017: {
    questId: 1017,
    title: 'Gain Entry to the Wheel Clan',
    level: 16,
    alignmentDelta: 4,
    storyStateFloor: 9,
  },
  1018: {
    questId: 1018,
    title: 'Find the Hidden Elven City of Qintarra',
    level: 18,
    alignmentDelta: 5,
    storyStateFloor: 11,
  },
  1019: {
    questId: 1019,
    title: "Resolve the Dispute at Falcon's Ache",
    level: 18,
    alignmentDelta: 6,
  },
  1020: {
    questId: 1020,
    title: "Infiltrate T'sen-Ang, City of the Dark Elves",
    level: 21,
    alignmentDelta: 2,
    storyStateFloor: 13,
  },
  1021: {
    questId: 1021,
    title: 'Trace Renford A. Terwilliger in Tarant',
    level: 19,
    alignmentDelta: 2,
  },
  1022: {
    questId: 1022,
    title: "Locate 'Horror Among the Dark Elves'",
    level: 20,
    alignmentDelta: 2,
  },
  1026: {
    questId: 1026,
    title: "Uncover the Truth of Saint Mannox's Tomb in Caladon",
    level: 23,
    alignmentDelta: 6,
    storyStateFloor: 16,
    newspaperHeadline: {
      title: 'ANCIENT PANARII RELICS UNEARTHED IN CALADON',
      body: 'Scholars of the Panarii First Temple convened an emergency synod in Caladon after long-lost writings attributed to Saint Mannox surfaced beneath the cathedral catacombs.',
    },
  },
  1027: {
    questId: 1027,
    title: 'Confront Archpriest K’an Hua and Seek Nasrudin on Thanatos',
    level: 25,
    alignmentDelta: 6,
    storyStateFloor: 18,
  },
  1028: {
    questId: 1028,
    title: 'Recover the Vendigroth Device from the Vendigroth Wastes',
    dumbTitle: 'Find Big Metal Drum in Sand Ruin',
    level: 28,
    alignmentDelta: 8,
    storyStateFloor: 20,
    newspaperHeadline: {
      title: 'EXPEDITION RETURNS FROM THE VENDIGROTH WASTES',
      body: 'Caravan masters in Dernholm and Tarant report that a lone company crossed the forbidden northern wastes and emerged bearing relics predating the Age of Legends.',
    },
  },
  1029: {
    questId: 1029,
    title: 'Enter the Void from the Ring of Brodgar',
    level: 29,
    alignmentDelta: 4,
    storyStateFloor: 21,
  },
  1030: {
    questId: 1030,
    title: 'Defeat Kerghan the Terrible in the Void',
    dumbTitle: 'Stop Bad Ghost Man in Sky Place',
    level: 34,
    alignmentDelta: 20,
    storyStateFloor: 24,
    newspaperHeadline: {
      title: 'STRANGE AURORA OVER RING OF BRODGAR SUBSIDES',
      body: 'Astronomers at Tarant University report that the violent atmospheric disturbances observed over the Roseborough stones vanished at dawn, ushering clear skies across the continent.',
      reputation: 'Savior of Arcanum',
    },
  },
  1031: {
    questId: 1031,
    title: 'Join Kerghan’s Crusade Against the Living',
    level: 30,
    alignmentDelta: -80,
    storyStateFloor: 24,
  },
  1036: {
    questId: 1036,
    title: 'Clear the Bridge Thieves in Shrouded Hills',
    dumbTitle: 'Smash Mean Bridge Ogre & Man',
    level: 2,
    alignmentDelta: 5,
    newspaperHeadline: {
      title: 'SHROUDED HILLS BRIDGE REOPENED TO COMMERCE',
      body: 'Constable Owens confirmed that Lukan the Witless and his extortionist gang no longer control the brass-mine crossing in Shrouded Hills.',
      reputation: 'Hero of Shrouded Hills',
    },
    botchedHeadline: {
      title: 'BANDITS TIGHTEN GRIP ON SHROUDED HILLS CROSSING',
      body: 'Merchants bound for Tarant complain of brazen highway extortion at the Shrouded Hills stone bridge.',
    },
  },
  1037: {
    questId: 1037,
    title: 'Defend Doc Roberts and the Shrouded Hills Bank',
    level: 3,
    alignmentDelta: 8,
    newspaperHeadline: {
      title: 'BOWEN GANG FOILED IN SHROUDED HILLS BANK HEIST',
      body: 'Physician-deputy Doc Roberts and a passing adventurer repelled an armed robbery at the Bank of Shrouded Hills.',
      reputation: 'Defender of Shrouded Hills',
    },
  },
  1038: {
    questId: 1038,
    title: 'Repair the Shrouded Hills Steam Engine for Jongle Dunne',
    level: 2,
    alignmentDelta: 3,
  },
  1039: {
    questId: 1039,
    title: 'Destroy the Shrouded Hills Steam Engine for Jongle Dunne',
    level: 2,
    alignmentDelta: 2,
    botchedHeadline: {
      title: 'SABOTAGE DESTROYS SHROUDED HILLS STEAM PUMP',
      body: 'Townsfolk in Shrouded Hills were left without steam power after an explosion wrecked the Bessie Toone mine engine.',
    },
  },
  1040: {
    questId: 1040,
    title: 'Sabotage Bates’s Steam Engine Factory for Cedric Appleby',
    level: 8,
    alignmentDelta: -10,
    newspaperHeadline: {
      title: 'SABOTAGE SUSPECTED AT BATES STEAM FACTORY',
      body: 'Guards doubled patrols along Factory Row in Tarant after an intruder targeted the main boiler assembly.',
    },
  },
  1051: {
    questId: 1051,
    title: 'Journey to Nasrudin’s Resting Place on Thanatos',
    level: 26,
    alignmentDelta: 6,
    storyStateFloor: 19,
  },
  1053: {
    questId: 1053,
    title: 'Retrieve Kryggird’s Falchion from the Bangellian Deeps',
    level: 27,
    alignmentDelta: 5,
  },
  1057: {
    questId: 1057,
    title: 'Free Arronax from the Warven’s Crystal Bond',
    level: 30,
    alignmentDelta: 8,
  },
  1058: {
    questId: 1058,
    title: 'Persuade King Loghaire Thunder Stone to Resume His Throne',
    level: 19,
    alignmentDelta: 12,
    newspaperHeadline: {
      title: 'KING LOGHAIRE RETURNS TO THE WHEEL CLAN THRONE',
      body: 'Dwarven emissaries announced that King Loghaire Thunder Stone has ended his self-imposed exile beneath Stonewall Mountain.',
      reputation: 'Friend of the Wheel Clan',
    },
  },
  1111: {
    questId: 1111,
    title: 'Find and Redeem Arronax in the Void',
    level: 30,
    alignmentDelta: 10,
    storyStateFloor: 22,
  },
  1139: {
    questId: 1139,
    title: 'Commune with Pelojian’s Spirit in Tulla',
    level: 24,
    alignmentDelta: 5,
  },
})

/** Maps raw `Arcanum.exe` quest state integers (`0..6` or `0x100` botched bit) to canonical UI status. */
export function mapOracleQuestNumericState(rawState: number): OracleQuestStatusKind {
  if (!Number.isFinite(rawState) || rawState <= 0) return 'unknown'
  if ((rawState & 0x100) !== 0 || rawState >= 5) return 'botched'
  if (rawState === 4) return 'completed'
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
  const xpAwarded = next === 4 ? lookupOracleQuestXpForLevel(questLevel, input.archiveQuestXpByLevel) : 0
  const alignmentDelta = next === 4 ? (meta?.alignmentDelta ?? 0) : 0

  // FUN_004c4e60 lines 60-70: accept raises hostile/cold giver reaction up to 41; complete adds +10
  let updatedGiverReaction = baseReaction
  if (next === 2 && baseReaction <= 40) {
    updatedGiverReaction = 41
  } else if (next === 4) {
    updatedGiverReaction = Math.min(100, baseReaction + 10)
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

interface FollowerMoralThreshold {
  readonly pattern: RegExp
  readonly ethos: 'good' | 'evil'
  /** Warns when alignment crosses this threshold; departs when crossing `departAt`. */
  readonly warnAt: number
  readonly departAt: number
  readonly warningLine: string
  readonly departureLine: string
}

const FOLLOWER_MORAL_THRESHOLDS: readonly FollowerMoralThreshold[] = [
  {
    pattern: /raven/i,
    ethos: 'good',
    warnAt: -15,
    departAt: -40,
    warningLine: 'Raven: "Your cruelty troubles my spirit. Do not walk further into darkness."',
    departureLine: 'Raven refuses to abide your evil deeds any longer and departs for Qintarra!',
  },
  {
    pattern: /magnus/i,
    ethos: 'good',
    warnAt: -15,
    departAt: -35,
    warningLine: 'Magnus: "Bah! My clan’s honor won’t stomach much more of this villainy!"',
    departureLine: 'Magnus spits on the ground in disgust at your dishonor and leaves your party!',
  },
  {
    pattern: /loghaire/i,
    ethos: 'good',
    warnAt: -20,
    departAt: -45,
    warningLine: 'Loghaire Thunder Stone: "A true leader does not slaughter the innocent."',
    departureLine: 'King Loghaire Thunder Stone withdraws his axe from your service and returns to the Wheel Clan!',
  },
  {
    pattern: /dante|sebastian|jormund/i,
    ethos: 'good',
    warnAt: -25,
    departAt: -55,
    warningLine: 'Your companion frowns deeply at the dark turn your conscience has taken.',
    departureLine: 'Disgusted by your ruthless alignment, your good-aligned companion leaves your party!',
  },
  {
    pattern: /geoffrey|torian|z'an|zan|gorgoth|bane/i,
    ethos: 'evil',
    warnAt: 40,
    departAt: 75,
    warningLine: 'Your dark-aligned follower sneers at your tiresome charity and saintly posturing.',
    departureLine: 'Sickened by your righteous alignment, your evil-aligned companion abandons your party!',
  },
]

export interface OracleAlignmentShiftResult {
  /** New clamped UI alignment in `[-100, +100]`. */
  readonly alignment: number
  /** Applied delta on `[-100, +100]` scale. */
  readonly appliedDelta: number
  readonly warnings: readonly string[]
  readonly departedFollowers: readonly string[]
}

/**
 * Applies a dialogue (`al +/-N`) or quest alignment shift on the `-100..+100` scale.
 * Note: Retail `.dlg` `al` opcodes use tenths when `|rawDelta| >= 25` (e.g. `al -50` => `-5`, `al -200` => `-20`)
 * unless `isDirectUiScale` is true. Persuasion Master (`persuasionMaster: true`) suppresses moral departures!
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

  if (appliedDelta !== 0 && input.recruitedFollowers) {
    for (const follower of input.recruitedFollowers) {
      const rule = FOLLOWER_MORAL_THRESHOLDS.find(r => r.pattern.test(follower))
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
  readonly prowlingRanks?: number
  readonly perception?: number
  readonly wearingMolocheanAmulet?: boolean
  /** Deterministic `[0, 1)` roll override for reproducible testing. */
  readonly rngValue?: number
}

export interface OverlandRandomEncounterRollResult {
  readonly triggered: boolean
  readonly triggerFraction: number | null
  readonly encounterKind: 'molochean' | 'orcs' | 'wolves'
  readonly evadedByStealth: boolean
  readonly chance: number
}

/**
 * Rolls Arcanum overland World Map random encounters based on trek distance, Story State,
 * Molochean Hand disguise, and Prowling / Perception scouting mitigation.
 */
export function rollOracleOverlandEncounter(
  input: OverlandRandomEncounterRollInput,
): OverlandRandomEncounterRollResult {
  // Very short local hops (< 45 world units / < 4 hours) stay safe
  if (input.totalDistanceWorld < 45 || input.totalHours < 4) {
    return {
      triggered: false,
      triggerFraction: null,
      encounterKind: 'wolves',
      evadedByStealth: false,
      chance: 0,
    }
  }

  const molocheanHunting = input.storyState >= 1 && input.storyState < 14 && !input.wearingMolocheanAmulet
  const baseChance = Math.min(0.65, 0.14 + input.totalDistanceWorld / 950 + (molocheanHunting ? 0.12 : 0))
  const stealthReduction =
    Math.min(0.42, (input.prowlingRanks ?? 0) * 0.06 + Math.max(0, (input.perception ?? 8) - 8) * 0.025)
  const effectiveChance = Math.max(0.05, baseChance - stealthReduction)
  const roll = input.rngValue ?? Math.random()

  const encounterKind: 'molochean' | 'orcs' | 'wolves' = molocheanHunting
    ? 'molochean'
    : input.totalDistanceWorld >= 220
      ? 'orcs'
      : 'wolves'

  if (roll >= effectiveChance) {
    return {
      triggered: false,
      triggerFraction: null,
      encounterKind,
      evadedByStealth: roll < baseChance && stealthReduction > 0,
      chance: Number(effectiveChance.toFixed(3)),
    }
  }

  const frac = Number((0.35 + ((roll / Math.max(0.001, effectiveChance)) * 0.35)).toFixed(2))
  return {
    triggered: true,
    triggerFraction: Math.max(0.32, Math.min(0.74, frac)),
    encounterKind,
    evadedByStealth: false,
    chance: Number(effectiveChance.toFixed(3)),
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
