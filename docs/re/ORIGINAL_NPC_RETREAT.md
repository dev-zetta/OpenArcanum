# Original NPC retreat and surrender

The separate native retreat planner and its AI action kernel are implemented.
They are connected to the scalar NPC planning image and its existing original
collision/terrain queries. The actual Native `433C80` run-to producer now also
uses the common scheduler and physically moves its actor, with public
Save/Load during the run, followed by verified arrival and Native idle.
The Native actor can now plan retreat at an authenticated request boundary,
then queue the rewritten destination through that producer in the same
transaction. **The Source fighting adapter now connects the automatic tactical
retreat decision to that same planner and producer.**
See [Native retreat planning](ORIGINAL_NATIVE_RETREAT_PLANNING.md) for the
request scope, actual movement and rollback evidence. See [Original NPC run-to](ORIGINAL_NPC_RUN_TO.md)
for the implemented movement and its remaining boundaries.

## Original behavior

Fresh Ghidra exports from the protected retail executable distinguish two
paths that should not be conflated:

- `4AAF50`, used by target decision mode 2, attempts a category-0 defensive
  spell. It toggles the original Critter `10000` bit to space out attempts.
  `4AC620`, reached when ordinary mode-2 action dispatch remains, requests
  mode 3 (surrender) and then `434980` goal 25. The goal table approaches the
  threat through child goal 52. These are documented observations; their
  complete authoritative adapters remain unfinished.
- `4AC7B0` performs tactical retreat while NPC flag `10000000` is set. It uses
  AI packet DWORD 15 as the desired separation, substituting 5 below 2. An
  already adequate distance clears the flag. Otherwise it passes a 100-byte
  direction buffer and path flag `800` to `41F3C0`, then queues `433C80` toward
  the **rewritten** destination. Failed search clears the flag; a normal
  queued-move refusal leaves it set. `433C80` creates goal **4**, requests
  interruption at priority **3**, and uses the rewritten destination. Goal
  4's own table priority is **2**; its aliases include 7, 3 and 55. It must not
  be replaced by the ordinary goal-7 request or a newly invented goal-55 root.

The ordinary pathfinder dispatches `800` directly to `41F6C0`, before its
destination gates, weighted search, partial-count initialization and eight-step
cap. Implementing this as a weighted route toward the threat would change its
behavior.

## Implementation

- `OriginalRetreatPath.ts` tries offsets `4,5,3,6,2,7,1,0` from the direction
  toward the threat. Each destination is projected from the actor by desired
  separation minus current distance. It invokes the existing original greedy
  solver and collision queries, retaining the first longest failed prefix for
  the final retry. It never invokes weighted search or consumes its budget.
- `originalSpellLocationAdvance` implements `4B90D0`: a failed projection
  retains its last valid map location. Its closed-form implementation also
  handles signed nonpositive counts and large counts without an unbounded
  JavaScript loop.
- `findOriginalRunPath` now dispatches an explicit `retreatDistance` request
  through this solver. `searchOriginalNpcPlanningImage` accepts that operand
  only together with flag `800`, retaining the existing exact DATA checks.
- `runOriginalNpcRetreatAction` implements `4AC7B0` through synchronous named
  ports. Its movement output is a queue request, never a direct pose mutation.

Native packet mutations matter. Path `+24` begins as the requested distance;
greedy failure can overwrite it with a partial count. Successful or skipped
greedy paths may leave it unchanged. Successive attempts overwrite a shared
direction buffer without truncating old suffix bytes. Early range refusals
leave `800` cleared, while the final best-prefix retry sees it restored.
The returned destination, flags, count and partial count preserve those
distinctions. The native unsigned flag-1 empty-route underflow is retained in
numeric tests; the actual tactical caller uses flag `800` alone.

## Verification and remaining integration

The initial planner delivery passed 90 named regression cases in fresh,
sequential processes with a 512 MiB
heap and 1 GiB data limit. They cover the new solver/action, ordinary and
weighted planning, projection geometry, collision-image consumption and the
existing action dispatcher. Native corner restrictions correctly rule out
diagonals beside a blocking NPC. Strict TS7 checks and the engine-only build
also pass.

That delivery also loaded the previously accepted combat checkpoint,
advances eight normal asynchronous 16 ms frames to native clock 792960, and
passes public Save/Load at both ends with all 15 recorded views equal. It emits
no diagnostics and tears down cleanly under the unchanged 512 MiB heap cap.
This verified the existing combat scene after the planner change; it did not
exercise a physical retreat.

The subsequent run-to delivery passes 258 targeted cases, strict TS7 checks
and the engine build. In an actual loaded world, the Native actor cancels an
attack and queues goal 4 with exact apply/undo/retry. It then crosses two map
tiles in normal asynchronous frames, resuming the second crossing in a fresh
World from the first crossing's public checkpoint. Each public round trip
preserves all 15 recorded state views. These scenes invoke the authenticated
run-to producer directly; they do not yet exercise the automatic retreat
decision. Subsequent Native idle work verifies final arrival, a complete
standing-animation cycle after a fresh restore, and another idle–run–idle
cycle. Both the run-retirement/idle-insertion transaction and later idle
cancellation pass exact apply/undo/retry checks. All 336 targeted regressions,
strict TS7 checks and the engine build pass; public Save/Load preserves all
15 recorded views. The tested actor uses its own Native pose owner throughout.

Four Ghidra batches used independent project copies, a 512 MiB Java heap and
project-local scratch. Original inputs remained unchanged. Raw function
ranges, assembly and goal tables remain private alongside their receipts.
These exports are static evidence; no Wine behavior or pixels are claimed.

Next, connect the real AI decision to the authenticated request planner and
run-to producer, consuming the returned destination and packet mutations.
The request planner now has its own genuine scope, distinct from a selected
animation callback.
Preserve the separate Native and Source actor pose owners, spatial/light
publication, transaction rollback and public checkpoint rules. Then witness a
complete automatic retreat through the verified conscious running-fatigue,
recovery and post-run idle lifecycle. The Native fatigue component has its own
[implementation and verification notes](ORIGINAL_NATIVE_FATIGUE.md).
The World adapter's explicit unsupported decision boundaries remain.

## Automatic fighting bridge (state410)

The paired Native fighting action now preserves the original saved RNG,
`0x50000000` start and `0x10000000` clear, then uses this real planner and queued
goal 4 producer. Move refusal retains the retreat bit. No direct pose setter is
involved. The separate ordinary mode 2 defensive-spell/surrender path remains
unfinished.

An explicitly owned original-data mod fixture uses retail bowman packet 10;
the unmodified declared guard's packet 4 has zero combat separation. The mod
scenario verifies original fighting selection, all 25-view rollback, a queued
public checkpoint, fresh-process three-tile retreat, flag clearing and attack
resumption. A second fresh process verifies the arrived pose and active attack.
See [Source tactical retreat](../NATIVE_COMBAT_AI.md#source-tactical-retreat-state410)
for the exact distinction between mod evidence, retail coverage and remaining
AI work. Cached Ghidra bodies 4AC180/4AC6E0/4AC7B0 were byte-matched again to the
protected executable for this integration.
