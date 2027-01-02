# Original knockdown and GetUp

The selected original PC now completes a nonfatal unarmed critical-miss
knockdown through authoritative damage, deferred attack cleanup, FallDown7,
GetUp8 and idle registration. The separate knockdown lane owns its actual
CurrentAid, spatial presentation and restored allocation. This is a bounded
PC16086 slice; general actors, equipped effects, unconscious/prone retention,
knockout100, self-stun40 and lethal self hits remain explicit unsupported work.

The subsequent rules119 increment also admits a verified secondary NPC critical
hit against the PC, including cleanup of a real pending player attack. It keeps
the NPC event selected while removing the PC's noncurrent goal. See
[Original player knockdown](ORIGINAL_PC_KNOCKDOWN.md) for the current incoming-hit
scope, rollback/restore checks and remaining work. World73 / Native17 / protocol34
remain unchanged.

## Original behavior

`4B4390` handles damage flags `0x80` and `0x100` together for the knockdown
request. Before `435A90`, it calls the victim's worn-item hook `4CBBF0`, followed
by the attacker's hook `4CBE00`. Each scans slots 1000 through 1008, querying
each slot afresh. Their item-effect masks are `0x08000000` and `0x00080000`.
A self-hit performs both scans. The `0x100` branch additionally changes fatigue;
it is a separate unfinished knockout owner, not a synonym for ordinary knockdown.

`435A90` first rejects a NULL actor, current animation 7, or a dead actor. It
then requests priority 5 interruption, initializes goal 62 through `44D4E0`
and registers the result. Constructor arbitration is separate from that first
interruption and must still run. There is no fabricated stun duration or
persistent knockdown status bit in this request.

Goal 62 uses the exact 512-byte table at `005AD1D0`. Its priority is 3. It starts
FallDown animation 7, advances the ordinary animation, then queries
unconsciousness. A conscious actor replaces the retained root frame with goal
63 after 200 ms (`0x7000003f`, delay 200). An unconscious actor pops instead.
The 200 ms delay becomes 1,600 native scheduler ticks; frame-rate delays retain
the existing native truncation and scheduling rules.

Goal 63 uses `005AD3D0`, also priority 3. It starts GetUp animation 8 if the actor
can act. In turn-based mode the actor must be the active turn actor and the
original AP-5 gate must succeed. Realtime skips both turn-actor and AP queries.
The failed-start path reaches the separate `433270` callback, whose action
query remains 4; the table's argument 1 is not an AP cost. Ordinary completion
pops through `42B090` cleanup and the existing cancellation/free/post-interrupt
tail.

The animation callbacks preserve their differing order and failure behavior:

| Callback | Behavior                                                                                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `42E4B0` | Set current AID and frame `+48` before clip lookup. A missing clip logs, uses 100 ms, sets running and returns success.                                                                |
| `42E460` | Test unconsciousness; it does not substitute a death or AID query.                                                                                                                     |
| `42E590` | Apply can-act/turn/AP gates, look up the clip, then write current/frame AID. Missing art uses 100 ms, asserts and resumes the original branch.                                         |
| `42CC80` | Keep the original Stoned/status gates, FallDown/Kneel/death exceptions and Throw/Flags2 gate. Mark action frames before advancement; clear running at the missing/last frame branches. |

These kernels live in `OriginalKnockdown.ts`. The shared numeric goal runner
contains both complete tables and named callback ports. Initialized goal-62
DATA projects its original self and NULL target without inventing animation
words. Replacing it with goal 63 preserves the same retained frame and operands.
At this earlier numeric-foundation milestone, Native16 rejected 62/63 inside
saved PC/NPC attack payloads; the authoritative lifecycle below uses Native17.

## Original artwork

`import-pc-motion.mts` now emits version 7 with 12 distinct clips, adding original
Unarmed/GetUp. Existing or edited output still receives a separate candidate;
identical input is unchanged. The runtime validates original source resolution,
raw ART, metadata, all four palettes, all eight rotations, pixels, frame
geometry and raw deltas. It exposes immutable `readOriginalPcGetUpArt` and
`readOriginalPcGetUpDelta` reads, without a CurrentAid writer.

The local retail import has 19 GetUp frames at 14 FPS, action frame 18, 32
palette/rotation stages and zero raw motion deltas in every frame. The v7
bundle contains 796 files. A genuine original-data server loaded that complete
capture and restored its checkpoint with unchanged initial player pose,
resources, scripts, RNG and native state. This verifies content and restore,
not knockdown execution or native desktop presentation. Older admitted content
cannot gain a GetUp clip by replacing its files, and disposed/foreign content
cannot supply one. New content has a different content identity.

## Authoritative execution and persistence

The actual selected player release has a single-use self-damage claim. Priority5
marks its working19 frame for deferred cleanup. Constructor44D4E0 then performs
its own fresh priority3 scan, ignores that marked slot and registers a distinct62
allocation. The executing callback is never recursively cleaned or freed.

The normal selected-release capability still expires on the mark. A private
World continuation retains the exact invocation, mutable frame, row, Work,
Draft and release token, then the actual newly registered knockdown cell.
Only this continuation permits the remaining damage/sound/effect tail. It does
not borrow a primary NPC Native callback, replace a Source Input actor, or
mint permission from a saved numeric cell.

A private CurrentAid binding joins only the actual selected62/63 event. Raw
CurrentAid and artwork identity are separate:503E50 preserves the raw weapon
selector, while filename normalization maps animations6..19 to no weapon and
no shield. For example, raw FallDown0x280001c1 resolves to the captured artwork
for0x280001c0. `readOriginalPcKnockdownArt/Delta` perform that read without
rewriting the actor word or broadening the separate death/GetUp asset readers.
The client receives an exclusive unarmed FallDown/GetUp pose without corpse,
Flat, NoBlock or Destroyed markers. Raw ready stance is retained on cleanup.

Semantic43EB30 begin/reset/cleanup installs invalidate lighting, including equal
writes. Direct43F7F0 frame advancement preserves its separate path. The same
physical finalizer distinction applies to fidget, stun and death; idle frame
advancement no longer creates an unfinalized semantic light draft. Original
post-interrupt435BD0 registers the genuine combat fidget after GetUp retires.
Nonzero raw body motion remains refused until its physical offset writer exists.

Native17 adds `pcAid.knockdown` and retains distinct attack/knockdown lanes in
PC action DATA. It supports the marked retiring attack overlapping pending62,
the inactive post-interrupt boundary, and active62/63. Restoration rejoins the
held Native image, actual Source generation, references, leases and common
keys. Schema checks alone grant no writer. World73 remains unchanged; protocol34
carries the new presentation. The self-hit delivery used rules118; the current
incoming-hit increment uses rules119. No older
save migration is provided.

The genuine current-content fixture reaches its target through ordinary native
movement. An owned SDK seed4072 then produces actual damage flag80: player
HP30 to28 and fatigue30 to27, without NPC resource/XP-pool or player XP changes.
Applied unpublished undo, later participant failure and exact retry preserve
the canonical state. The original attack retains its original NPC victim.
Cold and warm continuation from post-impact, FallDown and GetUp complete without
repeating damage. A further100 committed idle boundaries preserve resources and
collision/targeting flags; the recovered player accepts and cancels a new attack.

This does not establish Wine audiovisual, GPU or performance parity. Broader
NPC targets, equipment hooks and unconscious/fatigue ownership remain subsequent
integration work. The self-hit continuation requires successful allocation;
incoming hits retain the original request's allocation-refusal behavior.
Unsupported reached owners fault the transaction.

## Evidence

Seven complete function bodies (1,293 bytes) and both 512-byte goal tables match
the preserved executable. Six functions were exported with a fresh bounded
Ghidra batch on an independent project clone; no automatic call following or
full-program analysis ran. Private receipts:

- `local-data/research/2026-11-10-pc-knockdown/attempt1/run-receipt.json`
- `local-data/test-results/2026-11-10-pc-knockdown-primary5851.json`
- `local-data/test-results/2026-11-10-pc-knockdown-content5849.json`
- `local-data/test-results/2026-11-10-pc-knockdown-regression5850.json`

Tests cover lazy original gates, worn masks/order, current/frame AID ordering,
missing art, status exceptions, action-frame advancement, zero-FPS faults,
turn-based gates, exact table bytes, 200 ms replacement, cancellation and strict
saved-authority boundaries. All PC artwork cases run in separate fresh
processes at the existing limits. The prior nonfatal player self-hit still
replays and retires exactly. The earlier kernel/content evidence does not by itself establish gameplay;
the live receipts below cover the selected server slice.

Live private receipts (2026-11-10):

- `local-data/test-results/2026-11-10-pc-knockdown-live-movement5862.json`
- `local-data/test-results/2026-11-10-pc-knockdown-live5888.json`
- `local-data/test-results/2026-11-10-pc-knockdown-cold-warm5887.json`
- `local-data/test-results/2026-11-10-pc-knockdown-replay5894.json`
- `local-data/test-results/2026-11-10-pc-knockdown-replay5895.json`

Earlier incomplete integration runs are retained as diagnostics. Current numeric,
content, client and actual server evidence remain separate; the bounded original
server replays establish this gameplay slice.
