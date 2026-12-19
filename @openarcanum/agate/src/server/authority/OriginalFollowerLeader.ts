// SPDX-License-Identifier: GPL-3.0-or-later
import { PartyAdmissionCode } from './PartyMembership'

export const ORIGINAL_LEADER_CHECK_FLAGS = 0x07000000
export type OriginalFollowerWarning =
  | PartyAdmissionCode.Allowed
  | PartyAdmissionCode.AlignmentTooGood
  | PartyAdmissionCode.AlignmentTooBad
  | PartyAdmissionCode.Reaction

/** Native004ADB50 reads lazily, after clearing the three check markers.
 * The host stages that write in its current authority transaction. The caller
 * owns the noncombat/main-goal gate and the separate NPC CheckLeader bit.
 * This is a warning check; admission/departure uses004AD950 instead. */
export interface OriginalFollowerLeaderHost {
  readonly leaderId: string
  critterFlags2(): number
  setCritterFlags2(value: number): void
  mindControlled(): boolean
  mindControllerId(): string | null
  pcLeaderId(): string | null
  persuasionTraining(): number
  forcedFollower(): boolean
  packet(): Readonly<{ reactionThreshold: number; tooGoodTolerance: number; tooBadTolerance: number }>
  reaction(): number
  npcAlignment(): number
  leaderAlignment(): number
}
function invalid(): never {
  throw new Error('Invalid original follower leader check')
}
function signed(value: number): number {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) invalid()
  return value
}
function boolean(value: boolean): boolean {
  if (typeof value !== 'boolean') invalid()
  return value
}
function identity(value: string | null): string | null {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 256 || /[\x00-\x1f\x7f]/.test(value)))
    invalid()
  return value
}
export function stageOriginalFollowerLeaderCheck(host: OriginalFollowerLeaderHost): OriginalFollowerWarning {
  if (identity(host.leaderId) === null) invalid()
  const flags = host.critterFlags2()
  if (!Number.isInteger(flags) || flags < 0 || flags > 0xffffffff) invalid()
  host.setCritterFlags2((flags & ~ORIGINAL_LEADER_CHECK_FLAGS) >>> 0)
  if (boolean(host.mindControlled())) {
    const controller = identity(host.mindControllerId())
    if (controller === host.leaderId || (controller === null && identity(host.pcLeaderId()) !== null))
      return PartyAdmissionCode.Allowed
  }
  const training = host.persuasionTraining()
  if (!Number.isInteger(training) || training < 0 || training > 3) invalid()
  if (training >= 3 || boolean(host.forcedFollower())) return PartyAdmissionCode.Allowed
  const packet = host.packet(),
    reactionThreshold = signed(packet.reactionThreshold),
    tooGoodTolerance = signed(packet.tooGoodTolerance),
    tooBadTolerance = signed(packet.tooBadTolerance)
  //004ADB50 performs signed DWORD arithmetic in all three comparisons.
  if (flags & 0x01000000 && signed(host.reaction()) <= ((reactionThreshold + 20) | 0))
    return PartyAdmissionCode.Reaction
  const npc = signed(host.npcAlignment()),
    leader = signed(host.leaderAlignment())
  if (leader > npc) {
    if (flags & 0x02000000 && ((leader - npc) | 0) > ((tooGoodTolerance - 100) | 0))
      return PartyAdmissionCode.AlignmentTooGood
  } else if (flags & 0x04000000 && ((npc - leader) | 0) > ((tooBadTolerance - 100) | 0))
    return PartyAdmissionCode.AlignmentTooBad
  return PartyAdmissionCode.Allowed
}
