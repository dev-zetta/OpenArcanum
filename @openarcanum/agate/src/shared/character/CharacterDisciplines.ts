// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
/** Stable native category4 order. Display names never select a stored cell. */
const disciplineRows = [
  { id: 'herbology', label: 'Herbology', nativeId: 0 },
  { id: 'chemistry', label: 'Chemistry', nativeId: 1 },
  { id: 'electrical', label: 'Electrical', nativeId: 2 },
  { id: 'explosives', label: 'Explosives', nativeId: 3 },
  { id: 'gunsmithy', label: 'Gunsmithy', nativeId: 4 },
  { id: 'mechanical', label: 'Mechanical', nativeId: 5 },
  { id: 'smithy', label: 'Smithy', nativeId: 6 },
  { id: 'therapeutics', label: 'Therapeutics', nativeId: 7 },
] as const
export const TECHNICAL_DISCIPLINES = Object.freeze(disciplineRows.map(row => Object.freeze(row)))
export type TechnicalDisciplineId = (typeof TECHNICAL_DISCIPLINES)[number]['id']
export interface CharacterDisciplinesRules {
  readonly format: 'openarcanum-technical-disciplines'
  readonly version: 1
  readonly profile: 'original-source-pc16086-technical-disciplines-v1'
  readonly actorId: '16086.json'
  readonly baseline: readonly number[]
}
export interface CharacterDisciplineRow {
  readonly id: TechnicalDisciplineId
  readonly label: string
  readonly nativeId: number
  readonly degree: number
  readonly nextIntelligence: number | null
  readonly pointCost: 1
  readonly canIncrease: boolean
  readonly reason?: string
}
export interface CharacterDisciplinesView {
  readonly profile: 'original-technical-disciplines-v1'
  readonly rows: readonly CharacterDisciplineRow[]
}
const prerequisites = Object.freeze([0, 5, 8, 11, 13, 15, 17, 19]) //005B5164
const admitted = new WeakSet<object>()
function fail(detail: string): never {
  throw Object.assign(new Error(detail), { code: 'DISCIPLINES_UNAVAILABLE' })
}
const integer = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
function data(v: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !v ||
    typeof v !== 'object' ||
    types.isProxy(v) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(v)) ||
    Reflect.ownKeys(v).length !== keys.length
  )
    fail('Exact discipline DATA required')
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(v, key)
    if (!d || !Object.hasOwn(d, 'value')) fail('Own discipline DATA required')
    out[key] = d.value
  }
  return out
}
export function readTechnicalDegrees(v: unknown): readonly number[] {
  if (
    !Array.isArray(v) ||
    types.isProxy(v) ||
    Object.getPrototypeOf(v) !== Array.prototype ||
    v.length !== 8 ||
    Reflect.ownKeys(v).length !== 9
  )
    fail('Eight dense learned degrees required')
  return Object.freeze(
    Array.from({ length: 8 }, (_, i) => {
      const d = Object.getOwnPropertyDescriptor(v, String(i))
      if (!d || !Object.hasOwn(d, 'value') || !integer(d.value, 0, 7)) fail('Learned degree0..7 required')
      return d.value as number
    }),
  )
}
export function parseCharacterDisciplinesRules(v: unknown): CharacterDisciplinesRules | null {
  if (v === null || v === undefined) return null
  const d = data(v, ['format', 'version', 'profile', 'actorId', 'baseline'])
  if (
    d.format !== 'openarcanum-technical-disciplines' ||
    d.version !== 1 ||
    d.profile !== 'original-source-pc16086-technical-disciplines-v1' ||
    d.actorId !== '16086.json'
  )
    fail('Original discipline profile required')
  const rules: CharacterDisciplinesRules = Object.freeze({
    format: 'openarcanum-technical-disciplines',
    version: 1,
    profile: 'original-source-pc16086-technical-disciplines-v1',
    actorId: '16086.json',
    baseline: readTechnicalDegrees(d.baseline),
  })
  admitted.add(rules)
  return rules
}
export function assertCharacterDisciplinesRules(v: CharacterDisciplinesRules): void {
  if (!admitted.has(v)) fail('Captured discipline rules required')
}
export function isTechnicalDisciplineId(v: unknown): v is TechnicalDisciplineId {
  return typeof v === 'string' && TECHNICAL_DISCIPLINES.some(r => r.id === v)
}
export function increaseTechnicalDegree(
  degrees: readonly number[],
  id: TechnicalDisciplineId,
  intelligence: number,
): readonly number[] {
  const before = readTechnicalDegrees(degrees),
    row = TECHNICAL_DISCIPLINES.find(row => row.id === id)
  if (!row || !integer(intelligence, 1, 0x7fffffff)) fail('Discipline and effective Intelligence required')
  const next = before[row.nativeId]! + 1
  if (next > 7) throw Object.assign(new Error('Discipline is at its highest degree.'), { code: 'DISCIPLINE_AT_MAX' })
  if (intelligence < prerequisites[next]!)
    throw Object.assign(new Error('Intelligence is too low for the next degree.'), { code: 'DISCIPLINE_INTELLIGENCE' })
  const after = [...before]
  after[row.nativeId] = next
  return Object.freeze(after)
}
export function characterDisciplinesView(
  degrees: readonly number[],
  intelligence: number,
  unspentPoints: number,
): CharacterDisciplinesView {
  const current = readTechnicalDegrees(degrees)
  if (!integer(intelligence, 1, 0x7fffffff) || !integer(unspentPoints, 0, 56))
    fail('Current discipline budget required')
  return Object.freeze({
    profile: 'original-technical-disciplines-v1',
    rows: Object.freeze(
      TECHNICAL_DISCIPLINES.map(row => {
        const degree = current[row.nativeId]!,
          nextIntelligence = degree === 7 ? null : prerequisites[degree + 1]!,
          reason =
            degree === 7
              ? 'Discipline is at its highest degree.'
              : intelligence < nextIntelligence!
                ? 'Intelligence is too low for the next degree.'
                : unspentPoints < 1
                  ? 'Not enough Character Points.'
                  : undefined
        return Object.freeze({
          ...row,
          degree,
          nextIntelligence,
          pointCost: 1 as const,
          canIncrease: reason === undefined,
          ...(reason ? { reason } : {}),
        })
      }),
    ),
  })
}
export function readCharacterDisciplinesView(
  v: unknown,
  intelligence: number,
  unspentPoints: number,
): CharacterDisciplinesView | undefined {
  if (v === undefined) return undefined
  const d = data(v, ['profile', 'rows'])
  if (
    d.profile !== 'original-technical-disciplines-v1' ||
    !Array.isArray(d.rows) ||
    types.isProxy(d.rows) ||
    d.rows.length !== 8 ||
    Object.getPrototypeOf(d.rows) !== Array.prototype ||
    Reflect.ownKeys(d.rows).length !== 9
  )
    fail('Eight discipline rows required')
  const rows = Array.from({ length: 8 }, (_, i) => {
    const p = Object.getOwnPropertyDescriptor(d.rows, String(i))
    if (!p || !Object.hasOwn(p, 'value')) fail('Discipline row DATA required')
    const r = p.value
    if (!r || typeof r !== 'object' || types.isProxy(r)) fail('Discipline row DATA required')
    return data(r, [
      'id',
      'label',
      'nativeId',
      'degree',
      'nextIntelligence',
      'pointCost',
      'canIncrease',
      ...(Object.hasOwn(r, 'reason') ? ['reason'] : []),
    ])
  })
  const expected = characterDisciplinesView(rows.map(r => r.degree) as number[], intelligence, unspentPoints)
  for (let i = 0; i < 8; i++)
    if (JSON.stringify(rows[i]) !== JSON.stringify(expected.rows[i]))
      fail('Discipline row differs from its current character budget')
  return expected
}
