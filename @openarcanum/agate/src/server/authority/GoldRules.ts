// SPDX-License-Identifier: GPL-3.0-or-later
import { exactKeys, record } from './AuthorityTypes'

/** Trusted local module declaration. Retail profiles must still provide their
 * source evidence; merely declaring a pile does not establish campaign parity. */
export interface GoldRules {
  format: 'openarcanum-gold'
  version: 1
  basicPrototypeId: 9056
  prototypeId: 9076
  template: Record<string, unknown>
  existingIds: string[]
  insertionProfile: 'owned-single-cell-v1'
  recipientIds: string[]
}
export function parseGoldRules(value: unknown): GoldRules | null {
  if (value === null) return null
  const ids = (rows: unknown): rows is string[] =>
    Array.isArray(rows) &&
    rows.length <= 4096 &&
    rows.every(id => typeof id === 'string' && !!id && id.length <= 1024 && !/[\u0000-\u001f]/.test(id)) &&
    new Set(rows).size === rows.length
  if (
    !exactKeys(value, [
      'format',
      'version',
      'basicPrototypeId',
      'prototypeId',
      'template',
      'existingIds',
      'insertionProfile',
      'recipientIds',
    ]) ||
    value.format !== 'openarcanum-gold' ||
    value.version !== 1 ||
    value.basicPrototypeId !== 9056 ||
    value.prototypeId !== 9076 ||
    !record(value.template) ||
    !record(value.template.Base) ||
    value.template.Base.prototype !== 9076 ||
    !ids(value.existingIds) ||
    value.insertionProfile !== 'owned-single-cell-v1' ||
    !ids(value.recipientIds)
  )
    throw new Error('Invalid Gold module declaration')
  return structuredClone(value) as unknown as GoldRules
}
