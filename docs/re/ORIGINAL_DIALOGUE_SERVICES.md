# Original generated dialogue services

The complete source DLG remains editable dialogue content. Its `T`, `H` and `C`
targets now enter generated training, healing and story pages through
`OriginalDialogueService`, `OriginalDialogueTextResolver` and
`OriginalConversations`. This implements the page/control machinery; it does
not enable an original NPC without the corresponding authoritative services.

Each page uses the original NPC class, PC gender/class and story tables. Price
and skill/spell substitutions require their exact supported format. Missing
rows, names, source facts or operations fault explicitly. Text selection draws
from the same saved script RNG as the enclosing transaction.

Training preserves the apprentice probe/reset sequence, prerequisite refusal,
reaction-adjusted fee and acknowledgement before the ordinary DLG continuation.
The original PC's own Gold cache supplies the funds check. The healing tree
selects skill or spells from the NPC's actual college and healing facts; the
source permission predicate reads the healer's critter flags. A purchase must
stage a real healing skill/spell action request. Displaying a completion line
never substitutes an immediate HP change for the original action queue.

The host supplies a fresh `serviceHost(npcId)` for each accepted transition in
the current `ScriptTransactionDraft`. The conversation owns the guard, source
text resolver, session, socket, map, range, revision and response offer checks.
Service cursors are frozen, privately branded runtime objects. Reconstructed
JSON and copied controls cannot create a valid cursor. Checkpoints close these
ephemeral conversations before saving persistent world state.

Every service effect and permitted dialogue continuation commits in that one
draft. A missing service, unsupported operation, stale response or caught host
failure aborts it. The native executable ignores some fee-transfer and action
queue return values; this engine deliberately faults where its reviewed host
cannot implement those policies atomically.

Read-only executable checks cover `00418A40`, `00418B30`, `00418C40`,
`00419AC0`, `0041A440`, `004C62D0`, `004B1740`, `004B1AB0`, `004C91F0`,
`004AE570` and `004350F0`. Authored tests cover generated pages, source text
selection/formatting, original continuations, queued requests, stale offers,
owner isolation and rollback. Full Gaylin admission still requires the runtime
skill, money, item, spell/action, lifecycle and merchant bindings. There is no
claim of a playable retail healing or training route yet.
