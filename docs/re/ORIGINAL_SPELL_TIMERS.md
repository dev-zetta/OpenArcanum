# Spell-run timers in the shared scheduler

The shared ScriptEngine now retains native TimeEvent5 as `original-spell` with
`runId` and `mode`. It has no object holder: consuming Food must not discard a
timer that belongs to its retained run. The current selected modes are verified
by the complete `00459430` export:1 advances Begin to Maintain before dispatch,
2 interrupts through `00457110`, and3 dispatches the current action directly.
The queue delivers the payload; the actual lifetime owner still owns those
action transitions and run lookup.

## Queue operations

Trusted host drafts use `enqueueHostEvent` for ordinary enqueue. Duplicate
requests remain distinct and equal deadlines run newest first, matching the
shared native insertion order. No additional time scale is applied to the
already scaled game-millisecond delay. A zero delay remains zero.

`draft.originalSpellEvents(runId)` observes immutable same-draft rows, including
IDs and deadlines. The duration host must perform the native453FA0 search over
all modes before enqueueing; ordinary mode2 interruption must not coalesce.
The queue deliberately does not infer that every mode1 request is that helper.

`draft.cancelOriginalSpellEvents(runId)` removes all modes for exactly that run,
as457110 does. Passing mode1 selects456FA0's narrower retirement cancellation.
Other run IDs and global/object events remain intact. Generic holder cancellation
rejects the spell kind, preventing a null-holder request from erasing all runs.

Draft revocation, fault poisoning and commit/undo apply to these operations.
Finalizing hosts use the captured `readScriptFinalizingSpellEvents` entry, which
requires the exact current finalizing engine/draft. Saved payloads validate
run0..511, modes1..3, native type5, null holder and exact fields. Actor lookup is
never used to parse or dispatch this run event.

## Integration status

Owned tests execute the real shared scheduler through idle and scaled clocks,
ordinary duplicates, cancellation during dispatch, zero delay, equal-deadline
rescheduling, late faults, committed undo, fresh-engine restore and teardown.
They use owned dispatch ports and establish queue behavior only.

The authoritative server currently rejects any unjoined spell timer at
finalization, checkpoint restore or dispatch. The original-data test verifies
that injected live/saved events fail without changing any checkpoint section.
A numeric run ID, queue row or version2 definition is not a live run capability.

The retained run owner now joins issued queue rows, live duration aptitude reads,
native deadline output and consumed-source References. Original-data producer,
same-server and fresh-server persistence checks pass. See
[retained lifetime](ORIGINAL_RETAINED_SPELL_LIFETIME.md).

Mode2 dispatch now authenticates the exact popped row and issued run receipt,
then atomically completes the selected rejected-Begin callback and retirement
publication. See [timer dispatch](ORIGINAL_SPELL_TIMER_DISPATCH.md).

Remaining integration joins normal component/effect execution and mode1 expiry
to this queue. Invigorator Use stays
gated until those owners and EyeCandy1136 are connected and witnessed in the
original-data scene. See [Invigorator runtime](ORIGINAL_INVIGORATOR_RUNTIME.md).

Current development identities: world82, resources2, Native21, protocol47,
rules166. The saved timer payload is a modern private format, not the native ABI.
