# Native NPC equipment selection

The original bow wielder can now run its weapon selection and full nine-slot
equipment pass through an explicit Native request and from the immediate AI
entry reached during another actor's melee release. The verified empty
defensive-pool branch now commits the original flee request and starts moving.
Full flee completion and the remaining action branches are unfinished.

The request uses the actor's initial Source declaration, current inventory,
References, ammunition, Resource skills and bound ART content. William Radcliffe retains
his separate Source actor and animation owners. An equipment request creates
neither a selected animation callback nor permission to transfer items.

`OriginalNpcDefenderEquipment.ts` connects the shared `465170` selector to the
original ammo-type (`465CA0`), ammo-quantity (`465820`), weapon-skill (`465D80`),
five-channel damage (`465F70`), basic-skill and range (`465E30`) routines.
The field `0x7e` is ammunition consumption. It is not a minimum actor stat.
The positive-complexity eligibility check uses `4C2690`: PC background `0x101`,
or zero for an NPC.

Weapon/shield eligibility follows `464D20`. Two-handed weapons check the
current shield before both hand-injury bits; other weapons check `0x200`.
Shields reject a two-handed current weapon and either injured hand. The actual
`4650D0` combat AID is composed from current equipment, then the candidate's
weapon/shield bits are changed and that precise ART family is validated.
Unsupported ART families raise an error.

The original Shrouded Hills archer has seven inventory entries. Its equipped
bow reads 25 arrows, Bow level 8 and chance multiplier 65, range 10, physical
damage 1–8 and fatigue damage 1–3. Each of the other three channels reads 0–0.
The selector keeps the currently equipped bow through the native equal-item
return. The nine-slot pass reads target distance once for each slot.

Changed occupied slots, item insertion/removal effects, technical-weapon skill
owners, melee derived damage, thrown weight and nonzero-complexity aptitude
remain explicit dependencies. Their missing providers never become default
scores. The ordinary movement/agenda adapter remains separate.

The equipment checks cover both passes, exact rollback, deterministic replay
and public save/load while idle. They establish populated bow scoring and
unchanged equipment selection. The encounter below additionally witnesses
reaction-driven flee startup. Equipment replacement, client pixels, full combat
and responsive performance remain separate work. Research exports are checked
against the protected executable; this slice makes no new Wine comparison claim.

## Immediate AI during a defender's release

The retained Source read already has the Native archer as its primary actor
and William Radcliffe as its target. Recipient AI reuses that view. It does not open a
nested Source read, manufacture an unselected request or defer the decision
until after the release transaction.

The immediate entry preserves control hooks 16 then 15, goal priority,
eligibility, the nine-slot equipment sweep, dirty-bit clearing, recovery,
consumables and target-decision order. A separate Social enrollment permits
only the Native actor's equipment dirty bits. Source field `NPC_FLAGS` sees
that same transaction's candidate, including clearing `0x42` to `0x02` after
the real unchanged-equipment pass.

`runOriginalNpcFleeDecision` implements `4AAF50`: an existing `0x10000`
defensive-cast marker is cleared without another pool query. Otherwise it
queries defensive category 0 and sets the marker only after successful
selection. Spell selection and cast effects require their real owners.

The retained encounter uses a naturally hit arrow, cancellation of its
archer's attack, then William Radcliffe's actual retaliation. The immediate AI reaches
the defensive pool with a charged carried item (spell 172). Its missing AI
record now excludes it from all categories, following `450090`'s initialization
of ten scores to -1 before the optional fifth header. Present AI text, even
an empty record, stays unresolved. A charged item is not itself a candidate.
The exclusion reads complete, hash-checked spell bytes owned by this Server;
copied, disposed or replaced content cannot supply it.

The item query retains `4CCA30`'s identified/no-PC-leader eligibility branch.
Unidentified items belonging to a PC-led actor still require their real
current-AID type query. Item spell slots remain immutable Source data until
a runtime writer is implemented. Known spell candidates, actual category
item actions and cast effects remain unsupported.

The earlier rolled-back prefix is now followed by a committed whole immediate
AI action on this encounter's empty-pool branch. Other action branches still
require their own operations and witnesses.

Public save/load also permits an idle Native actor alongside another actor's
active Source attack. The Native idle check rejects an attack cell only when
it belongs to the Native actor; the defender retains its own restore checks.
General spell selection, equipment replacement and Wine behavior parity remain
unverified. The `4CCA30` item-eligibility routine and `450090` loader are checked
against the executable.

## Flee request, centered path and first movement

The original `4AC620` handler changes mode through `4AABE0(actor, 3, target)`
before requesting goal 25 through `434980`. It ignores an ordinary request
refusal and leaves its caller's AI packet state unchanged. Native registration
uses the actual releasing Source transaction and paired World/Payload owners.
It creates neither a selected Native callback nor an unselected movement request.
The initialized DATA keeps its original known/omitted fields; only its target
handle pair is patched. The real shared allocation retains flags `0x401`, its
own event at native clock +5 and the original `436CB0` flag update.

Mode 3 includes the complete reached combat exit: two unarmed ART installs and
the target-unlock bit clear. Preserve the original ordering quirk: the nested
exit clears combat from `0x40010` to `0x10`, then the outer mode function writes
its earlier flag word as `0x44000`. The resulting combat bit and unarmed artwork
are intentional original behavior, not a flag correction to invent.

The complete 512-byte tables for goals 25 and 52, including unused rows and
cleanup entries, are matched against the executable. The numeric runner keeps
their distinct transitions and inherited range 9. A root pop may retain delay
`-2` in its cancellation tail; that terminal tail never schedules the delay.

The centered `426A80` path projects range +1 steps away from the threat, writes
the logical frame target, and uses the original normal planner with flags
`0x78` when slot `0x400` is set. It preserves the retained common path bank,
write order, native integer arithmetic and failed-search state. It does not
substitute retreat-path flags or a scripted position change. The movement
callback then uses actual ART frame deltas and the existing authoritative pose
writer. `425760` computes collision flags from actual capabilities before
checking terrain with its separate unchanged zero local.

Movement retains its real pre-write Server/geometry identity before changing
CURRENT_AID. Next-tile membership and its collision child share one complete
population/Ground reservation; the separate query capabilities still validate
their masks, ownership, coverage and current state. Keeping duplicate snapshots
exceeded the diagnostic heap cap. The shared snapshot passes under the same
512 MiB heap limit. Replay observations retain hashes of the 18 state views
instead of keeping full duplicate snapshots across callbacks.

The retained original-data encounter now commits the NPC flags `0x42 -> 0x02`,
mode/artwork changes, goal 25, goal 52's path and child movement goal 5. The first
natural displacement is screen offset `[0, -10]`, with no logical tile change
yet. Public pause/save/load during active flee movement restores all 18 compared
views exactly. A continuation from that genuine moving checkpoint then crosses
a logical tile: packed LOCATION changes from `(90218, 84163)` to
`(90217, 84162)`, with the normalized offset `[0, 16]`. Public pause/save/load
after that crossing also restores all 18 views, including Ground, References,
lights and both actors' retained execution state. Across the startup and
continuation, five public round trips pass with no diagnostics and clean
teardown. This is a bounded clock/scheduler replay, not normal full-frame
gameplay, arrival, client-pixel or performance acceptance. Checkpoint 65,
protocol 23, Native image 7 and rules 91 are unchanged.

## Flee stop, selected-slot interruption and continued movement

The Native adapter now implements `42C240` facing, `4293D0` stop and
`4AF170`/`4AF1D0` refresh. Facing reads the actor before the target, unlike the
attack-facing callback's target-first order. Stop checks the literal NPC mode
using `4AAB00` with a NULL focus-output pointer, clears goal type 25 through
`44E4D0`, then rereads DA before setting bit `0x08000000`. An ordinary false
interruption result does not suppress that last write. Mode 2's complete
The selected `4AABE0(mode0, NULL)` flee reset is now supported through its
original mode kernel and genuine transaction owners, as described below.

`44E4D0` matches root or current goal, not aliases or intermediate stack frames.
It scans live eligible slots in physical order and retains earlier changes if a
later interruption returns false. The selected Native callback rejoins its real
World allocation, generation, serial, subject and mutable payload. `44E2C0`
marks that executing slot with bit 2; the interpreter subsequently cancels and
cleans it. The callback never synchronously frees its own executing allocation.
The same adapter serves the positive partial-path refresh branch. Numeric
tests cover these operations and transaction rollback; this particular encounter
does not witness the facing/stop branch, a partial path or mode 2. The separate
controlled disappearing-threat replay below witnesses facing/stop and mode 2.

A continuation of the genuine saved encounter traverses further logical tiles
to `(90210, 84155)` and reaches goal 5 row 9's literal RET callback. Its
`0x90000000` control terminates the complete `25/52/5` stack through forward
cleanup, cancellation, reverse cleanup and slot release. The planned endpoint
was `(90209, 84154)`: this is a witnessed original-control stop before arrival,
not proof of reaching the destination or leaving the threat radius. The
retained reaction word is still `0x44000`; the different stop-callback branch
was not invoked. Both the entry and stopped public checkpoints restore all 18
compared views exactly, with no diagnostics and clean teardown. The detailed
boundary trace is in the private `npc-native-flee-finish2840` receipt.

Repeated boundary inspection uses a detached, bounded execution view after
authenticating the actual World/Native/Server owners and committed transaction.
It grants no mutation, callback or restore capability. Its actor, payload and
scheduler projections are hash-compared with full checkpoints at each replay's
entry and exit. Full 18-view comparisons remain at critical callbacks and
public save/load. An earlier replay reached its CPU limit while repeatedly
building full checkpoints; shorter segments and the bounded view pass under
the unchanged 512 MiB heap. These are clock/scheduler replays; normal full-frame,
client-pixel, Wine behavior and realtime performance acceptance remain open.

Unsupported branches still fault explicitly: Trap actions, Portal
permissions and active action-point accounting. General pursuit, spell/item
actions and successful arrival need their own runtime checks. Checkpoint 65,
protocol 23, Native image 7 and rules 91 remain
unchanged.

## Obstacle recheck and replanning between tile centers

The stopped checkpoint's complete loaded links contain an original Wall at
`(90209, 84154)`, with more wall edges on the adjacent tiles. The terrain cells
are traversable. This distinguishes a wall edge from a blocked terrain cell.
The original `41F840` greedy solver skips terrain, collision and restriction
queries when path flag `0x40` is set. The flee callback supplies `0x78` for
slot `0x400`, so this planning bypass is deliberate. Movement's separate
`425760` terrain/collision recheck remains active. Do not change the planning
flags or force arrival to make this encounter pass. The original routine and
its raw bytes are checked against the protected executable. Read-only stopped
World inspection preserves Native, Script and Ground snapshots exactly.

The `426A80` callback now also supports a nonzero screen offset. It reserves
direction byte 0, reduces the solver maximum by one and writes solver output
starting at byte 1 in the same physical bank. The returned count is not
increased. A matching current ART rotation selects index 1; otherwise the
original opposite direction is written to byte 0 with index 0. Preserve the
original assembly's quirk: `426DFB` calls the rotation setter, but `426E00`
reloads the original AID for installation, ignoring the setter's return. The
reserved byte is written after installation. The solver's starting LOCATION
is also reread after the earlier maximum initialization.

Focused tests cover both offset axes, matching and reversing rotations, the
ignored rotated return, signed-byte comparison, refused and empty routes,
retained prefixes and an ART-install fault. The Native adapter uses the
genuine selected callback and existing Source word writer; no independent
position change or new allocation is introduced. This noncentered branch
still needs its own real encounter witness. Eight normal
`advanceSimulationAsync` frames from the stopped checkpoint, with entry and
exit public 18-view round trips, pass without diagnostics. A separate current
build runs 16 normal async frames from the genuine moving checkpoint: LOCATION
advances from `(90217, 84162)` to `(90215, 84160)` with natural ART offsets,
and both public 18-view round trips pass. These bounded server checks do not establish
client-pixel, Wine behavior or realtime performance parity.

## A real hit interrupts an active run

The Source defender's release now queries the recipient's genuine live root
headers before requesting a turn. A header-8-zero goal suppresses that turn,
as in the original numeric query. A subsequent flee request can interrupt a
different actor's active movement allocation while the attacker's event stays
selected. The private cleanup role pins both actual common-cell identities,
the retained event and the current transaction. It invokes the existing
interpreter's forward cleanup, cancellation, reverse cleanup and release. It
does not admit an ordinary external cancellation against a selected event or
borrow a fabricated Native planning callback. Cleanup borrows the existing
primary Source invocation and obtains motion content only if its real branch
needs it.

Presentation also preserves effects that precede the interrupted movement.
Combat's brightness query can stage a colour-cache write before cleanup sets
the standing AID and resets the offset. Private same-draft light-prefix cursors
record the position of each actual Native pose setter. One canonical light
candidate replays those prefix segments and poses in their original order.
Cursors contain no readable position and retain owners and transactions
weakly. Copied, expired, foreign, duplicated and reversed cursors are rejected;
the full reference-population review remains active in every common phase.
The separate mask-only commuting path keeps its original restrictions.

The original-data timed encounter (`moving-retaliation2892`) issues a real
RunTo during the defender's attack animation. Its release hits the moving NPC
at offset `[0, -16]`, retires the old run allocation, retains the selected
attacker event and registers goal 25. Original root cleanup correctly resets
the offset to `[0, 0]`; the subsequent `25/52/5` stack produces natural flee
offset `[0, -10]`. Entry and moving public checkpoints restore all 18 compared
views exactly, with no diagnostics and clean teardown. This is a bounded
clock/scheduler witness of movement interruption, not a noncentered flee-plan
witness, client rendering check or performance claim. The intermediate
`moving-retaliation2891` pause probe also had no engine fault, but advanced the
simulation through the release before its event-level observer could inspect
it; it is retained as diagnostic evidence, not the interruption acceptance.

The accepted moving checkpoint also passes 16 actual
`advanceSimulationAsync` frames (`moving-retaliation-frames2893`, repeated on the final code in
`moving-retaliation-frames2899`). LOCATION
advances from `(90218, 84163)` to `(90216, 84161)` with natural intermediate
offsets. Entry and exit public checkpoints restore all 18 views exactly, with
no diagnostics and clean teardown. This verifies the normal server frame path
for this moving encounter; no transport, client pixels or realtime performance
acceptance is claimed. Checkpoint 65, protocol 23, Native image 7 and rules 91
remain unchanged.

The final `moving-retaliation2898` replay repeats the real hit and subsequent
flee/save/load checks with a deliberately throwing public cleanup-method
override. The override is never called: both classification and mutation use
the captured implementation and its genuine private invocation proof. This
prevents an instance or prototype shadow from receiving the internal cleanup
scope. The replay has no diagnostics and releases the complete World normally.

## Standalone flee and a disappearing threat

The genuine unselected request boundary now exposes `434980` separately from
the immediate-AI mode-3 path. It checks actual `4348E0` admission, initializes
DATA25 before priority-3 arbitration, retires the real previous allocation,
adds goal 25 and sets its `0x400` bit after registration. It changes no reaction
mode. The current adapter requires realtime, inactive action accounting and
the original offline policy; unsupported accounting faults explicitly.

The `direct-flee2911` replay uses the original saved mode-2 NPC and a real
RunTo so William Radcliffe's melee misses. Standalone flee interrupts that run, leaves
DA at `0x40010`, and naturally displaces the new `25/52/5` stack by `[-13,-7]`.
The moving public checkpoint restores all 18 compared views. This verifies
construction and movement without a synthetic reaction-mode write.

The selected refresh now runs `4AABE0(actor, 0, NULL)` through the existing
mode kernel. Its private role pins the actual World, Native owner, draft,
selected event, common allocation and original callback row. It borrows the
existing active primary Source invocation. The genuine word writer clears
DA's `0x4010`; original NPC flag transitions use the existing Social writer.
Mode 0 retains focus fields. Its ExitCombat hook accepts the original NULL
triggerer. No caller-supplied callback or recipient invocation grants this role.

In `flee-reset2915`, an actual ScriptEngine draft invokes compiled retail
`2894` using a copied heartbeat header on William Radcliffe. The handler turns the threat
Off. His physical heartbeat remains `1744`; no attachment, source module,
manifest or input checkpoint is replaced. This is a controlled scripting
integration case, not the original campaign binding. The real path refusal
then reaches facing, stop and mode-2 refresh: DA changes from `0x40010` to
`0x08040000`, retaining combat and setting AI refresh. Executing goal 25 is
marked for cancellation and cleaned through the real interpreter. Entry and
post-reset public save/load restore all 18 views, including physical ScriptOff,
without diagnostics; teardown releases the World. This NPC's active-combat
flag is clear, so the NPC-flag/NULL-triggerer ExitCombat branch remains
implemented but not runtime witnessed. Positive partial paths remain unwitnessed.

The first reset replay exposed an incorrect blanket rejection of every Off
actor enrolled in the turn owner, even during unrelated clock or word work.
Enrollment does not establish an active turn. The adapter now leaves life
gates with the operations that actually consume the actor: original `42C440`
and `42C650` inspect spell/life words, while `43EB30` rejects Destroyed bit 0,
not Off bit 1. Original fidget cleanup may therefore install standing artwork
on an Off actor. Allocation, owner, transaction and actual turn checks remain
in place. The failed `flee-reset2912` receipt is retained separately.

The saved reset then passes 16 actual `advanceSimulationAsync` frames in
`flee-reset-frames2916`. The NPC reaches its original idle/fidget goal 2;
DA remains `0x08040000` and the threat remains physically Off. Entry and exit
public save/load restore all 18 views, with no diagnostics and clean teardown.
These are bounded server integration checks, without transport, client pixels,
Wine behavior or realtime performance acceptance. Checkpoint 65, protocol 23,
Native image 7 and rules 91 remain unchanged.

## Living creatures block flee movement

Movement's `425760 ->43FD70 ->43FE00` recheck now reaches `45D8D0` through
the real Resource owner. The predicate is current HP below one. An unconscious
creature still blocks; a corpse does not. The original flag-4 bypass keeps the
life read lazy. Unsupported Source life profiles remain explicit faults.

The actual movement image reserves a queried creature's life only when the
collision traversal requests it. Scenery, next-tile membership and ordinary
collision receipts cannot acquire this capability. The same complete
Reference/Ground/Source/artwork checks remain active. Resource reservations
retain the selected canonical HP, actor census, actual owner, draft, phase,
maximum inputs and exact readonly Source recipe. Unrelated resource changes
and fatigue spending can follow the read without invalidating it. A changed
selected HP or Source projection rejects it. Existing full planning snapshots
retain their complete candidate-prefix checks; the new proof cannot be used
as a full planning proof. Reservations close through apply/undo and disposal.

The controlled original-data replay restores William Radcliffe On using a copied header
of the existing compiled `2894` toggle handler, then issues actual `434980`
away from this genuine paired threat. The route reaches the original living
NPC ending `AF727474` at `(90219,84159)`. Before the fix, `occupied-life2929`
halts on the missing life operation at frame 14. In `occupied-life2937`, all
14 preceding Native-word, clock and goal trace entries match exactly. The NPC
stops at `(90219,84160)`, centers
its offset and returns to idle/fidget goal 2. It never occupies the blocker's
tile. All 24 normal async frames, entry/exit public 18-view round trips and
teardown pass without diagnostics. No input save, Source placement or Native
callback was edited. This controlled script scenario does not change the
original campaign binding or establish client-pixel/Wine/performance parity.
Canonical and readonly Source corpse cases are covered by tests; a real
corpse-passage encounter remains to be witnessed.

## Native door permission and Unlock scripts

Native collision and near-target checks can now call original `4AEB70`
through the world's real Portal action service. An invocation requires the
active Native planning reservation, exact World/Editor/Ground/draft tuple and
the queried Portal's actual loaded allocation. Copied tokens, foreign owners
and unrelated image kinds cannot supply this permission. Windows retain their
original Portal type even when they have no interactive Door controller.

The existing permission kernel preserves the original ordering: damaged
Portal bypass, actor-type check, Unlock event 3, fresh flags, Jammed/Held,
independent-NPC and directional bypasses, then lock schedule and party keys.
The actual compiled Unlock handler runs in the same transaction as the
decision, with the NPC as triggerer. Permission never opens or animates a door.
An unselected Native request exposes this decision to server AI without
creating a synthetic animation callback, goal or paired Source target.

The `portal2954` original-data replay selects 12 distinct window/flag/binding
cases from 78 live Portals. Jammed cases return 2, mandatory locks without a
key return 1, and ordinary locks permit the independent NPC. A deliberately
restored fixture binding installs the unchanged compiled `arcanum:1162` in a
real door's Unlock slot. It returns veto 4 with shared flag 2087 clear, then
allow 0 after a same-draft flag write. This tests the live scripting bridge;
it is not that script's original Caladon campaign attachment. A rejected NPC
operand rolls back a staged flag write and RNG draw with all 18 public views
unchanged. Three public save/load checks, eight normal async frames and full
teardown pass without unexpected diagnostics. The earlier exhaustive
`portal2953` run reached its fixed CPU limit after 77 queries and remains
incomplete; its limit was not raised.

A fresh bounded Ghidra export covers `4AEB70`, directional helper `4AECA0`,
lock schedule `441D40`, script dispatch `441980` and party key lookup `463370`.
Their complete exported function bodies match the pinned original executable.
This is structural evidence, without a new Wine behavior comparison.

The immutable path-search adapter still rejects a reached bound Unlock hook;
it cannot speculate script effects. Hooks that invalidate the current
spatial/attachment reservation also fail and roll back. Native door-opening
goals, opening animation and a witnessed doorway crossing remain subsequent
work. These server checks do not certify client pixels or runtime performance.
Checkpoint 65, protocol 23, Native image 7 and rules 91 remain unchanged.

## Native opening decisions and animation primitives

The common numeric interpreter now includes complete OPEN11, AttemptOpen12,
CLOSE49, AttemptClose50 and portal animation70/71/72 tables. Seven complete
512-byte comparisons bind their callbacks, selectors, cleanup and delays to
the executable. Named frame primitives implement `4F0950` opening, `4F0A90`
closing, `4F08F0` toggling, begin/update/cleanup and automatic-close predicates.
The defining authoritative Portal word/flag writer is still subsequent work;
these primitives do not grant Source or scheduler authority.

Door rotations 0/6 open through frames 4/5/6, while rotations 2/4 use 1/2/3.
Odd requested rotations remain in the raw AID. Windows use 0/1. Opening sets
the original object flag mask `0x430` for doors or `0x420` for windows; closing
clears it at the original terminal frame. Any nonzero frame counts as open.
Single-frame ART remains static. Begin callbacks use the pre-step AID for
their second metadata lookup, preserve unsigned FPS division, update interval
and flags in original order and request the appropriate sound. Zero FPS is
an explicit fault rather than an invented interval. The opening cleanup's
two synchronous toggles and closing cleanup's single toggle are intentional.
Sticky doors do not auto-close. Otherwise goal72 waits 1500 milliseconds,
rechecks combat and living doorway occupants, then replaces itself with71
using the original delay. Numeric timed tests verify those transitions;
they are not an in-game animation or performance certification.

The selected NPC adapter now implements Portal validity, closed/idle and
permission callbacks through the actual frame's blocker selector3. It does
not substitute the paired combat target. `428750` retains inverted permission
semantics, and `4287E0` executes the second Unlock check while ignoring its
result. A bounded, unsaved diagnostic journal publishes scalar observations
only after the callback transaction commits. It authenticates the genuine
Native/World pair and allows inspection after a complete frame; it does not
relax the active-transaction inspection guard.

In the real `portal2976` approach the NPC follows actual RunTo4/walk5 for 65
normal frames and pushes11 at `(90215,84152)`, beside the real door at
`(90214,84152)`. The preceding Native words, clocks and goal sequence match
`portal2975`. Public save/load preserves this selected opening state. The
`portal2979` continuation deliberately installs unchanged compiled1162 in
that door's Unlock3 slot through a public-restored fixture. The committed
journal witnesses `4284A0 ->4284F0 ->428750 ->4287E0`; the last two return1
and0 with permission code4. The real movement terminates, the NPC remains on
the adjacent tile, the door stays closed, and idle/fidget2 resumes. Entry/exit
public18-view round trips, eight settled idle frames and teardown pass without
unexpected diagnostics. The original Caladon campaign attachment is unchanged.

The first approach continued into the unavailable Use operation when a pause
caught up real wall-clock time. The replay now uses the public paused-frame
API to anchor its manual timeline; no Source pose or game clock is replaced.
A subsequent diagnostic attempt correctly refused inspection during an active
frame. Its genuine saved door-state checkpoint feeds the successful replay;
neither incomplete attempt is promoted to a full runtime pass.

Source Use/default-action integration, a Portal-owned animation allocation in
the common216 scheduler, canonical runtime AID/base flags/render invalidation,
checkpoint and client-frame replication, and a witnessed doorway crossing
remain incomplete. The existing instant-frame PC/owned adapter remains a
different implementation path. New Ghidra batches cover the actual queue,
animation, flags, sound selectors and native pop controls; no new Wine behavior
comparison or client-pixel acceptance is claimed.
