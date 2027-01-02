// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'

export interface DefaultModdableRuleBundles {
  readonly questXp: unknown
  readonly quests: unknown
  readonly followerMorality: unknown
  readonly randomQuestTemplates: unknown
  readonly overlandLocations: unknown
  readonly overlandEncounters: unknown
  readonly characterCreation: unknown
  readonly levelProgression: unknown
  readonly skillTrainingAndSchemes: unknown
  readonly paganAltars: unknown
  readonly companions: unknown
  readonly spells: unknown
  readonly schematics: unknown
  readonly combatAndConsumables: unknown
  readonly submapTransitions: unknown
  readonly fastTravelRoutes: unknown
  readonly storyEntityGates: unknown
  readonly cutscenes: unknown
}

function locateDataRulesDir(): string | null {
  if (typeof process === 'undefined' || !process.versions?.node) return null
  const seeds: string[] = []
  if (typeof __dirname === 'string' && __dirname) seeds.push(__dirname)
  try {
    if (typeof import.meta?.dirname === 'string' && import.meta.dirname) {
      seeds.push(import.meta.dirname)
    }
  } catch {
    /* CJS bundle target */
  }
  if (typeof process.env?.OPENARCANUM_LOCAL_TMP_ROOT === 'string' && process.env.OPENARCANUM_LOCAL_TMP_ROOT) {
    seeds.push(path.dirname(process.env.OPENARCANUM_LOCAL_TMP_ROOT))
  }
  if (typeof process.argv?.[1] === 'string' && process.argv[1]) {
    seeds.push(path.dirname(process.argv[1]))
  }
  try {
    const cwd = process.cwd()
    seeds.push(cwd, path.join(cwd, 'OpenArcanum'))
  } catch {
    /* ignore */
  }

  for (const seed of seeds) {
    let cursor = path.resolve(seed)
    for (let depth = 0; depth <= 7; depth++) {
      const candidate = path.join(cursor, 'data', 'rules')
      try {
        if (fs.existsSync(path.join(candidate, 'quests.json'))) {
          return candidate
        }
      } catch {
        /* ignore */
      }
      const parent = path.dirname(cursor)
      if (parent === cursor) break
      cursor = parent
    }
  }
  return null
}

const parsedFileCache = new Map<string, { readonly mtimeMs: number; readonly data: unknown }>()

function readRuleJsonOnNode(rulesDir: string | null, fileName: string, fallback: unknown): unknown {
  if (!rulesDir) return fallback
  try {
    const full = path.join(rulesDir, fileName)
    if (!fs.existsSync(full)) return fallback
    const st = fs.statSync(full)
    const cached = parsedFileCache.get(full)
    if (cached && cached.mtimeMs === st.mtimeMs) {
      return cached.data
    }
    const parsed = JSON.parse(fs.readFileSync(full, 'utf8')) as unknown
    parsedFileCache.set(full, { mtimeMs: st.mtimeMs, data: parsed })
    return parsed
  } catch {
    return fallback
  }
}

let cachedDir: string | null | undefined

/**
 * Reads the canonical external JSON rule tables from `<appRoot>/data/rules/*.json` on Node.
 * In browser builds (`scripts/build/build-engine.mts`), `browserShimsPlugin` replaces this module
 * with a build-time virtual bundle of `data/rules/*.json` while Electron runtime layers
 * `asset://rules/*.json` + `db-overrides/<domain>/*.json` dynamically on top.
 */
export function loadDefaultModdableRuleBundles(forceReloadDisk = false): DefaultModdableRuleBundles {
  if (cachedDir === undefined || forceReloadDisk) {
    cachedDir = locateDataRulesDir()
  }
  return {
    questXp: readRuleJsonOnNode(cachedDir, 'quest_xp.json', {
      format: 'openarcanum-quest-xp-table',
      version: 1,
      xpByLevel: {},
    }),
    quests: readRuleJsonOnNode(cachedDir, 'quests.json', {
      format: 'openarcanum-quests-catalog',
      version: 1,
      quests: {},
    }),
    followerMorality: readRuleJsonOnNode(cachedDir, 'follower_morality.json', {
      format: 'openarcanum-follower-morality',
      version: 1,
      rules: {},
    }),
    randomQuestTemplates: readRuleJsonOnNode(cachedDir, 'random_quest_templates.json', {
      format: 'openarcanum-random-quest-templates',
      version: 1,
      templates: {},
    }),
    overlandLocations: readRuleJsonOnNode(cachedDir, 'overland_locations.json', {
      format: 'openarcanum-overland-locations',
      version: 1,
      locations: {},
    }),
    overlandEncounters: readRuleJsonOnNode(cachedDir, 'overland_encounters.json', {
      format: 'openarcanum-overland-encounters',
      version: 1,
      encounters: {},
    }),
    characterCreation: readRuleJsonOnNode(cachedDir, 'character_creation.json', {
      format: 'openarcanum-character-creation',
      version: 1,
      baseStartingGold: 400,
      backgrounds: {},
      startingShop: {},
      presets: {},
      heroRaces: {},
      heroPortraits: {},
      pregenHeroes: {},
    }),
    levelProgression: readRuleJsonOnNode(cachedDir, 'level_progression.json', {
      format: 'openarcanum-level-progression',
      version: 1,
      maxCharacterLevel: 50,
      skillRankAttributeGates: [6, 9, 12, 15, 18],
      bonusCpEveryLevels: 5,
      maxSkillByDexterity: [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20],
      levelXpThresholds: [0, 0],
      critterKillXpByLevel: {},
    }),
    skillTrainingAndSchemes: readRuleJsonOnNode(cachedDir, 'skill_training_and_schemes.json', {
      format: 'openarcanum-skill-training-and-schemes',
      version: 1,
      trainingTiers: [],
      skillPerks: {},
      autoLevelSchemes: {},
      npcTrainers: {},
    }),
    paganAltars: readRuleJsonOnNode(cachedDir, 'pagan_altars.json', {
      format: 'openarcanum-pagan-altars',
      version: 1,
      velorienMinCompletedAltars: 4,
      greaterCircleGods: [],
      altars: {},
    }),
    companions: readRuleJsonOnNode(cachedDir, 'companions.json', {
      format: 'openarcanum-companions',
      version: 1,
      defaultProgressionScheme: [],
      companions: {},
    }),
    spells: readRuleJsonOnNode(cachedDir, 'spells.json', {
      format: 'openarcanum-spells-catalog',
      version: 1,
      tierWillpowerGates: [6, 9, 12, 15, 18],
      colleges: {},
      spells: {},
    }),
    schematics: readRuleJsonOnNode(cachedDir, 'schematics.json', {
      format: 'openarcanum-schematics-catalog',
      version: 1,
      degreeIntGates: [5, 8, 11, 14, 16, 18, 19],
      disciplines: {},
      schematics: {},
    }),
    combatAndConsumables: readRuleJsonOnNode(cachedDir, 'combat_and_consumables.json', {
      format: 'openarcanum-combat-and-consumables',
      version: 1,
      weaponProfiles: {},
      craftedDevices: {},
      consumables: {},
    }),
    submapTransitions: readRuleJsonOnNode(cachedDir, 'submap_transitions.json', {
      format: 'openarcanum-submap-transitions',
      version: 1,
      transitions: {},
    }),
    fastTravelRoutes: readRuleJsonOnNode(cachedDir, 'fast_travel_routes.json', {
      format: 'openarcanum-fast-travel-routes',
      version: 1,
      trainMagickBanAptitude: 45,
      hubs: {},
      routes: {},
    }),
    storyEntityGates: readRuleJsonOnNode(cachedDir, 'story_entity_gates.json', {
      format: 'openarcanum-story-entity-gates',
      version: 1,
      gates: {},
    }),
    cutscenes: readRuleJsonOnNode(cachedDir, 'cutscenes.json', {
      format: 'openarcanum-cutscenes',
      version: 1,
      movies: {},
      sequences: {},
    }),
  }
}
