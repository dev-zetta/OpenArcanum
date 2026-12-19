// SPDX-License-Identifier: GPL-3.0-or-later

/** Original EXE004C11D0, with reaction categories from004C0FC0. Profit is
 * the source purchase handler's paid amount minus item worth, not sale price.
 * This module does not establish payment, identity, offers or reaction facts. */
export class OriginalTradeReactionError extends Error {
  constructor(detail: string) {
    super(`Invalid original trade reaction: ${detail}`)
    this.name = 'OriginalTradeReactionError'
  }
}

function signed(value: unknown, field: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
    throw new OriginalTradeReactionError(`${field} must be a signed int32`)
  }
}

/** Return the delta requested by the native trade helper. The downstream
 * reaction service can suppress an adjustment under its own source rules.
 * Reaction is needed only for positive profit>=51, as in the original. */
export function originalTradeReactionDelta(profit: number, effectiveReaction?: number): number {
  signed(profit, 'profit')
  if (profit < 0) {
    const delta = Math.trunc(profit / 100)
    return delta === 0 ? -2 : Math.max(-30, delta)
  }
  if (profit < 51) return 0
  signed(effectiveReaction, 'effective reaction')
  // Native category0 is reaction>=101. All other categories return unchanged.
  if (effectiveReaction < 101) return 0
  if (profit < 200) return Math.trunc(profit / 40)
  if (profit <= 999) return Math.trunc((profit - 200) / 100) + 5
  return 15
}

export interface OriginalTradeReactionHost {
  /** Bind to ScriptTransactionDraft.guard. Every capability must use the same
   * candidate purchase/reaction state; none may commit or publish by itself. */
  guard<T>(action: () => T): T
  /** Read the current NPC->PC effective reaction, including pending effects.
   * Called only when profit>=51, after preceding purchase stages. */
  effectiveReaction(npcId: string, pcId: string): number
  /** Bind to the real reaction draft and its reviewed adjustment facts.
   * Native004C11D0 ignores whether that service applies or suppresses the delta. */
  adjust(npcId: string, pcId: string, delta: number): void
}

export interface OriginalTradeReactionRequest {
  readonly npcId: string
  readonly pcId: string
  readonly profit: number
}

function identity(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 256 || /[\x00-\x1f\x7f]/.test(value)) {
    throw new OriginalTradeReactionError('a retained NPC/PC identity is required')
  }
}

function synchronous(value: unknown): void {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function'
  ) {
    // Reject the callback now and consume a later rejection. No awaited
    // callback may continue an authoritative purchase preparation.
    void Promise.resolve(value).catch(() => {})
    throw new OriginalTradeReactionError('host capabilities must finish synchronously')
  }
}

/** Source-ordered, synchronous orchestration inside ONE prepared draft.
 * The returned delta is a request, not proof of a changed reaction or payment.
 * Callback/validation faults poison the enclosing draft even if caught by an
 * editable driver. No live state, ledger, commit or publication lives here. */
export function stageOriginalTradeReaction(
  host: OriginalTradeReactionHost,
  request: OriginalTradeReactionRequest,
): Readonly<{ delta: number }> {
  if (!host || typeof host.guard !== 'function') throw new OriginalTradeReactionError('a draft fault guard is required')
  return host.guard(() => {
    if (!request || typeof request !== 'object' || Array.isArray(request))
      throw new OriginalTradeReactionError('invalid request')
    const { npcId, pcId, profit } = request
    identity(npcId)
    identity(pcId)
    signed(profit, 'profit')
    let reaction: number | undefined
    if (profit >= 51) {
      if (typeof host.effectiveReaction !== 'function')
        throw new OriginalTradeReactionError('a current reaction capability is required')
      reaction = host.effectiveReaction(npcId, pcId)
      synchronous(reaction)
    }
    const delta = originalTradeReactionDelta(profit, reaction)
    if (delta !== 0) {
      if (typeof host.adjust !== 'function')
        throw new OriginalTradeReactionError('a staged adjustment capability is required')
      const adjusted: unknown = host.adjust(npcId, pcId, delta)
      synchronous(adjusted)
      if (adjusted !== undefined) {
        throw new OriginalTradeReactionError('adjustment must finish synchronously without a result')
      }
    }
    return Object.freeze({ delta })
  })
}
