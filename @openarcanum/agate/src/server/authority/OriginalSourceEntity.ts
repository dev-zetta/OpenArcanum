// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { AuthorityEntity } from './AuthorityTypes'
import {matchesOriginalSourceDocumentWithSuppliers,type OriginalNpcCopySupplierReview} from './OriginalNpcCopyEcs'
import {compareOriginalFlagNames} from './OriginalFlagNames'

/** Compare source-facing aliases at initial admission. ECS methods, renderer
 * state and private services are never serialized. Mutable runtime state must
 * subsequently be checked by the service that owns it, not against this seed. */
export function matchesOriginalSourceEntity(entity: AuthorityEntity, raw: RawEntityDocument,review?:OriginalNpcCopySupplierReview): boolean {
  if(review)return matchesOriginalSourceDocumentWithSuppliers(entity,raw,review)
  const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value))
  const matches = (actual: unknown, expected: unknown, flagNames=false): boolean => {
    if (actual && typeof actual === 'object' && typeof Reflect.get(actual, 'toPlainObject') === 'function') actual = Reflect.apply(Reflect.get(actual, 'toPlainObject'), actual, [])
    if (Array.isArray(expected) && actual && typeof actual === 'object' && Reflect.get(actual, '_set') instanceof Set) actual = [...Reflect.get(actual, '_set') as Set<unknown>]
    if (Array.isArray(expected) && expected.length === 2 && expected.every(n => typeof n === 'number') && actual && typeof actual === 'object' && 'x' in actual && 'y' in actual) actual = [Reflect.get(actual, 'x'), Reflect.get(actual, 'y')]
    if (Array.isArray(expected)) {
      if(!Array.isArray(actual))return false
      if(flagNames){const flags=compareOriginalFlagNames(actual,expected);if(flags!==null)return flags}
      return actual.length === expected.length && expected.every((value, index) => matches(actual[index], value))
    }
    if (record(expected)) return !!actual && typeof actual === 'object' && Object.entries(expected).every(([key, value]) => matches(Reflect.get(actual, key), value, key==='flags'))
    return actual === expected
  }
  const components = (entity as unknown as Entity).components
  if (!Array.isArray(components) || !isDeepStrictEqual(components.map(token => token.componentName || token.name).sort(), Object.keys(raw).sort())) return false
  for (const [name, keys] of Object.entries({ Critter: ['progressionSupported', 'equipmentSupported', 'combatSupported'], Npc: ['aiProfile', 'conversationSupported', 'conversationId'], Item: ['groundTransferSupported'] })) {
    const actual = Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), expected = raw[name]
    if (actual && keys.some(key => Reflect.get(actual, key) !== undefined && (!record(expected) || !Object.hasOwn(expected, key)))) return false
  }
  return Object.entries(raw).every(([name, expected]) => matches(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), expected))
}
