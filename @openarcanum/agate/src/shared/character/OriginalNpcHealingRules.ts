// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { foldOriginalResourceEffects, type OriginalResourceEffect } from './OriginalCritterResources'

export interface OriginalNpcHealSkillInput {
  readonly packed: number
  readonly rawIntelligence: number
  readonly statEffects: readonly OriginalResourceEffect[]
  readonly basicSkillEffects: readonly OriginalResourceEffect[]
}
export interface OriginalNpcHealSkillFacts {
  readonly skillId: 10
  readonly packed: number
  readonly investedPoints: number
  readonly training: number
  readonly effectiveIntelligence: number
  readonly effectiveLevel: number
  /** Ordinary NPC4C62E0 percentage; distinct from the4C5EB0 level. */
  readonly successChance: number
}
const freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  prototypeOf = Object.getPrototypeOf,
  maximums = freeze([3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20])
function fail(): never {
  throw new Error('Original NPC Heal: ordinary reviewed skill inputs required')
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail()
  return value
}
/** Detached ordinary NPC IN4/Heal10 arithmetic: 4B0490 (NPC background0),
 * 4C5FA0/4C5E50, 4EA960, 4C5EB0/4C5F70 and ordinary 4C60C0. This grants no
 * actor/source membership, effect write, PC difficulty or action authority. */
export function originalNpcHealSkillFacts(input: OriginalNpcHealSkillInput): OriginalNpcHealSkillFacts {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(prototypeOf(input)) ||
    Reflect.ownKeys(input).length !== 4
  )
    fail()
  const read = (key: keyof OriginalNpcHealSkillInput): unknown => {
    const d = descriptor(input, key)
    if (!d || !hasOwn(d, 'value')) fail()
    return d.value
  }
  const packed = word(read('packed')),
    raw = word(read('rawIntelligence')),
    statEffects = read('statEffects') as readonly OriginalResourceEffect[],
    basicSkillEffects = read('basicSkillEffects') as readonly OriginalResourceEffect[],
    intelligence = Math.max(1, Math.min(20, foldOriginalResourceEffects(raw, 4, statEffects))),
    points = packed & 0x3f,
    skill = Math.max(0, Math.min(20, foldOriginalResourceEffects(points * 4, 10, basicSkillEffects))),
    level = Math.min(skill, maximums[intelligence - 1]!)
  return freeze({
    skillId: 10,
    packed,
    investedPoints: points,
    training: (packed >> 6) & 3,
    effectiveIntelligence: intelligence,
    effectiveLevel: level,
    successChance: Math.min(95, level * 5 + (intelligence >= 20 ? 10 : 0)),
  })
}
