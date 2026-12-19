// SPDX-License-Identifier: GPL-3.0-or-later
import { parseCharacterSkillsRules, type CharacterSkillsRules } from '../../shared/character/CharacterSkills'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialIntCell,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import {
  assertCharacterDisciplinesRules,
  type CharacterDisciplinesRules,
} from '../../shared/character/CharacterDisciplines'

/** A modern CP ledger may replace the low six rank bits only after its initial
 * values agree with the retained original PC. Training and the remaining packed
 * bits continue to belong to the campaign ledger. Missing source cells are not
 * evidence of zero ranks, and technology points are a separate original stat. */
export function assertOriginalCharacterSkillBaseline(
  catalog: OriginalSocialCatalog,
  rules: CharacterSkillsRules,
): void {
  assertOriginalSocialCatalog(catalog)
  const parsed = parseCharacterSkillsRules(rules)
  const fail = (field: string): never => {
    throw new Error(`Original character skill baseline differs from retained PC source: ${field}`)
  }
  if (!parsed) return fail('rules')
  const actor = originalSocialActor(catalog, parsed.actorId)
  if (actor.type !== 'Pc' || actor.prototype !== 16086 || actor.role !== 'controlled-prototype') fail('identity')
  for (let index = 0; index < 16; index++) {
    const field = index < 12 ? 'CRITTER_BASIC_SKILL_IDX' : 'CRITTER_TECH_SKILL_IDX'
    const source = originalSocialIntCell(actor, field, index < 12 ? index : index - 12)
    if (source.kind !== 'value' || (source.value & 0x3f) !== parsed.baseline.points[index])
      fail(`${field}[${index < 12 ? index : index - 12}]`)
  }
  const technology = originalSocialIntCell(actor, 'CRITTER_STAT_BASE_IDX', 23)
  if (technology.kind !== 'value' || technology.value !== parsed.baseline.technologyPoints) fail('STAT_TECH_POINTS')
}

export function assertOriginalCharacterDisciplineBaseline(
  catalog: OriginalSocialCatalog,
  rules: CharacterDisciplinesRules,
): void {
  assertOriginalSocialCatalog(catalog)
  assertCharacterDisciplinesRules(rules)
  const actor = originalSocialActor(catalog, rules.actorId)
  if (actor.type !== 'Pc' || actor.prototype !== 16086 || actor.role !== 'controlled-prototype')
    throw new Error('Original discipline PC identity differs')
  for (let i = 0; i < 8; i++) {
    const cell = originalSocialIntCell(actor, 'CRITTER_SPELL_TECH_IDX', 17 + i)
    if (cell.kind !== 'value' || cell.value !== rules.baseline[i])
      throw new Error('Original learned discipline baseline differs from Source cell ' + i)
  }
}
