import type AuthorityAi from './AuthorityAi'
import { COMPANION_ORDERS, type CompanionOrderName, type CompanionView } from '../../shared/ai/Companion'
import { failure, position, type AuthorityEntity, type Outcome } from './AuthorityTypes'

type Candidate = ReturnType<AuthorityAi['companionCandidates']>[number]
interface Options {
  paused(): boolean
  blocked(objectId: string): string | null
}

/** Capability views are private to the controlling character. The command's
 * actor supplies ownership; neither leader identity nor coordinates come from clients. */
export default class AuthorityCompanions {
  constructor(
    private readonly ai: AuthorityAi,
    private readonly actor: AuthorityEntity,
    private readonly options: Options,
  ) {}
  private unavailable(candidate: Candidate): { code: string; message: string } | null {
    if (!candidate.available)
      return failure('COMPANION_UNAVAILABLE', candidate.reason || 'This companion is unavailable')
    const from = position(this.actor),
      to = candidate.location
    if (Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) > candidate.commandRange)
      return failure('OUT_OF_RANGE', 'Move closer to give this companion an order')
    if (this.options.paused()) return failure('PAUSED', 'Resume the game before giving companion orders')
    const reason = this.options.blocked(candidate.id)
    return reason ? failure('COMPANION_UNAVAILABLE', reason) : null
  }
  view(): CompanionView {
    return {
      kind: 'companions',
      companions: this.ai.companionCandidates(this.actor.id).map(candidate => {
        const blocked = this.unavailable(candidate)
        return {
          id: candidate.id,
          label: candidate.label,
          ownerId: candidate.ownerId,
          order: candidate.order,
          actions: COMPANION_ORDERS.map(order => ({
            order,
            available: !blocked && order !== candidate.order,
            reason: blocked?.message || (order === candidate.order ? 'This order is already active' : null),
          })),
        }
      }),
    }
  }
  order(targetId: string, order: CompanionOrderName): Outcome<{ changed: boolean; result: CompanionView }> {
    const candidate = this.ai.companionCandidates(this.actor.id).find(row => row.id === targetId)
    if (!candidate)
      return failure('UNKNOWN_COMPANION', 'This character has no commandable companion with that identity')
    const unavailable = this.unavailable(candidate)
    if (unavailable) return unavailable
    const issued = this.ai.issueOrder(targetId, this.actor.id, order)
    if (issued.code !== undefined) return issued
    return { changed: issued.changed, result: this.view() }
  }
}
