// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'

export interface OwnedItemSpellExecution {
  readonly identity: string
  readonly actorId: string
  readonly spellStorage: 'absent' | 'empty-current-component'
}
/** Source spell catalogs grant metadata. Executing them in an authored combat
 * world requires this separate declaration, including its actual storage mode. */
export function loadOwnedItemSpellExecution(raw: unknown): OwnedItemSpellExecution | null {
  if (raw === null || raw === undefined) return null
  const names = ['format', 'version', 'profile', 'actorId', 'spellStorage'] as const
  if (
    !raw ||
    typeof raw !== 'object' ||
    types.isProxy(raw) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
    Reflect.ownKeys(raw).length !== names.length
  )
    throw new Error('Invalid owned item-spell execution declaration')
  const row: Record<string, unknown> = Object.create(null)
  for (const name of names) {
    const field = Object.getOwnPropertyDescriptor(raw, name)
    if (!field || !Object.hasOwn(field, 'value'))
      throw new Error('Owned item-spell execution requires exact data fields')
    row[name] = field.value
  }
  if (
    row.format !== 'openarcanum-item-spell-execution' ||
    row.version !== 1 ||
    row.profile !== 'owned-realtime-salve-v1' ||
    typeof row.actorId !== 'string' ||
    !row.actorId ||
    row.actorId.length > 1024 ||
    /[\\:\x00-\x1f\x7f]/.test(row.actorId) ||
    row.actorId.split('/').some(part => !part || part === '.' || part === '..' || part.trim() !== part) ||
    (row.spellStorage !== 'absent' && row.spellStorage !== 'empty-current-component')
  )
    throw new Error('Unsupported owned item-spell execution profile')
  const declaration = {
    format: row.format,
    version: row.version,
    profile: row.profile,
    actorId: row.actorId,
    spellStorage: row.spellStorage,
  }
  return Object.freeze({
    identity: createHash('sha256').update(JSON.stringify(declaration)).digest('hex'),
    actorId: row.actorId,
    spellStorage: row.spellStorage,
  })
}
