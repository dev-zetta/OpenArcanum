// SPDX-License-Identifier: GPL-3.0-or-later
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'

/** Join reference and link participants from the same prepared final universe.
 * Physical/brain/registration participants apply first and undo last. The
 * ScriptEngine barrier prevents an unsuccessful link undo from being followed
 * by an earlier physical rewind. No capability is minted by this composition. */
export function prepareAuthoritySpatialCommit(
  references: PreparedAuthoritySpatialMoves,
  links: PreparedAuthoritySpatialMoves,
  onRollbackFailure?: (failure: Error) => void,
): PreparedAuthoritySpatialMoves & PreparedScriptParticipant {
  let state: 'prepared' | 'applying' | 'applied' | 'rolled-back' | 'published' | 'discarded' = 'prepared'
  let preflighted = false,
    referencesStarted = false,
    linksStarted = false,
    linksApplied = false
  let blocked: Error | null = null
  const current = () => {
    if (blocked) throw blocked
  }
  const fail = (message: string): never => {
    throw Object.assign(new Error(message), { code: 'STALE_SPATIAL_COMMIT' })
  }
  const stop = (error: unknown): never => {
    if (!blocked) {
      blocked = Object.assign(
        new Error(`Spatial undo barrier: ${(error instanceof Error ? error.message : String(error)).slice(0, 2048)}`),
        { code: 'SPATIAL_ROLLBACK_FAILED' },
      )
      const report = onRollbackFailure
      onRollbackFailure = undefined
      try {
        report?.(blocked)
      } catch {
        /* Preserve the original undo fault. */
      }
    }
    throw blocked
  }
  const preflightRollback = () => {
    current()
    if (!['prepared', 'applying', 'applied'].includes(state)) fail('Spatial commit is no longer reversible')
    try {
      if (linksApplied) links.preflightRollback()
      // Genuine references accept an unapplied partial start as a no-op.
      if (referencesStarted) references.preflightRollback()
    } catch (error) {
      stop(error)
    }
  }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply() {
      current()
      if (state !== 'prepared') fail('Spatial commit is no longer prepared')
      references.preflightApply()
      links.preflightApply()
      preflighted = true
    },
    apply() {
      current()
      if (state !== 'prepared' || !preflighted) fail('Spatial commit requires prior preflight')
      state = 'applying'
      referencesStarted = true
      references.apply()
      linksStarted = true
      links.apply()
      linksApplied = true
      state = 'applied'
    },
    preflightRollback,
    rollback() {
      preflightRollback()
      try {
        if (linksStarted) links.rollback()
        else links.discard()
        linksStarted = false
        linksApplied = false
        if (referencesStarted) references.rollback()
        else references.discard()
        referencesStarted = false
        state = 'rolled-back'
        onRollbackFailure = undefined
      } catch (error) {
        stop(error)
      }
    },
    publish() {
      current()
      if (state !== 'applied') fail('Only an applied spatial commit can publish')
      state = 'published'
      onRollbackFailure = undefined
      const failures: unknown[] = []
      // Publication is terminal even if a delivery/cleanup callback throws.
      // Attempt both releases so one failed callback cannot retain the other.
      for (const participant of [links, references]) {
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
      if (failures.length) throw new AggregateError(failures, 'Spatial commit publication failed')
    },
    discard() {
      current()
      if (state === 'discarded' || state === 'published') return
      if (state === 'applying') fail('Undo a partially applied spatial commit before discarding it')
      onRollbackFailure = undefined
      const failures: unknown[] = []
      for (const participant of [links, references])
        try {
          participant.discard()
        } catch (error) {
          failures.push(error)
        }
      state = 'discarded'
      if (failures.length) throw new AggregateError(failures, 'Spatial commit discard failed')
    },
  })
}
