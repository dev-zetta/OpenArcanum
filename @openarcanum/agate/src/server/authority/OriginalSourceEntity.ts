// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { AuthorityEntity } from './AuthorityTypes'
import { matchesOriginalSourceDocumentWithSuppliers, type OriginalNpcCopySupplierReview } from './OriginalNpcCopyEcs'
import { compareOriginalFlagNames } from './OriginalFlagNames'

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
    if (projected && typeof projected === 'object') {
      const set = Reflect.get(projected, '_set')
      if (set instanceof Set) {
        if (!flagNames) {
          if (set.size !== expected.length) return false
          let index = 0
          for (const value of set) if (!matches(value, expected[index++])) return false
          return true
        }
        projected = [...set]
      } else if (
        expected.length === 2 &&
        typeof expected[0] === 'number' &&
        typeof expected[1] === 'number' &&
        'x' in projected &&
        'y' in projected
      ) {
        return Reflect.get(projected, 'x') === expected[0] && Reflect.get(projected, 'y') === expected[1]
      }
    }
    if (!Array.isArray(projected)) return false
    if (flagNames) {
      const equal = compareOriginalFlagNames(projected, expected)
      if (equal !== null) return equal
    }
    const len = expected.length
    if (projected.length !== len) return false
    for (let index = 0; index < len; index++) {
      if (!matches(projected[index], expected[index])) return false
    }
    return true
  }
  if (!record(expected)) return actual === expected
  if (!actual || typeof actual !== 'object') return false
  const entries = Object.entries(expected)
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index]!,
      key = entry[0],
      value = entry[1],
      current = Reflect.get(actual, key)
    if (current === value && (current === null || typeof current !== 'object')) continue
    if (!matches(current, value, key === 'flags')) return false
  }
  return true
}

/** Compare source-facing aliases at initial admission. ECS methods, renderer
 * state and private services are never serialized. Mutable runtime state must
 * subsequently be checked by the service that owns it, not against this seed. */
export function matchesOriginalSourceEntity(
  entity: AuthorityEntity,
  raw: RawEntityDocument,
  review?: OriginalNpcCopySupplierReview,
): boolean {
  if (review) return matchesOriginalSourceDocumentWithSuppliers(entity, raw, review)
  const components = (entity as unknown as Entity).components
  if (!Array.isArray(components)) return false
  const rawKeys = Object.keys(raw)
  if (components.length !== rawKeys.length) return false
  if (components.length <= 8) {
    for (let i = 0; i < components.length; i++) {
      const token = components[i]!,
        name = token.componentName || token.name
      if (!Object.hasOwn(raw, name)) return false
      for (let j = 0; j < i; j++) {
        const prev = components[j]!
        if ((prev.componentName || prev.name) === name) return false
      }
    }
  } else if (!isDeepStrictEqual(components.map(token => token.componentName || token.name).sort(), rawKeys.sort())) {
    return false
  }
  for (let i = 0; i < capabilityFields.length; i++) {
    const [name, property, keys] = capabilityFields[i]!
    const actual = Reflect.get(entity, property),
      expected = raw[name]
    if (actual) {
      const expectedIsRecord = record(expected)
      for (let j = 0; j < keys.length; j++) {
        const key = keys[j]!
        if (Reflect.get(actual, key) !== undefined && (!expectedIsRecord || !Object.hasOwn(expected, key))) return false
      }
    }
  }
  for (let i = 0; i < rawKeys.length; i++) {
    const name = rawKeys[i]!,
      prop = name[0]!.toLowerCase() + name.slice(1)
    if (!matches(Reflect.get(entity, prop), (raw as Record<string, unknown>)[name])) return false
  }
  return true
}
