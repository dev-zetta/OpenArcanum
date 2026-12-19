// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  originalSocialIntEntries,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'

/** Reviewed recipes only. This lookup grants no actor, Source, World, resource,
 * inventory, planning or Native ownership; callers authenticate those separately. */
export function originalSourceNpcCombatResourceProfile(
  prototypeId: number,
): 'original-npc79-330-66' | 'original-npc80-69' | 'original-npc77-64' {
  if (prototypeId === 17139) return 'original-npc79-330-66'
  if (prototypeId === 17208) return 'original-npc80-69'
  if (prototypeId === 17092) return 'original-npc77-64'
  return fail('unreviewed original NPC combat resource profile')
}
export interface OriginalSourceNpcPlanningProfile {
  readonly prototypeId: 17208 | 17092
  readonly resourceProfile: 'original-npc80-69' | 'original-npc77-64'
  readonly plannerProfile: 'source-native-attack17208-planner-fire-v1' | 'source-native-attack17092-planner-fire-v1'
}
const halfling = Object.freeze({
    prototypeId: 17208,
    resourceProfile: 'original-npc80-69',
    plannerProfile: 'source-native-attack17208-planner-fire-v1',
  } as const),
  human = Object.freeze({
    prototypeId: 17092,
    resourceProfile: 'original-npc77-64',
    plannerProfile: 'source-native-attack17092-planner-fire-v1',
  } as const)
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source NPC combat profile: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_SOURCE_NPC_COMBAT_PROFILE',
  })
}
/** Complete immutable Source effect recipe reached by movement/fire planning.
 * Equipment, current fire resistance, effective stats and mutable life still
 * come from their genuine live owners. No inferred zero or fallback profile. */
export function reviewOriginalSourceNpcPlanningProfile(
  catalog: OriginalSocialCatalog,
  sourcePath: string,
): OriginalSourceNpcPlanningProfile {
  assertOriginalSocialCatalog(catalog)
  const actor = originalSocialActor(catalog, sourcePath),
    profile = actor.prototype === 17208 ? halfling : actor.prototype === 17092 ? human : undefined
  if (actor.type !== 'Npc' || actor.role !== 'source' || !profile)
    fail('explicit original NPC17208/17092 planning profile required')
  const ids = originalSocialIntEntries(actor, 'CRITTER_EFFECTS_IDX'),
    causes = originalSocialIntEntries(actor, 'CRITTER_EFFECT_CAUSE_IDX'),
    expected = profile === human ? [77, 64] : [80, 69],
    poison = originalSocialIntCell(actor, 'CRITTER_STAT_BASE_IDX', 24),
    race = originalSocialIntCell(actor, 'CRITTER_STAT_BASE_IDX', 27)
  if (
    ids.length !== 2 ||
    causes.length !== 2 ||
    ids.some((row, i) => row.slot !== i || row.value !== expected[i]) ||
    causes.some((row, i) => row.slot !== i || row.value !== (i === 0 ? 2 : 0))
  )
    fail('ordered complete Source effect/cause recipe differs')
  if (
    poison.kind !== 'value' ||
    poison.value !== 0 ||
    race.kind !== 'value' ||
    race.value !== (profile === human ? 0 : 5) ||
    originalSocialInt(actor, 'CRITTER_FLAGS') !== 0 ||
    originalSocialInt(actor, 'CRITTER_FLAGS2') !== 0 ||
    originalSocialInt(actor, 'SPELL_FLAGS') !== 0
  )
    fail('unreviewed Source race poison or flags')
  const rows: readonly (readonly [number, string])[] =
    profile === human
      ? [
          [77, 'st -2, in +4, cn +2'],
          [64, ''],
        ]
      : [
          [80, 'st +2, dx +1, cn +2, pe +1, ch -1'],
          [69, 'dx +2, prowling +2, dodge +1, crithitchance +5, st -3, age +30'],
        ]
  for (const [id, text] of rows) {
    const row = catalog.effectRules.rows.find(row => row.id === id)
    if (!row || row.text !== text || row.textSha256 !== createHash('sha256').update(text).digest('hex'))
      fail('whole reviewed Source effect row differs')
  }
  return profile
}
