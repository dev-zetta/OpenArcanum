// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
/**441260/4413E0/4AE0A0 list semantics. Identity, membership and effective
 * levels come from the caller's world-owned party/stat services. */
export interface OriginalPartyGroupHost {
  guard<T>(body: () => T): T
  objectType(id: string): number
  pcGroup(id: string): readonly string[]
  directFollowers(id: string): readonly string[]
  effectiveLevel(id: string): number
}
function fail(message: string): never {
  throw Object.assign(new Error('Original party group: ' + message), { code: 'UNSUPPORTED_ORIGINAL_PARTY_GROUP' })
}
function member(id: unknown): string {
  if (typeof id !== 'string' || !id || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id))
    fail('bounded object identity required')
  return id
}
function list(value: readonly string[]): readonly string[] {
  if (!Array.isArray(value) || types.isProxy(value) || value.length > 100000) fail('bounded copied party list required')
  const result: string[] = []
  for (let index = 0; index < value.length; index++) {
    const row = Object.getOwnPropertyDescriptor(value, String(index))
    if (!row || !Object.hasOwn(row, 'value')) fail('dense own party list DATA required')
    result.push(member(row.value))
  }
  return result
}
function guarded<T>(host: OriginalPartyGroupHost, body: () => T): T {
  let invoked = false,
    finished = false,
    value: T | undefined,
    failed = false,
    fault: unknown
  const result = host.guard(() => {
    try {
      if (failed) throw fault
      if (invoked) fail('guard replay')
      invoked = true
      value = body()
      finished = true
      return value
    } catch (error) {
      if (!failed) {
        failed = true
        fault = error
      }
      throw fault
    }
  })
  if (failed) throw fault
  if (!invoked || !finished || result !== value) fail('completed synchronous party guard required')
  return value as T
}
function followers(
  host: OriginalPartyGroupHost,
  anchor: string,
  budget: { visits: number },
  ancestors: Set<string>,
): string[] {
  if (ancestors.has(anchor) || ancestors.size >= 256) fail('cyclic or excessive follower ancestry')
  ancestors.add(anchor)
  try {
    const direct = list(host.directFollowers(anchor)),
      result = [...direct]
    budget.visits += direct.length
    if (budget.visits > 100000) fail('party enumeration limit')
    // Native captures the direct prefix before appending each child's complete
    // recursive list. A breadth-first or parent-first DFS changes this order.
    for (const child of direct) result.push(...followers(host, child, budget, ancestors))
    return result
  } finally {
    ancestors.delete(anchor)
  }
}
export function readOriginalRecursiveFollowers(host: OriginalPartyGroupHost, anchor: string): readonly string[] {
  return guarded(host, () => Object.freeze(followers(host, member(anchor), { visits: 0 }, new Set())))
}
export function readOriginalCombatGroup(host: OriginalPartyGroupHost, anchor: string): readonly string[] {
  return guarded(host, () => {
    member(anchor)
    if (host.objectType(anchor) !== 15) return Object.freeze([anchor])
    const roots = list(host.pcGroup(anchor)),
      result = [...roots],
      budget = { visits: roots.length }
    for (const root of roots) result.push(...followers(host, root, budget, new Set()))
    return Object.freeze(result)
  })
}
export function readOriginalLeaderGroupStrength(
  host: OriginalPartyGroupHost,
  anchor: string,
): Readonly<{ strength: number; level: number }> {
  return guarded(host, () => {
    const members = [member(anchor), ...followers(host, anchor, { visits: 0 }, new Set())]
    let level = 0
    for (const id of members) {
      const value = host.effectiveLevel(id)
      if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed effective level required')
      level = (level + value) | 0
    }
    return Object.freeze({ strength: members.length, level })
  })
}
