# Original NPC attack root cleanup

Current continuation: empty-stack cancellation and logical free now pass the real
Source replay. The required NPC fidget remains open; physical slot retirement
and a full gameplay frame are not accepted. See [attack cancellation](ORIGINAL_NPC_ATTACK_CANCELLATION.md).

The defender's `42B090` cleanup now runs through its own authoritative animation
and pose owner. The real William Radcliffe replay accepts cleanup, including complete
apply/undo and identical-event retry. Attack cancellation, slot retirement and
the post-interrupt fidget/AI tail remain subsequent work; full combat completion
is not yet accepted.

## Original behavior and ownership

`42B090` is table row 14, independently of the interpreter's current row. The
witnessed goal 19 cleanup executes at current state 0 in `pop-cleanup`. It keeps
the original processing/network gates, slot `0x8000` test, concealed standing
animation selection, frame-zero transform, and current-AID-before-offset order.

`430490` adds the temporary movement lift at `005DE6E4` before calling `43EAF0`.
`4305D0` establishes and clears that lift for Floating movement. This stationary
defender has no competing movement owner. Floating and the special offset hooks
for object flags `0x200008` remain explicit unsupported branches. Destroyed
objects retain the original setter early return.

`4423E0` performs position invalidation even when the offsets are unchanged.
The implementation therefore stages the real offset write and position-render
mask, in addition to the separate AID invalidation. The same transaction installs
canonical pose state, the genuine Ground journal and the one derived Light
frame. It never borrows the archer's Native writer or edits immutable Source
component seeds. A sealed receipt from the actual owner is required to read the
pose tape; a caller-created receipt or operation array supplies no authority.

The animation registry owns current offsets alongside current AID. Source
field 3/4 reads, Ground/Light suppliers and the existing client pose projection
read that state. Explicit saved offsets are signed 32-bit pairs with strict own
DATA validation; omission means the immutable enrollment offset. Restore plans
placements for enrolled stationary actors even when they have no AI position
record. Content, allocation and Source-generation checks still belong to the
actual restore owners.

## Witnessed behavior and limits

The input is the existing paused public checkpoint at native clock `778000`;
the harness does not edit actor fields, RNG, saved clocks or flags. The bounded
headless replay accepts 109 original operations across 15 original-clock frames
before the next unsupported boundary. Cleanup keeps AID `d0300001` and offsets
`[0, 0]`, including genuine equal-write invalidation. Source field 3/4 reads agree
with the canonical pose. Undo restores all 15 recorded state projections, and
retrying the original event produces the identical interpreter state. The
entry checkpoint also saves and reloads with exact recorded projections.

The following pop reaches the existing nonempty-frame assertion. Its entire
candidate rolls back. Supporting that tail requires the real empty-stack
cancel/reverse-cleanup/finish states, then the inactive post-interrupt state.
The common in-flight event and allocation leases must survive until the actual
post-interrupt effects finish. No slot may be released early.

The replay uses the existing `loadWorld()` initialization path without a network
listener. Automatic execution review timed out twice for the listener-based
test, and the ordinary sandbox refused `listen` with `EPERM`. This is engine and
checkpoint evidence, not a network transport test. The isolated original-clock
replay does not synchronize modern AI after entry, so it cannot certify a new
public save after cleanup. Nonzero-offset gameplay restore, client pixels,
physical fleeing, positive defender damage, and general playable combat remain
unverified. No new Wine or Ghidra session is claimed.

Local evidence is kept in the ignored project directories:

- `local-data/test-results/2026-11-06-npc-root-cleanup-cleanup2473.json`
- `local-tmp/scratch/npc-root-cleanup-2026-11-06/`
- `local-tmp/scratch/npc-root-cleanup-2026-11-06/primary2471.json`:
  64 cached function ranges byte-matched against the protected executable,
  including the cleanup, offset wrapper/setter and Floating lift functions.
