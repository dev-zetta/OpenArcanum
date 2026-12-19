// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
const FlagSet = Set,
  flagHas = Set.prototype.has,
  flagAdd = Set.prototype.add,
  flagDelete = Set.prototype.delete,
  flagApply = Reflect.apply
const flagProxy = types.isProxy

/** Compare a projected `flags` field, whose native meaning is a bit set.
 * Callers retain their own source/lifetime checks and projection fences.
 * Non-string arrays return null so ordinary ordered comparison still applies.
 * Duplicate names are malformed, even when the resulting set would be equal. */
export function compareOriginalFlagNames(actual: readonly unknown[], expected: readonly unknown[]): boolean | null {
  for (let i = 0; i < expected.length; i++) if (typeof expected[i] !== 'string') return null
  const actualLength = actual.length,
    expectedLength = expected.length
  if (actualLength !== expectedLength) return false
  if (expectedLength === 0 && !flagProxy(actual) && !flagProxy(expected)) return true
  const remaining = new FlagSet<string>()
  for (let i = 0; i < expected.length; i++) {
    const name = expected[i] as string
    if (flagApply(flagHas, remaining, [name])) return false
    flagApply(flagAdd, remaining, [name])
  }
  for (let i = 0; i < actual.length; i++)
    if (typeof actual[i] !== 'string' || !flagApply(flagDelete, remaining, [actual[i]])) return false
  return true
}
