// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalPcDeathCheckpoint } from './OriginalPcDeathCheckpoint'
/** The death image retains the historical45EBE0 request. This separate image
 * owns its eventual consumption and the physical43CCA0 result. */
export interface OriginalPcCorpseCheckpoint {
  readonly version: 1
  readonly profile: 'original-source-pc-corpse-v1'
  readonly actorId: string
  readonly playerId: string
  readonly healthSequence: number
  readonly scheduledAtSeconds: number
  readonly dueMs: number
  readonly consumedAtMs: number
  readonly destroyed: boolean
}
function fail(s: string): never {
  throw Object.assign(new Error('Original PC corpse checkpoint: ' + s), {
    code: 'INVALID_ORIGINAL_PC_CORPSE_CHECKPOINT',
  })
}
export function readOriginalPcCorpseCheckpoint(input: unknown): OriginalPcCorpseCheckpoint | null {
  if (input === null) return null
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  )
    fail('ordinary own DATA required')
  const names = [
      'version',
      'profile',
      'actorId',
      'playerId',
      'healthSequence',
      'scheduledAtSeconds',
      'dueMs',
      'consumedAtMs',
      'destroyed',
    ],
    keys = Reflect.ownKeys(input),
    out: Record<string, unknown> = Object.create(null)
  if (keys.length !== names.length || keys.some(k => typeof k !== 'string' || !names.includes(k)))
    fail('exact fields required')
  for (const name of names) {
    const d = Object.getOwnPropertyDescriptor(input, name)
    if (!d || !Object.hasOwn(d, 'value') || !d.enumerable) fail('enumerable own DATA required')
    out[name] = d.value
  }
  const integer = (name: string, min: number, max = Number.MAX_SAFE_INTEGER) => {
    const v = out[name]
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max) fail('bounded ' + name + ' required')
  }
  if (out.version !== 1 || out.profile !== 'original-source-pc-corpse-v1' || typeof out.destroyed !== 'boolean')
    fail('unsupported profile or state')
  for (const name of ['actorId', 'playerId']) {
    const v = out[name]
    if (typeof v !== 'string' || !v || v.length > 2048 || /[\x00-\x1f\x7f]/.test(v)) fail('bounded identity required')
  }
  integer('healthSequence', 1)
  integer('scheduledAtSeconds', -0x80000000, 0x7fffffff)
  integer('dueMs', 86400000)
  integer('consumedAtMs', out.dueMs as number)
  return Object.freeze(out) as unknown as OriginalPcCorpseCheckpoint
}
export function validateOriginalPcCorpseDeath(
  corpse: OriginalPcCorpseCheckpoint | null,
  death: OriginalPcDeathCheckpoint | null,
  clockMs: number,
): void {
  if (!corpse) return
  const d = death?.result.decay
  if (
    !death ||
    death.result.outcome !== 'completed' ||
    !d ||
    corpse.actorId !== death.actorId ||
    corpse.playerId !== death.playerId ||
    corpse.healthSequence !== death.healthSequence ||
    corpse.scheduledAtSeconds !== d.scheduledAtSeconds ||
    corpse.dueMs !== d.dueMs ||
    corpse.consumedAtMs > clockMs ||
    !death.corpseApplied ||
    !death.goal ||
    death.goal.state.active ||
    death.goal.state.process
  )
    fail('consumed corpse must match its actual ended death and historical timer')
}
