// SPDX-License-Identifier: GPL-3.0-or-later

export type SparseOverrideDomain =
  | 'prototypes'
  | 'descriptions'
  | 'inven-source'
  | 'quests'
  | 'quest-templates'
  | 'encounters'
  | 'overland-locations'
  | 'follower-morality'
  | 'backgrounds'
  | 'starting-shop'
  | 'auto-schemes'
  | 'trainers'
  | 'altars'
  | 'companions'
  | 'areas'
  | 'schematics'
  | 'spells'
  | 'weapon-profiles'
  | 'crafted-devices'
  | 'consumables'
  | 'transitions'
  | 'fast-travel'
  | 'story-gates'
  | 'sound-schemes'
  | 'ai-packets'

export const SPARSE_OVERRIDE_DOMAINS: readonly SparseOverrideDomain[] = Object.freeze([
  'prototypes',
  'descriptions',
  'inven-source',
  'quests',
  'quest-templates',
  'encounters',
  'overland-locations',
  'follower-morality',
  'backgrounds',
  'starting-shop',
  'auto-schemes',
  'trainers',
  'altars',
  'companions',
  'areas',
  'schematics',
  'spells',
  'weapon-profiles',
  'crafted-devices',
  'consumables',
  'transitions',
  'fast-travel',
  'story-gates',
  'sound-schemes',
  'ai-packets',
])

// Only `__proto__` and `constructor` can traverse the prototype chain on JSON plain objects;
// `"prototype"` is an ordinary data key required by Arcanum's `Base.prototype` schema.
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor'])

const PREFERRED_TOP_ORDER = [
  '$mode',
  'format',
  'version',
  'id',
  'name',
  'semver',
  'prototype',
  'Base',
  'Visual',
  'Critter',
  'Npc',
  'Pc',
  'Portal',
  'Container',
  'Item',
  'Weapon',
  'Armor',
  'Ammo',
  'Gold',
  'Key',
  'KeyRing',
  'Scroll',
  'Food',
  'Written',
  'Generic',
  'Scenery',
  'Wall',
  'Trap',
  'Spell',
]

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe override property key rejected: "${key}"`)
  }
}

function deepEqualJson(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== typeof b || a === null || b === null) return false
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (!deepEqualJson(a[i], b[i])) return false
    }
    return true
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a)
    const keysB = Object.keys(b)
    if (keysA.length !== keysB.length) return false
    for (const k of keysA) {
      if (!Object.hasOwn(b, k) || !deepEqualJson(a[k], b[k])) return false
    }
    return true
  }
  return false
}

function sortCanonicalValue(value: unknown, depth = 0): unknown {
  if (Array.isArray(value)) {
    return value.map(item => sortCanonicalValue(item, depth + 1))
  }
  if (!isPlainObject(value)) return value
  const keys = Object.keys(value).filter(k => value[k] !== undefined)
  keys.sort((a, b) => {
    if (depth === 0) {
      const ia = PREFERRED_TOP_ORDER.indexOf(a)
      const ib = PREFERRED_TOP_ORDER.indexOf(b)
      if (ia !== -1 || ib !== -1) {
        if (ia === -1) return 1
        if (ib === -1) return -1
        return ia - ib
      }
    }
    return a < b ? -1 : a > b ? 1 : 0
  })
  const out: Record<string, unknown> = {}
  for (const k of keys) {
    assertSafeKey(k)
    out[k] = sortCanonicalValue(value[k], depth + 1)
  }
  return out
}

/**
 * Deterministic 2-space indented JSON serializer with canonical key ordering
 * so saved override, map, sector, dialogue, and manifest files produce clean,
 * reproducible Git diffs.
 */
export function canonicalJsonStringify(value: unknown): string {
  return `${JSON.stringify(sortCanonicalValue(value), null, 2)}\n`
}

/**
 * Computes a minimal sparse JSON merge patch between `baseRecord` and `editedRecord`.
 * - If `baseRecord` is `null` (new/cloned custom record), returns `{ $mode: "create", ...editedRecord }`.
 * - If `editedRecord` equals `baseRecord`, returns `null` (caller can delete any existing override file).
 * - Deleted object properties are recorded in `$delete: string[]`.
 */
export function computeSparseOverridePatch(
  baseRecord: Record<string, unknown> | null,
  editedRecord: Record<string, unknown>,
): Record<string, unknown> | null {
  if (!isPlainObject(editedRecord)) {
    throw new Error('editedRecord must be a plain JSON object')
  }
  if (baseRecord === null) {
    const created: Record<string, unknown> = { $mode: 'create' }
    for (const [k, v] of Object.entries(editedRecord)) {
      assertSafeKey(k)
      if (k !== '$mode' && v !== undefined) created[k] = structuredClone(v)
    }
    return sortCanonicalValue(created) as Record<string, unknown>
  }
  if (!isPlainObject(baseRecord)) {
    throw new Error('baseRecord must be a plain JSON object or null')
  }

  function diffObjects(
    baseObj: Record<string, unknown>,
    editObj: Record<string, unknown>,
  ): Record<string, unknown> | null {
    const patch: Record<string, unknown> = {}
    const deleted: string[] = []
    let changed = false

    for (const key of Object.keys(baseObj)) {
      assertSafeKey(key)
      if (!Object.hasOwn(editObj, key) || editObj[key] === undefined) {
        deleted.push(key)
        changed = true
      }
    }

    for (const [key, nextVal] of Object.entries(editObj)) {
      assertSafeKey(key)
      if (nextVal === undefined) continue
      if (!Object.hasOwn(baseObj, key)) {
        patch[key] = structuredClone(nextVal)
        changed = true
        continue
      }
      const prevVal = baseObj[key]
      if (isPlainObject(prevVal) && isPlainObject(nextVal)) {
        const sub = diffObjects(prevVal, nextVal)
        if (sub !== null) {
          patch[key] = sub
          changed = true
        }
      } else if (!deepEqualJson(prevVal, nextVal)) {
        patch[key] = structuredClone(nextVal)
        changed = true
      }
    }

    if (deleted.length > 0) {
      deleted.sort()
      patch.$delete = deleted
    }
    return changed ? patch : null
  }

  const diff = diffObjects(baseRecord, editedRecord)
  return diff ? (sortCanonicalValue(diff) as Record<string, unknown>) : null
}

/**
 * Applies one or more sparse override patches in mod load order onto `baseRecord`.
 * Supports `$mode: "create"` for new/cloned records, `$mode: "delete"` to remove a
 * record, and recursive object merge with `$delete: string[]` key removals.
 */
export function applySparseOverridePatch(
  baseRecord: Record<string, unknown> | null,
  patchRecord: Record<string, unknown>,
): Record<string, unknown> | null {
  if (!isPlainObject(patchRecord)) {
    throw new Error('Override patch must be a plain object')
  }
  if (patchRecord.$mode === 'delete') {
    return null
  }
  if (patchRecord.$mode === 'create' || baseRecord === null) {
    const created: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(patchRecord)) {
      assertSafeKey(k)
      if (k === '$mode' || k === '$delete') continue
      created[k] = structuredClone(v)
    }
    return created
  }
  if (!isPlainObject(baseRecord)) {
    throw new Error('Base record must be a plain object')
  }

  function mergeObjects(target: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {}
    const deletedSet = new Set<string>(
      Array.isArray(patch.$delete) ? patch.$delete.filter((x): x is string => typeof x === 'string') : [],
    )
    for (const [k, v] of Object.entries(target)) {
      assertSafeKey(k)
      if (!deletedSet.has(k)) result[k] = structuredClone(v)
    }
    for (const [k, v] of Object.entries(patch)) {
      assertSafeKey(k)
      if (k === '$mode' || k === '$delete') continue
      if (deletedSet.has(k)) continue
      const existing = result[k]
      if (isPlainObject(existing) && isPlainObject(v)) {
        result[k] = mergeObjects(existing, v)
      } else {
        result[k] = structuredClone(v)
      }
    }
    return result
  }

  return mergeObjects(baseRecord, patchRecord)
}

/**
 * Builds the canonical virtual path inside a mod workspace for a sparse override record.
 * Example: `buildSparseOverridePath('prototypes', 'Weapon/6012')` -> `db-overrides/prototypes/Weapon/6012.json`
 */
export function buildSparseOverridePath(domain: SparseOverrideDomain, recordKey: string): string {
  if (!SPARSE_OVERRIDE_DOMAINS.includes(domain)) {
    throw new Error(`Unsupported sparse override domain: "${String(domain)}"`)
  }
  if (/[\x00-\x1f\x7f]/.test(recordKey)) {
    throw new Error('Invalid sparse override record key: control characters are forbidden')
  }
  const clean = recordKey
    .trim()
    .replaceAll('\\', '/')
    .replace(/\.json$/i, '')
  if (
    !clean ||
    clean.startsWith('/') ||
    /^[A-Za-z]:\//.test(clean) ||
    clean.split('/').some(p => !p || p === '.' || p === '..' || FORBIDDEN_KEYS.has(p))
  ) {
    throw new Error(`Invalid sparse override record key: "${recordKey}"`)
  }
  const safeFsKey = clean.replaceAll(':', '__')
  return `db-overrides/${domain}/${safeFsKey}.json`
}
