# Original trade reaction contract

`server/trade/OriginalTradeReaction.ts` implements the numeric decision in the
original executable's `004C11D0`, using `004C0FC0` reaction categories. It requests
an adjustment after a source purchase; it does not validate offers or payments.
Profit means **paid amount minus item worth**, supplied as a signed 32-bit integer.

| Profit       | Requested reaction delta                                                              |
| ------------ | ------------------------------------------------------------------------------------- |
| Negative     | Divide by 100 toward zero; replace a zero quotient with -2; clamp at -30              |
| 0–50         | 0                                                                                     |
| 51–199       | Divide by 40 toward zero, when effective reaction is at least 101                     |
| 200–999      | Divide profit minus 200 by 100 toward zero, then add 5, when reaction is at least 101 |
| 1000 or more | 15, when reaction is at least 101                                                     |

For positive profit of at least 51, effective reaction below 101 requests no
change. Other branches never read reaction. The original discontinuities are
preserved: profit -99 requests -2, profit -100 requests -1, profit 999 requests 12,
and profit 1000 requests 15. Invalid integers and arithmetic already outside
signed 32-bit inputs reject; no wrapped purchase arithmetic is reproduced.

`originalTradeReactionDelta` is a pure calculation.
`stageOriginalTradeReaction(host, {npcId, pcId, profit})` runs inside the host's
guard, which must bind to `ScriptTransactionDraft.guard`. Its lazy
`effectiveReaction(npcId, pcId)` reads current candidate state only when required.
Its `adjust(npcId, pcId, delta)` stages the real reaction service with reviewed
facts, returns no value, and never commits or publishes. The native helper
ignores whether that downstream service applies or suppresses the request.
The returned `{delta}` therefore does not prove that reaction changed.

The purchase coordinator must stage goods, payment and this adjustment in the
same transaction, then publish only after success. This module adds no merchant
session, stock access, identification, stock refresh, pricing defaults or saved
reaction ledger. Owned tests establish numeric and draft behavior; they do not
claim an original-game purchase or native gameplay parity.
