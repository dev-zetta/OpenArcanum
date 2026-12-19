// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalNpcDeathCheckpoint } from './OriginalNpcDeathCheckpoint'

/** Historical death requests and their eventual consumption have separate
 * owners. This image records only the committed corpse24/43CCA0 outcome. */
export interface OriginalNpcCorpseCheckpoint {
  readonly version: 1
  readonly profile: 'original-source-npc-corpse-v1'
  readonly actorId: string
  readonly healthSequence: number
  readonly scheduledAtSeconds: number
  readonly dueMs: number
  readonly consumedAtMs: number
  readonly destroyed: boolean
}

function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC corpse checkpoint: ' + detail), {
    code: 'INVALID_ORIGINAL_NPC_CORPSE_CHECKPOINT',
  })
}

export function readOriginalNpcCorpseCheckpoint(input: unknown): OriginalNpcCorpseCheckpoint | null {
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
    'healthSequence',
    'scheduledAtSeconds',
    'dueMs',
    'consumedAtMs',
    'destroyed',
  ]
  const keys = Reflect.ownKeys(input),
    out: Record<string, unknown> = Object.create(null)
  if (keys.length !== names.length || keys.some(key => typeof key !== 'string' || !names.includes(key)))
    fail('exact fields required')
  for (const name of names) {
    const descriptor = Object.getOwnPropertyDescriptor(input, name)
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.enumerable)
      fail('enumerable own DATA required')
    out[name] = descriptor.value
  }
  const integer = (name: string, minimum: number, maximum = Number.MAX_SAFE_INTEGER) => {
    const value = out[name]
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > maximum)
      fail('bounded ' + name + ' required')
  }
  if (out.version !== 1 || out.profile !== 'original-source-npc-corpse-v1' || typeof out.destroyed !== 'boolean')
    fail('unsupported profile or state')
  if (
    typeof out.actorId !== 'string' ||
    !out.actorId ||
    out.actorId.length > 2048 ||
    /[\x00-\x1f\x7f]/.test(out.actorId)
  )
    fail('bounded actor identity required')
  integer('healthSequence', 1)
  integer('scheduledAtSeconds', -0x80000000, 0x7fffffff)
  integer('dueMs', 86400000)
  integer('consumedAtMs', out.dueMs as number)
  return Object.freeze(out) as unknown as OriginalNpcCorpseCheckpoint
}

export function validateOriginalNpcCorpseDeath(
  corpse: OriginalNpcCorpseCheckpoint | null,
  death: OriginalNpcDeathCheckpoint | null,
  clockMs: number,
): void {
  if (!corpse) return
  const decay = death?.result.decay
  if (
    !death ||
    death.result.outcome !== 'completed' ||
    !decay ||
    corpse.actorId !== death.actorId ||
    corpse.healthSequence !== death.healthSequence ||
    corpse.scheduledAtSeconds !== decay.scheduledAtSeconds ||
    corpse.dueMs !== decay.dueMs ||
    corpse.consumedAtMs > clockMs ||
    !death.corpseApplied ||
    !death.goal ||
    death.goal.state.active ||
    death.goal.state.process
  ) {
    fail('consumed corpse must match its actual ended death and historical timer')
  }
}
