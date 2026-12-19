// SPDX-License-Identifier: GPL-3.0-or-later
import { PartyAdmissionCode } from './PartyMembership'
import type { OriginalFollowerWarning } from './OriginalFollowerLeader'

/** The follower branch of original004AC380. The enclosing native AI owns
 * context selection, event10/Heartbeat/default-AI gates and the idle-item tail.
 * Ports must use the same current authority transaction, including Follow.
 * The actual main-goal query runs AFTER requesting Follow, never before it. */
export interface OriginalFollowerNoncombatHost {
  guard<T>(action: () => T): T
  deactivateCombat(): void
  npcFlags(): number
  requestFollow(): void
  hasMainGoal(): boolean
  checkFollowIgnoringCapacity(): PartyAdmissionCode
  tryDisband(): boolean
  setNpcFlags(before: number, after: number): void
  checkLeader(): OriginalFollowerWarning
  /** Original float callback may be NULL. No active/text/RNG reads then. */
  readonly presentation: null | {
    active(): boolean
    departure(reason: PartyAdmissionCode): void
    warning(reason: OriginalFollowerWarning): void
  }
}
export type OriginalFollowerNoncombatResult =
  | Readonly<{ kind: 'waiting' | 'main-goal' }>
  | Readonly<{ kind: 'departed'; reason: PartyAdmissionCode }>
  | Readonly<{ kind: 'following'; admission: PartyAdmissionCode; warning: OriginalFollowerWarning | null }>
function invalid(): never {
  throw new Error('Invalid original follower noncombat port')
}
function bool(value: boolean): boolean {
  if (typeof value !== 'boolean') invalid()
  return value
}
function flags(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) invalid()
  return value
}
function code(value: number, maximum = 7): PartyAdmissionCode {
  if (!Number.isInteger(value) || value < 0 || value > maximum) invalid()
  return value
}
function run(action: () => void): void {
  if (action() !== undefined) invalid()
}
export function runOriginalFollowerNoncombat(host: OriginalFollowerNoncombatHost): OriginalFollowerNoncombatResult {
  return host.guard(() => {
    run(() => host.deactivateCombat())
    const beforeFollow = flags(host.npcFlags())
    if (beforeFollow & 8) return Object.freeze({ kind: 'waiting' })
    run(() => host.requestFollow())
    if (bool(host.hasMainGoal())) return Object.freeze({ kind: 'main-goal' })
    const admission = code(host.checkFollowIgnoringCapacity())
    if (admission !== PartyAdmissionCode.Allowed && bool(host.tryDisband())) {
      const current = flags(host.npcFlags())
      run(() => host.setNpcFlags(current, (current | 32) >>> 0))
      if (host.presentation && bool(host.presentation.active())) run(() => host.presentation!.departure(admission))
      return Object.freeze({ kind: 'departed', reason: admission })
    }
    let warning: OriginalFollowerWarning | null = null
    // Native uses the flags captured before Follow here, even when a refused
    // disband or nested Follow effect changed the current flag word.
    if (beforeFollow & 0x10000) {
      const current = flags(host.npcFlags())
      run(() => host.setNpcFlags(current, (current & ~0x10000) >>> 0))
      warning = code(host.checkLeader(), 3) as OriginalFollowerWarning
      if (warning !== PartyAdmissionCode.Allowed && host.presentation && bool(host.presentation.active()))
        run(() => host.presentation!.warning(warning!))
    }
    return Object.freeze({ kind: 'following', admission, warning })
  })
}
