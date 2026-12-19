// SPDX-License-Identifier: GPL-3.0-or-later
import { decodeCritterArtId } from '@openarcanum/original-formats/art/CritterArtId'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
const critterNames = Object.freeze(projectOriginalFlags('CRITTER_FLAGS', 0xffffffff)),
  spellNames = Object.freeze(projectOriginalFlags('SPELL_FLAGS', 0xffffffff))
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC witness field: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_WITNESS_FIELD',
  })
}
/** Current ECS DATA only. The defining World must authenticate the actual
 * reference/allocation and exclude actors with a separate Native word owner.
 * This helper grants no Source, Resource, invocation or mutation role. */
export function readOriginalNpcWitnessField(raw: AuthorityRawPlanningData, actor: unknown, key: number): number {
  const field = (object: unknown, name: string) => readAuthorityRawPlanningField(raw, object, name),
    base = field(actor, 'base')
  if (field(base, 'type') !== 'Npc') fail('actual NPC component required')
  if (key === 0x14f) return 16
  if (key === 0xda) return readAuthorityRawPlanningFlags(raw, field(field(actor, 'critter'), 'flags'), critterNames) | 0
  if (key === 0x14) return readAuthorityRawPlanningFlags(raw, field(field(actor, 'spell'), 'flags'), spellNames) | 0
  const name = key === 0x123 ? 'origin' : key === 0x124 ? 'faction' : key === 0x128 ? 'socialClass' : undefined
  if (!name) fail('unsupported original field ' + key)
  const value = field(field(actor, 'npc'), name)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('native signed32 NPC field required')
  return value
}

export function readOriginalNpcWitnessLocation(
  raw: AuthorityRawPlanningData,
  actor: unknown,
): Readonly<{ low: number; high: number }> {
  const field = (value: unknown, key: string) => readAuthorityRawPlanningField(raw, value, key),
    at = field(field(actor, 'base'), 'location'),
    high = field(at, 'x'),
    low = field(at, 'y')
  for (const value of [high, low])
    if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
      fail('native signed32 location required')
  return Object.freeze({ low: low as number, high: high as number })
}
/** Only ordinary component-owned Critter art. The World must exclude Native,
 * rotation/movement and AI presentation writers before using this read. */
export function readOriginalNpcWitnessAid(raw: AuthorityRawPlanningData, actor: unknown): number {
  const field = (value: unknown, key: string) => readAuthorityRawPlanningField(raw, value, key),
    current = field(field(field(actor, 'visual'), 'classes'), 'current'),
    aid = field(current, 'rawId')
  if (typeof aid !== 'number' || !Number.isInteger(aid) || aid < 0 || aid > 0xffffffff || aid >>> 28 !== 2)
    fail('ordinary component-owned Critter AID required')
  const expected = decodeCritterArtId(aid).visual
  for (const key of Object.keys(expected))
    if (field(current, key) !== expected[key]) fail('current Critter selectors differ from packed AID: ' + key)
  if (field(current, 'resourcePath') !== undefined) fail('resolved art cannot replace native current selection')
  return aid
}
