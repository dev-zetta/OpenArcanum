# Original NPC run-to

The server implements the original `433C80` run-to request for its authenticated
Native actor. It queues goal 4, uses original terrain and collision planning,
turns and advances the real actor through the common animation scheduler, and
preserves an in-flight run through public Save/Load. Arrival now centers the
actor, retires its run and starts its original standing loop. That idle goal
can be interrupted by another run request and resumed through Save/Load.
Conscious running fatigue and idle recovery now use that actor's own Resource
coordinator and original event-8 timers; see [Native fatigue](ORIGINAL_NATIVE_FATIGUE.md).
Automatic tactical-retreat decisions remain subsequent work.

## Request and execution

`requestAuthorityOriginalSourceRunTo` authenticates the paired World and Native
owner before accepting a destination. LOCATION data cannot enroll an actor or
grant mutation authority. It retains the existing transaction and restoration
reservations; there is no alternate pose owner or direct position setter.

The pure `prepareOriginalNativeRunTo` kernel performs admission before reading
the destination. A compatible movement slot receives the original running bit
`40` before comparing destinations. An equal target retains the same common
allocation, generation, event serial and deadline. A changed target retargets
that allocation and invalidates its path.

A new request initializes goal **4** and its target LOCATION, retaining the
initialized frame-`40h` operand of `-1`. Interruption at priority **3** runs
outside the Source read body because it may synchronously invoke cleanup.
`completeOriginalNativeRunTo` consumes the genuine preparation once and adds
the goal only after successful interruption. Numeric kernels grant no actor,
allocator or scheduler permission.

The actual goal-4 table has header `[8, 2, 0, 0, 0, 7, 3, 55]`: eight states,
table priority **2**, and aliases 7, 3 and 55. Its `42B940` callback enables
running when the original carrying category is at most 3. Its `426040`
callback plans through `426500`/`426560` over the actor's actual common path
bank, retaining capacity, maxima, owner depth and unused direction bytes.
Goal 53 turns the actor; goal 5 performs the movement. Goal 4 is distinct from
the ordinary goal-7 request and goal 55.

The `430FC0` crossing callback reads and writes the current selected frame's
`90h` running counter. It is saved with the existing frame state. The native
fatigue thresholds remain in the numeric kernel. The actual Native damage
reader now reads canonical Resource state, and its writer stages the signed
increment, notification and recovery timer in the crossing transaction.
Unconscious transitions still require their original status and animation owners.

## Arrival and Native idle

`continueOriginalActorAfterInterrupt` preserves `4B4320`'s object-type reads,
World local-turn policy, combat short circuit and lazy DB flag read. A positive
idle request retains the exact completed Native event as a private continuation.
After its Source read cursor closes, the payload finishes and retires that
event, then executes the genuine `435BD0` constructor in a fresh request scope
within the same transaction. Constructor queries see the actual freed slot.
The old allocation's leases remain alive through publication or rollback.

Goal **2** uses the existing original table, with header
`[5, 1, 0, 0, 0, -1, -1, -1]`. It stays in the same Native payload and pose
owner as that actor's movement. Its priority is 1 and it contributes no active
combat goals. The historical internal scheduler lane name `attack` does not
change that table priority or count. No Source defender or PC pose owner is
borrowed to animate the Native actor.

The initialized frame-`48h` operand is `ffffffff`. Selector 8 resolves this
operand; it does not request animation 8. `42CDF0` therefore resets the current
standing ART to frame zero and sets its interval from raw FPS. `42CF40`
advances that actual ART, including voice/action markers; `4298D0` decides
whether to repeat. A failed begin follows `433270` with literal cost 4,
independently of the table's argument 1. Active turn accounting and positive
voiced playback still require their respective owners.

The tested Bow Stand already exists in the sealed motion content: five frames
at 5 FPS. No separate invented fidget asset is needed. Actual Native frame
writes retain the existing canonical pose, spatial/light invalidation and
transaction rules. External cancellation omits the event-only idle tail,
allowing the next admitted movement or attack to take over that allocation.

## Transaction correctness

Cancelling a real bow attack exposed an unrelated social-state rollback bug.
A read-only social candidate cloned every NPC's flag sets, invalidating exact
DATA references retained by the Native planning snapshot before undo. Social
publication now retains a set's allocation when its contents and iteration
order are unchanged. Changed flags still receive reversible replacements.
Both positional writes per actor remain present for the existing phase proof.

Rollback errors also retain their underlying cause, including both the
application error and undo barrier when both fail. Rollback validation is
unchanged. This intentionally changes the rebuilt script SDK's diagnostic
code; existing editable and compiled game scripts remain unchanged.

## Verification

The Native idle delivery passed all 336 targeted regression cases in separate sequential processes with
512 MiB heaps, 8 MiB semi-spaces and 1 GiB data limits. They cover run requests,
goal execution, path planning, movement costs, social allocation identity,
checkpoint validation and authority rejection. Strict TS7 checks and the
engine-only build pass. Existing manifests, 2,411 compiled modules (2,399 retail)
and 2,400 retail editable source/symbol files retain their hashes; this is not
a fresh full game-script or production build.

The original-data checks use actual `loadWorld` ownership and normal awaited
asynchronous 16 ms simulation frames under the unchanged 512 MiB heap cap:

- Queueing goal 4 cancels the current attack. Apply/undo restores all 15
  captured state views; publication followed by a genuine retry matches them.
  An equal-target retry retains its common slot and event deadline. Public
  Save/Load preserves the pending goal and its compatible retry.
- The actor moves from Source tile `[84163, 90218]` to `[84162, 90217]` through
  original turn and Run animation frames. Public Save/Load preserves its
  actual location, offsets, animation phase, scheduler and running counter.
- A fresh World loads that moving checkpoint and crosses to `[84161, 90216]`.
  Native location and the physical entity agree; another public round trip
  preserves all 15 views. Both movement scenes emit no diagnostics and tear
  down cleanly.
- Nine subsequent normal frames finish centering, install Stand and replace
  the old run with the actual Native goal 2. Public Save/Load preserves all
  15 state views.
- A fresh World loads that idle checkpoint and advances 65 normal frames. It
  plays standing frames 0 through 4 and resets to 0, retaining its actual common
  allocation, location and centered offsets. Another public round trip passes.
- A subsequent run-to-self request cancels that actual idle goal. Its complete
  apply/undo and published retry preserve all 15 views. Normal frames then
  return to a new idle allocation, followed by another successful public save
  and restore. This verifies the repeated idle–run–idle lifecycle.
- A separate controlled common-event test publishes the exact run-retirement
  and idle-construction transition, reloads its entry state, undoes that same
  event and retries it. All 15 views match both before and after. This isolates
  animation transactions; normal-frame whole-world checkpoint acceptance is
  established by the other scenes above.

Pausing catches the simulation up to wall time. Checkpoint comparisons use
the actual post-pause clock and pose, rather than the last logged frame.
That delivery saved the actor centered on the requested tile with goal `[2]`, after
the complete repeated run/idle lifecycle. Its public checkpoint clock is
817424; the earlier full standing-cycle checkpoint is at 815296.

The prior run-to work used four independent Ghidra project copies and 512 MiB
Java heaps. The idle work reuses protected exports of the constructor, idle
callbacks and post-interrupt routine. A combined proof byte-matches 119
function ranges against the original executable and compares every DWORD of
the current goal-2 and goal-4 tables. Raw exports and scene receipts remain
private. No new Wine or client-pixel comparison is claimed by these checks.

## Next integration

Connect the tactical-retreat decision to the new
[authenticated request planner](ORIGINAL_NATIVE_RETREAT_PLANNING.md) and this
producer, consuming the rewritten destination. The planner now owns its
request scope without impersonating a selected animation callback. Preserve
separate Native and Source NPC pose ownership.

Witness a complete automatic retreat through the movement, conscious running
fatigue, recovery and idle lifecycle. Preserve actual actor ownership when
adding the remaining action, audio, unconscious-status and AI branches.
