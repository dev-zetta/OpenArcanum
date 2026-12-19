// SPDX-License-Identifier: GPL-3.0-or-later
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'

/** Ordered derived-world participants. Registration and physical placement
 * precede this commit. All undo preflights and derived undo precede physical
 * rewind; publication releases in reverse order so downstream consumers retain
 * the genuine upstream candidate until their own publication completes.
 * This composer grants no allocation, source, seed or operation authority. */
export function prepareAuthorityWorldCommit(
  input: readonly PreparedAuthoritySpatialMoves[],
  onRollbackFailure?: (failure: Error) => void,
): PreparedAuthoritySpatialMoves & PreparedScriptParticipant {
  if (!Array.isArray(input) || input.length < 1 || input.length > 16)
    throw new Error('Bounded ordered world participants required')
  let participants = [...input],
    started = participants.map(() => false),
    preflighted = false,
    state: 'prepared' | 'applying' | 'applied' | 'rolled-back' | 'published' | 'discarded' = 'prepared',
    blocked: Error | null = null
  const current = () => {
    if (blocked) throw blocked
  }
  const fail = (message: string): never => {
    throw Object.assign(new Error(message), { code: 'STALE_WORLD_COMMIT' })
  }
  const stop = (error: unknown): never => {
    if (!blocked) {
      const detail =
        error instanceof AggregateError
          ? error.message +
            ': ' +
            error.errors
              .slice(0, 4)
              .map(cause => (cause instanceof Error ? cause.message : String(cause)))
              .join('; ')
          : error instanceof Error
            ? error.message
            : String(error)
      blocked = Object.assign(
        new Error(`World derived-state undo barrier: ${detail.slice(0, 2048)}`, { cause: error }),
        { code: 'WORLD_DERIVED_ROLLBACK_FAILED' },
      )
      const report = onRollbackFailure
      onRollbackFailure = undefined
      try {
        report?.(blocked)
      } catch {
        /* The first undo fault remains authoritative. */
      }
    }
    throw blocked
  }
  const preflightRollback = () => {
    current()
    if (state !== 'prepared' && state !== 'applying' && state !== 'applied')
      fail('World commit is no longer reversible')
    try {
      // A participant which threw during apply may own a partial mutation or a
      // sticky internal failure. It must review undo even before apply returns.
      for (let index = participants.length - 1; index >= 0; index--)
        if (started[index]) participants[index]!.preflightRollback()
    } catch (error) {
      stop(error)
    }
  }
  const release = (publish: boolean) => {
    const owned = participants
    participants = []
    started = []
    const failures: unknown[] = []
    for (let index = owned.length - 1; index >= 0; index--) {
      const participant = owned[index]!
      if (publish)
        try {
          participant.publish()
        } catch (error) {
          failures.push(error)
        }
      try {
        participant.discard()
      } catch (error) {
        failures.push(error)
      }
    }
    if (failures.length) throw new AggregateError(failures, 'World commit publication or release failed')
  }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply() {
      current()
      if (state !== 'prepared') fail('World commit is no longer prepared')
      for (const participant of participants) participant.preflightApply()
      preflighted = true
    },
    apply() {
      current()
      if (state !== 'prepared' || !preflighted) fail('World commit requires prior preflight')
      state = 'applying'
      for (let index = 0; index < participants.length; index++) {
        started[index] = true
        participants[index]!.apply()
      }
      state = 'applied'
    },
    preflightRollback,
    rollback() {
      preflightRollback()
      try {
        for (let index = participants.length - 1; index >= 0; index--)
          if (started[index]) {
            participants[index]!.rollback()
            started[index] = false
          }
        state = 'rolled-back'
        release(false)
        onRollbackFailure = undefined
      } catch (error) {
        stop(error)
      }
    },
    publish() {
      current()
      if (state !== 'applied') fail('Only an applied world commit can publish')
      state = 'published'
      onRollbackFailure = undefined
      release(true)
    },
    discard() {
      current()
      if (state === 'published' || state === 'discarded' || state === 'rolled-back') return
      if (state === 'applying' || state === 'applied') fail('Undo an installed world commit before discarding it')
      state = 'discarded'
      onRollbackFailure = undefined
      release(false)
    },
  })
}
