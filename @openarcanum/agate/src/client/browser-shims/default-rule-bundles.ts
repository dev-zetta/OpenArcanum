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
  try {
    seeds.push(process.cwd())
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
 * In browser builds (`scripts/build-engine.mts`), `browserShimsPlugin` replaces this module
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
  }
}
