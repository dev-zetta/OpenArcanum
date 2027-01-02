# Original spell NoStack search

The run owner now exposes the native453410 search through
`findAuthorityOriginalSpellNoStack`. It returns a physical slot number or
`null`, with slot0 being a valid match. The result is an observation, not a
run mutation or cancellation capability. Invigorator's application policy and
timed lifetime remain separate work.

## Native selection

The search visits all512 physical slots in ascending order. `flags & 1` selects
active cells; the current action is not inspected. A run already marked End
therefore remains a match while its active flag is set. Detaching a consumed
source item does not erase its parent or target identity.

A stored target matching the requested handle requires the same definition
and a different excluded run ID. A different nonnull stored target cannot use
the parent fallback. A null stored target first reads that run's definition
flags. If `definition.flags & 1` is set, the definition matches and the run is not excluded, its
parent may match. This ordering includes the definition-flags read before the
ID comparison. A null requested handle returns without reading pool suppliers.

## Authoritative observation

The facade reads its genuine current ScriptEngine draft and private same-draft
bank, including newly allocated, consumed, End and retired prefixes. The
optional excluded token must belong to that live bank. A nonnull subject must
have an actual current Manager allocation and runtime Reference. Its lease is
revalidated before commit. The captured entry ignores method shadows and
rejects foreign owners or drafts before consulting caller operands.

Read-only searches retain transaction fences and roll back without changing
the pool, References or world state. Checkpoint restoration now rejects active
flags in inactive cells: this private pool is initialized with zero free-cell
flags and native retirement clears them. Such forged cells cannot affect a
future NoStack decision. Rules162 identifies this validation and query behavior;
the stored run shape is unchanged.

## Verification boundaries

Owned kernel tests cover first-match order, slot511, exclusion, active End flags,
source-independent matching, null targets, the parent fallback and supplier
faults. Genuine owner fixtures cover same-draft allocation, consumption, End,
retirement, revoked tokens, foreign actors, method shadows and late allocation
changes. These fixtures use independently authored data and do not establish
retail casting or timed-End behavior.

The private `authority-source-no-stack.test.cts` loads the actual original-data
world and authentic run/Reference owners. It verifies empty-bank observations,
committed undo, revoked-draft rejection, all54 checkpoint sections and teardown.
It creates no cast or admission. The full453410 Ghidra export is independently
checked against installed executable bytes and every ASM instruction.

The executable189 coordinator has owned Begin/End/component coverage. Subsequent
[retained lifetime](ORIGINAL_RETAINED_SPELL_LIFETIME.md) and
[timer dispatch](ORIGINAL_SPELL_TIMER_DISPATCH.md) work verifies real Source189
refusal and mode2 retirement, including an active End/unresistable match in
slot0, saved state, pause, rollback and a production tick. Those writes belong
to the actual run/lifetime owner; this search remains an observation.
The old duration is a trusted producer fixture without applied189 effects.
Public Use, normal duration expiry and forward/reverse EyeCandy remain gated. See
[timed item spells](ORIGINAL_TIMED_ITEM_SPELLS.md).
