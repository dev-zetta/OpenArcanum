// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { SchematicsView, SchematicRowView, SchematicComponentView } from '../shared/character/SchematicTypes'
export type { SchematicsView, SchematicRowView } from '../shared/character/SchematicTypes'
export interface SchematicState {
  readonly status: 'ready' | 'pending' | 'stale' | 'unavailable' | 'rejected'
  readonly message: string
  readonly view: SchematicsView | null
  readonly revision?: number
}
export const SCHEMATIC_DISCIPLINES = [
  'Herbology',
  'Chemistry',
  'Electrical',
  'Explosives',
  'Gunsmithy',
  'Mechanical',
  'Smithy',
  'Therapeutics',
] as const
const invalid = (): never => {
  throw Error('Local server supplied invalid private schematics')
}
function data(value: unknown, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return invalid()
  const names = Reflect.ownKeys(value),
    out: Record<string, unknown> = {}
  if (
    !keys.every(k => names.includes(k)) ||
    names.some(k => typeof k !== 'string' || (!keys.includes(k) && !optional.includes(k)))
  )
    return invalid()
  for (const k of names as string[]) {
    const d = Object.getOwnPropertyDescriptor(value, k)!
    if (!Object.hasOwn(d, 'value') || !d.enumerable) return invalid()
    out[k] = d.value
  }
  return out
}
function list(value: unknown, max: number): unknown[] {
  if (
    !Array.isArray(value) ||
    types.isProxy(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > max ||
    Reflect.ownKeys(value).length !== value.length + 1
  )
    return invalid()
  return Array.from({ length: value.length }, (_, i) => {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    if (!d || !Object.hasOwn(d, 'value')) return invalid()
    return d.value
  })
}
const integer = (v: unknown, min = 0, max = 0x7fffffff): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const text = (v: unknown, max: number, empty = false): v is string =>
  typeof v === 'string' &&
  v.length <= max &&
  (empty || v.trim().length > 0) &&
  !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v)
/** A bounded, detached private projection. No recipe metadata grants creation
 * authority; the server rechecks knowledge, ingredients and expertise. */
export function readSchematicsView(value: unknown): SchematicsView {
  const top = data(value, ['kind', 'supported'], ['rows'])
  if (top.kind !== 'schematics' || typeof top.supported !== 'boolean') return invalid()
  if (!top.supported) {
    if (Object.hasOwn(top, 'rows')) return invalid()
    return Object.freeze({ kind: 'schematics', supported: false })
  }
  const seen = new Set<number>(),
    rows = list(top.rows, 1024).map(candidate => {
      const r = data(
        candidate,
        [
          'id',
          'label',
          'description',
          'kind',
          'discipline',
          'degree',
          'supported',
          'canCraft',
          'components',
          'product',
          'quantity',
        ],
        ['reason'],
      )
      if (
        !integer(r.id, 1, 99999) ||
        seen.has(r.id) ||
        !text(r.label, 512) ||
        !text(r.description, 8192, true) ||
        !integer(r.discipline, 0, 7) ||
        !integer(r.quantity, 1) ||
        typeof r.supported !== 'boolean' ||
        typeof r.canCraft !== 'boolean' ||
        !text(r.product, 512, !r.supported) ||
        (r.reason !== undefined && !text(r.reason, 1024)) ||
        (r.canCraft && r.reason !== undefined)
      )
        return invalid()
      if (r.kind === 'learned') {
        if (!integer(r.degree, 1, 7) || r.id !== 1990 + 200 * r.discipline + 10 * r.degree) return invalid()
      } else if (r.kind !== 'found' || r.degree !== null || r.id < 4000 || r.id >= 6000) return invalid()
      seen.add(r.id)
      const components = list(r.components, 2).map(value => {
        const c = data(value, ['label', 'hasItem', 'discipline', 'requiredExpertise', 'expertise', 'hasExpertise'])
        if (
          !text(c.label, 512) ||
          typeof c.hasItem !== 'boolean' ||
          !integer(c.discipline, 0, 7) ||
          !integer(c.requiredExpertise, -0x80000000) ||
          !integer(c.expertise, -0x80000000) ||
          typeof c.hasExpertise !== 'boolean' ||
          c.hasExpertise !== c.expertise >= c.requiredExpertise
        )
          return invalid()
        return Object.freeze(c) as unknown as SchematicComponentView
      })
      if (
        r.supported
          ? components.length !== 2 ||
            r.quantity > 256 ||
            r.canCraft !== components.every(c => c.hasItem && c.hasExpertise)
          : components.length !== 0 || r.canCraft || r.product !== ''
      )
        return invalid()
      if (!r.canCraft && r.reason === undefined) return invalid()
      return Object.freeze({ ...r, components: Object.freeze(components) }) as unknown as SchematicRowView
    })
  return Object.freeze({ kind: 'schematics', supported: true, rows: Object.freeze(rows) })
}
export function readSchematicLearning(
  value: unknown,
  defaultAction: 'run' | 'skip',
  view: SchematicsView,
): Readonly<{ schematicId: number; learned: boolean }> | null {
  if (value === null) return null
  const r = data(value, ['schematicId', 'learned'])
  if (
    defaultAction !== 'run' ||
    !integer(r.schematicId, 4000, 5999) ||
    typeof r.learned !== 'boolean' ||
    !view.supported ||
    !view.rows.some(row => row.kind === 'found' && row.id === r.schematicId)
  )
    return invalid()
  return Object.freeze({ schematicId: r.schematicId, learned: r.learned })
}
