# Original NPC idle and combat handoffs

William Radcliffe's completed attack now retires its real scheduler allocation and
registers an independent goal 2 through the original fidget constructor gates.
Normal server simulation completes this handoff, begins the nearby NPC's idle
animation and saves/restores its running first frame. A new projectile hit now
interrupts that idle, registers and executes the defender's retaliatory attack,
then returns to a new idle goal. The distant NPC's complete failed-begin cleanup
and renewal also work. Full uninterrupted idle playback remains unverified.

## Constructor and actor ownership

The `423560 -> 44E2C0 -> 44CF20 -> 4B4320` path captures the actor before
clearing its native slot. The authoritative transaction finishes the selected
attack event and releases its common key before running the post-interrupt
constructor. Its captured actor and target retain their real Reference and
Manager allocation leases through publication or undo. A private invocation
check permits this captured actor read after retirement; it never authenticates
an actor using a reused slot's new key.

`435BD0` uses the actual NPC type, can-act state, local-turn policy, compatible
goal query, root-header query and current ART animation. `44D4E0/44D3B0`
initializes immutable goal 2 DATA before `424070` arbitration. Initialization
does not allocate a slot. Insertion succeeds only after a real allocation,
five ordered notification captures and the real registration event.

William Radcliffe also has a live damage-effect goal 45. Its header has priority 5 and
nonzero header+8. Original `44E2C0` returns success without changing that goal
for an incoming priority below 6. The constructor performs that decision over
the genuine damage payload. Other positive interruption paths still require
their complete cleanup backend; they are not treated as harmless success.

## Counterattack with an independent damage effect (2026-11-13)

A later original-data player hit reaches a real NPC idle alongside the damage
effect left by William's critical self-hit. The previous counterattack adapter
rejects this combination before registration. Its shared allocator also
incorrectly requires every prior goal to be absent.

The adapter now applies the original priority3 interruption scan to the actual
slots and root headers. Goal45's independent payload and queued event stay
unchanged. Goal2 cleanup runs through its own interpreter; a reached goal53
turn uses its defining animation owner and current metadata lease. Attack18
allocation permits only the authenticated independent effects that remain
after successful interruption. Other primary goals still require their own
completed cleanup. No save or protocol shape changes are needed.

At the saved failing boundary, the corrected replay deals2 HP damage
(NPC22 to20), grants4 XP (81 to85), consumes the selected Fate reservation once
and registers an executable NPC counterattack. The player's HP stays29.
Applied undo and an appended failing transaction participant each restore all50
gameplay checkpoint sections exactly, excluding `savedAt`. Successful replay
preserves the old Damage45 payload and event exactly.

A fresh process restores the combined attack/effect checkpoint and runs normal
asynchronous production frames. The damage effects retire, the NPC completes
its Attack animation and returns to conscious Stand. A second fresh process
restores a paused mid-attack save: all50 sections remain unchanged while paused,
then the attack advances normally. Both runs have zero diagnostics and clean
teardown. This is Source API/scheduler evidence; it does not establish a new
owner-socket encounter, native desktop/Wine comparison or responsive frame rate.
The mixed turn/effect cleanup path is implemented but not separately witnessed.

Private receipts use `2026-11-13-npc-critical-chain-`: `encounter6833` captures
the old failure and exact rollback; `replay6839` verifies the corrected hit and
both rollback paths; `resume6840` verifies complete retirement; `active6841`
verifies active restore and pause; `build6842` is the passing production build.
The strict engine TS7 check and45 focused cases pass (25 original slot-policy
and20 source-PC ownership checks). `replay6836` is a diagnostic harness failure
caused by comparing checkpoint object prototypes; the corrected comparison in
`replay6839` checks canonical serialized data without changing engine code.

## Physical allocation and timing

The original first-free scan considers all 216 slots. The freed attack slot is
not necessarily its result. The real replay observes:

| Item            | Slot | Generation | Allocation serial | Interval |
| --------------- | ---: | ---------: | ----------------: | -------: |
| Retiring attack |    3 |          2 |                 5 |   200 ms |
| New NPC fidget  |    2 |          4 |                12 |   125 ms |

Slot 2 was already free and retained its own 125 ms frame interval. Goal 2
inherits that physical slot history, rather than the retiring attack's 200 ms
interval. Event 446 finishes; event 451 is inserted into PENDING at native clock
`779920 + 5 = 779925`. Slot 3 is free, with its path flag reset to 1. The
secondary damage goal stays unchanged. Pump completion merges the pending
event into MAIN using the existing scheduler ordering.

## Persistence and dispatch

Native checkpoint version 7 accepts PC fidgets and enrolled defender fidgets.
It checks self identity, cell/event linkage, notification operands, unique
fidget ownership and zero extra NPC object operands. A defender's fidget cannot
serve as the PC's current-frame claim. Source restore independently requires
the actual declared defender enrollment and captures its genuine allocation
lease; the DATA codec alone grants no actor authority.

NPC dispatch enters the goal 2 interpreter under the actual selected event.
`42CDF0` reads the actual controlled PC's location for the distance gate. This
World-owned gameplay anchor is separate from the headless legacy local-PC
selector used for audio/UI. At Chebyshev distance 32, begin returns false. At
distance 30, the same registered NPC begins its real retail idle ART.

Begin resets frame zero and reads raw FPS from the enrolled NPC combat ART.
William Radcliffe's `ghmvgxba.ART` has five frames, raw FPS 5, action frame 4 and zero
motion deltas in the observed rotation. `42CF40` advances through the existing
ActorAnimation current-AID owner and canonical word/light/Ground participants.
Nonzero frame motion remains explicitly unsupported. The implemented voice
path retains `4F0ED0`'s headless null-PC early return before sound/RNG access;
the real replay has not yet reached that voice callback.

The retained frame interval is 200 real milliseconds after begin. The common
scheduler applies the existing game-time scale of eight, so the next frame is
due 1,600 native clock units later. It does not treat a 200 ms interval as 200
native units.

`4298D0` preserves combat-first continuation and lazy flags/anchor reads.
Cleanup uses `42B090`, real event cancellation, path owner-depth/bit-zero reset,
physical retirement and the shared post-interrupt constructor. `433270` debits
literal cost **4**, despite the table row argument being 1; the protected
original assembly and decompilation agree. Disabled headless local-turn
accounting returns before AP mutation. PC dispatch retains its own context.

Damage-effect cleanup now runs the same `4B4320/435BD0` gates and recognizes an
already registered compatible fidget. Goal-header tables retain unique IDs.
Creating a new idle goal from that damage tail still requires its physical
retirement adapter. The reached immediate-AI recovery reader also uses the
actual current AI packet's signed D15 healing chance, with the kernel's single
1..100 RNG draw; later unsupported action preparation still faults atomically.

## Cooperative server frames

Production ticks, authenticated pause commands and real-scene harnesses use the
cooperative frame driver. The common scheduler yields an event-loop job after
each complete committed/published boundary. It retains the accepted clock,
event ordering and operation limits. No transaction or callback read scope
survives that yield. Commands/checkpoints wait for completion; overlapping
timer ticks are coalesced. Stop closes delegated generators before disposing
the native owners. Synchronous compatibility helpers execute the same steps.

A synchronous real frame exhausted its 512 MiB heap at a native ranged event.
Splitting its 29 actual committed boundaries completed under the same cap.
The production cooperative path subsequently passed that event and the real
PC Run/idle/checkpoint scene. This is bounded scene evidence, not a general
memory or performance certification.

## Idle interruption by a real hit

The deferred Attack18 request now reads the actual World common payloads.
`44E710` retains the requested aliases, ascending eligible slots and six operand
reads with the original five-equal threshold. `44E8C0` checks ROOT header+12,
separately from priority header+8. The live fidget satisfies the latter query;
it is not hidden or treated as a turn-only owner's empty roster. Mutable attack
operands come from their genuine current root frame.

`424070/44E2C0` then interrupt the genuine noncurrent fidget. Its private
same-request context authenticates the actual projectile, draft, cell key,
generation, allocation serial and retained actor stamp. The projectile stays
selected throughout. External goal2 cleanup cancels the fidget's event, executes
reverse `42B090` and frees its allocation without the event-origin post tail.
The next Attack18 constructor reuses that slot with the next generation and
the real retained frame interval. Other unowned positive interruption paths
still fail explicitly.

The existing ActorAnimation owner records actual word and offset setter order,
including equal writes. Only its real sealed receipt can supply the combined
projectile/defender pose producer. Ground movement, F7 word masks, F9 position
masks, offsets and light-owner updates join one ordered Source transaction.
The light frame permits the defender offset only through this producer; it
does not accept a caller-created operation array as actor authority.

Native damage-effect IDs now derive from content, actor, definition and the
World's allocation serial. Allocation verifies that the serial remained the
same during its read. Undo/load restores the serial, allowing identical replay
without consuming gameplay RNG. These IDs remain data, not pool permissions.
Existing saved effect IDs keep their format and values.

## Verification and limits

The earlier handoff replay remains recorded in
`local-data/test-results/2026-11-06-npc-fidget-scene2514.json` and
`local-data/test-results/2026-11-06-npc-fidget-public2512.json`.

The distant-NPC lifetime replay executes 12 boundaries through failed begin,
cost 4, forward/reverse cleanup, path/event termination and idle renewal. Each
boundary passes apply/undo over 15 state views and identical-event retry. Its
isolated clock does not establish a public checkpoint.

The positive normal-simulation replay uses the existing trusted PC Run handler
for a genuine two-tile route, without teleporting or editing saved state. It
completes that route, begins the nearby NPC idle and advances to frame 1.
Public Save/Load preserves all 15 recorded state views, including current AID,
canonical offsets, common slot/event state and modern AI. The saved cell is
slot 2/generation 5/serial 13 at native clock 785920, interval 200 ms, AID
`0xD0304001`. This uses `loadWorld()` without a listening socket; it establishes
neither transport authentication nor client pixels.

The separate control replay checks actual overlapping frame timestamps,
busy synchronous pause, a deferred unpaused checkpoint rejection, a complete
frame's 15-view public Save/Load and stopping during an active yielded pump.
All accepted scenes tear down their entities, archives and timers cleanly.

Earlier idle-body evidence: `local-data/test-results/2026-11-06-npc-idle-body-far2554.json`,
`local-data/test-results/2026-11-06-npc-idle-body-near-public2547.json` and
`local-data/test-results/2026-11-06-npc-idle-body-control2550.json`.
Preparation is under `local-tmp/scratch/npc-idle-body-root-2026-11-06/`.
The new common-interruption regression selects 333 isolated cases, including
Source lighting and spatial-journal controls; all pass. Strict TS7 and the
engine build pass. The cached 98 function ranges, constructor wrapper and goal
table byte-match the protected executable. Existing 2,411 compiled modules,
five manifests, two SDKs and 2,400 editable retail TS/symbol files retain their
hashes; a fresh full script compilation is not claimed.

Current scene receipts are under
`local-data/test-results/2026-11-06-npc-fidget-interrupt-*.json`:

- `undo2574`: the complete actual projectile hit, fidget cleanup/retirement,
  new damage goal, canonical word/offset and Attack18 insertion pass 15-view
  undo and identical-event retry. A published reference result is captured
  before reloading the real pre-hit save. Quiescent checkpoint guards remain
  intact; no snapshot is taken from an applied unpublished transaction.
- `retaliation2576` and `retaliation2577`: normal simulation consumes the actual
  post-hit public save and reaches attack frames 1 and 2, each with 15-view
  public Save/Load.
- `strike2580` and `release2582`: normal simulation reaches frames 4 and 6.
  The raw retail clip has nine frames, FPS 15 and action frame 6. Its action
  flags change from 81 to 93 and the archer's health remains unchanged. The hit
  roll itself was not captured, so neither a miss nor a positive defender hit
  is established by this particular run.
- `cycle2583`: the attack finishes, cleans up and returns to idle, again passing
  15-view public Save/Load. At native clock 791936, the new idle is slot 2,
  generation 7, serial 20, interval 200 ms, due 791941. William Radcliffe has HP 33/58
  after the two incoming hits (health damage 15 -> 23 -> 25).

The first hit retires idle slot 2/gen5/serial13 and registers Attack18 at
slot2/gen6/serial15, due786437. A new damage goal uses serial14 first. The
complete round trip returns through the same original priority/cleanup gates.
All accepted scenes use genuine `loadWorld()` owners, unchanged 512 MiB heap
caps and no listening socket. They establish no client pixels or transport
authentication. One longer probe terminated with SIGTERM and no final receipt;
its later checkpointed continuations are the accepted evidence.

Preparation and the next saved checkpoint are recorded in
`local-tmp/scratch/npc-fidget-interrupt-root-2026-11-06/CONTINUE.md`.
Physical fleeing, a positive defender hit, full idle playback, client pixels,
general campaign combat and real-time performance remain unverified. Full
production verification retains the prior script-compiler subprocess restriction;
the engine build is checked separately.

## Player damage tail, 2026-11-12

The PC damage-effect tail now follows `4B4320/435BD0` instead of requiring an
existing idle unconditionally. Its queries inspect the PC's actual common
slots, ROOT headers, flags and owned payloads; another actor's fidget grants
nothing. An eligible ongoing PC attack prevents a new idle, and an existing
compatible PC idle is retained. A reached constructor retires the damage slot
under its exact private callback before registering idle through the normal
transaction.

Original-data runs witness a native NPC return hit both during the player's
strike and while the PC is idle. Player HP30 becomes28, the foreground effect
retires without stopping the world, and both resulting saves pass exact
fresh-world restoration. The idle case retains slot0/gen3/serial4 with one queued
event; it does not prove creation or reuse of the damage slot. The subsequent
typed-cancellation case below also witnesses new construction. See the
[player combat receipts and limits](ORIGINAL_PLAYER_COMBAT.md#player-damage-cleanup-during-a-strike-2026-11-12).

Cancel during a PC foreground effect now leaves that effect's state, words and
timer intact. With the primary attack retired and no PC idle present, the
damage tail completes and registers actual idle2 at slot1/gen3/serial8. Fresh
restoration preserves the new idle and its one queued event. Its allocation
follows the original free-slot policy; it does not reuse damage slot2 in this
scene. Applied-failure undo of the new constructor remains unverified. See
[typed cancellation](ORIGINAL_PLAYER_COMBAT.md#typed-cancel-with-a-foreground-damage-effect-2026-11-12).

A new public Attack also retains the independent PC effect through original
priority3 arbitration. A real-data sequence starts and animates the strike,
cancels it, lets the effect retire and returns to one idle. The combined
attack/effect save and completed-idle save both restore exactly in fresh worlds.
See [new-attack admission](ORIGINAL_PLAYER_COMBAT.md#new-attack-with-a-foreground-damage-effect-2026-11-12).
