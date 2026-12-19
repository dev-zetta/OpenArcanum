// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { loadOwnedItemSpellExecution, type OwnedItemSpellExecution } from './OwnedItemSpellExecution'

export type ItemSpellExecution =
  | Readonly<OwnedItemSpellExecution & { kind: 'owned' }>
  | Readonly<{
      kind: 'source'
      admission: 'native' | 'editor-occupancy' | 'aggregate-occupancy'
      identity: string
      actorId: '16086.json'
      targetId: string
    }>

// This declaration selects the reviewed source pair. It does not authenticate
// actors or grant a source owner; the genuine SourceWorld must do that later.
const SOURCE_TARGET = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const sourceNames = ['format', 'version', 'profile', 'actorId', 'targetId'] as const

/** Metadata alone leaves execution disabled. The old authored declaration keeps
 * its exact identity/storage contract. Source declarations name the same real
 * pair while selecting native-history or explicit modern editor occupancy. */
export function loadItemSpellExecution(raw: unknown): ItemSpellExecution | null {
  if (raw === null || raw === undefined) return null
  if (
    !raw ||
    typeof raw !== 'object' ||
    types.isProxy(raw) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(raw))
  )
    throw new Error('Invalid item-spell execution declaration')
  const profile = Object.getOwnPropertyDescriptor(raw, 'profile')
  if (!profile || !Object.hasOwn(profile, 'value')) throw new Error('Item-spell execution requires data fields')
  if (profile.value === 'owned-realtime-salve-v1') {
    const owned = loadOwnedItemSpellExecution(raw)!
    return Object.freeze({ kind: 'owned', ...owned })
  }
  const admission =
    profile.value === 'selected-source-realtime-salve-v1'
      ? 'native'
      : profile.value === 'selected-editor-source-realtime-salve-v1'
        ? 'editor-occupancy'
        : profile.value === 'selected-alpha-aggregate-realtime-salve-v1'
          ? 'aggregate-occupancy'
          : null
  if (admission === null || Reflect.ownKeys(raw).length !== sourceNames.length)
    throw new Error('Unsupported item-spell execution profile')
  const row: Record<string, unknown> = Object.create(null)
  for (const name of sourceNames) {
    const field = Object.getOwnPropertyDescriptor(raw, name)
    if (!field || !Object.hasOwn(field, 'value')) throw new Error('Item-spell execution requires exact data fields')
    row[name] = field.value
  }
  if (
    row.format !== 'openarcanum-item-spell-execution' ||
    row.version !== 1 ||
    row.actorId !== '16086.json' ||
    row.targetId !== SOURCE_TARGET
  )
    throw new Error('Unsupported selected source item-spell execution declaration')
  const declaration = {
    format: row.format,
    version: row.version,
    profile: row.profile,
    actorId: row.actorId,
    targetId: row.targetId,
  }
  return Object.freeze({
    kind: 'source',
    identity: createHash('sha256').update(JSON.stringify(declaration)).digest('hex'),
    admission,
    actorId: '16086.json',
    targetId: SOURCE_TARGET,
  })
}
