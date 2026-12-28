// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'

export const MODDABLE_RULE_BUNDLE_ENTRIES = [
  ['questXp', 'quest_xp.json'],
  ['quests', 'quests.json'],
  ['followerMorality', 'follower_morality.json'],
  ['randomQuestTemplates', 'random_quest_templates.json'],
  ['overlandLocations', 'overland_locations.json'],
  ['overlandEncounters', 'overland_encounters.json'],
  ['characterCreation', 'character_creation.json'],
  ['levelProgression', 'level_progression.json'],
  ['skillTrainingAndSchemes', 'skill_training_and_schemes.json'],
  ['paganAltars', 'pagan_altars.json'],
  ['companions', 'companions.json'],
  ['spells', 'spells.json'],
  ['schematics', 'schematics.json'],
  ['combatAndConsumables', 'combat_and_consumables.json'],
  ['submapTransitions', 'submap_transitions.json'],
  ['fastTravelRoutes', 'fast_travel_routes.json'],
  ['storyEntityGates', 'story_entity_gates.json'],
  ['cutscenes', 'cutscenes.json'],
] as const

export function buildEmbeddedRuleBundlesModule(rootDir: string, onReadFile?: (absFilePath: string) => void): string {
  const rulesDir = path.join(rootDir, 'data', 'rules')
  const lines = ['const BUNDLES = Object.freeze({']
  for (const [propName, fileName] of MODDABLE_RULE_BUNDLE_ENTRIES) {
    const absPath = path.join(rulesDir, fileName)
    onReadFile?.(absPath)
    const rawJson = fs.readFileSync(absPath, 'utf8').trim()
    lines.push(`  ${propName}: ${rawJson},`)
  }
  lines.push('});')
  lines.push('export function loadDefaultModdableRuleBundles() { return BUNDLES; }')
  return lines.join('\n')
}
