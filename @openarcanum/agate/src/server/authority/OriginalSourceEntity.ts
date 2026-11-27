// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { AuthorityEntity } from './AuthorityTypes'
import {matchesOriginalSourceDocumentWithSuppliers,type OriginalNpcCopySupplierReview} from './OriginalNpcCopyEcs'
import {compareOriginalFlagNames} from './OriginalFlagNames'

const capabilityFields = [
  ['Critter', 'critter', ['progressionSupported', 'equipmentSupported', 'combatSupported']],
  ['Npc', 'npc', ['aiProfile', 'conversationSupported', 'conversationId']],
  ['Item', 'item', ['groundTransferSupported']],
] as const

function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function matches(actual: unknown, expected: unknown, flagNames = false): boolean {
  if (actual === expected && (actual === null || typeof actual !== 'object')) return true
  if (actual && typeof actual === 'object' && typeof Reflect.get(actual, 'toPlainObject') === 'function') {
    actual = Reflect.apply(Reflect.get(actual, 'toPlainObject'), actual, [])
  }
  if (Array.isArray(expected)) {
    let projected = actual
    if (projected && typeof projected === 'object' && Reflect.get(projected, '_set') instanceof Set) projected = [...Reflect.get(projected, '_set') as Set<unknown>]
    if (expected.length === 2 && expected.every(n => typeof n === 'number') && projected && typeof projected === 'object' && 'x' in projected && 'y' in projected) {
      projected = [Reflect.get(projected, 'x'), Reflect.get(projected, 'y')]
    }
    if (!Array.isArray(projected)) return false
    if (flagNames) {
      const equal = compareOriginalFlagNames(projected, expected)
      if (equal !== null) return equal
    }
    const values = projected
    return values.length === expected.length && expected.every((value, index) => matches(values[index], value))
  }
  if (!record(expected)) return actual === expected
  if (!actual || typeof actual !== 'object') return false
  const entries = Object.entries(expected)
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index]!, key = entry[0], value = entry[1], current = Reflect.get(actual, key)
    if (current === value && (current === null || typeof current !== 'object')) continue
    if (!matches(current, value, key === 'flags')) return false
  }
  return true
}

/** Compare source-facing aliases at initial admission. ECS methods, renderer
 * state and private services are never serialized. Mutable runtime state must
 * subsequently be checked by the service that owns it, not against this seed. */
export function matchesOriginalSourceEntity(entity: AuthorityEntity, raw: RawEntityDocument,review?:OriginalNpcCopySupplierReview): boolean {
  if(review)return matchesOriginalSourceDocumentWithSuppliers(entity,raw,review)
  const components = (entity as unknown as Entity).components
  if (!Array.isArray(components) || !isDeepStrictEqual(components.map(token => token.componentName || token.name).sort(), Object.keys(raw).sort())) return false
  for (const [name, property, keys] of capabilityFields) {
    const actual = Reflect.get(entity, property), expected = raw[name]
    if (actual && keys.some(key => Reflect.get(actual, key) !== undefined && (!record(expected) || !Object.hasOwn(expected, key)))) return false
  }
  return Object.entries(raw).every(([name, expected]) => matches(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), expected))
}
