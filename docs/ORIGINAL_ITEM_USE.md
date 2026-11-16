# Original scripted item use

## Current scope

SCR79 `actionUseItem` now has its original operand contract, numeric request,
goal40 table and item-use callback. A targeted **Source-world item action is
still unavailable**. An internal, player-owned registration path now exists;
the original range, approach-planning and geometry callbacks, nested Door11/12
callbacks, native movement start, next-tile observations, movement frames, tile
crossings, center queries and cleanup now run in its common event. One genuine
retail Door approach now validates canonical item parents and completes a
rejected action, including task retirement. The internal NULL-tool skill14
slice now executes real object captures, PC skill modifiers, Portal lighting,
RNG, Fate queries and lock changes in one transaction. Successful lock toggles
and ordinary failed attempts complete their actual tasks; completed state
survives a fresh checkpoint load. Nearby NPC theft witnesses now use real
perception and their CatchingThief attachments; an owned editable TS script
can veto the response in the same transaction as unlocking the Door.
One retail guard also runs the original default notification, records hostility,
enters fight mode and completes its queued facing turn. Connecting that fight
focus to automatic attacks, failed-theft reaction/warning writes, non-NULL
tools, nonempty Trap effects, slip/fall and pending-action persistence remain
unfinished. See
[the current integration evidence](#default-retail-guard-response-state408)
and [lockpicking scope](ORIGINAL_LOCKPICKING.md).
A separate Source lock-state owner is now installed in the selected
Native world; that alone cannot grant item-use ownership. Numeric support must not grant that missing ownership.
Native checkpoints explicitly reject goal40 at both root and child positions
until its defining Source owner joins restoration.

This is separate from item-spell casting and Portal Use38. The converted
Tech Lockpicks and Auto Skeleton Key scripts use SCR79 with skill14 and respective
adjustments5/10. Those facts do not prove a successful lockpick roll.

## Recovered request and continuation

The supplied executable's `00447220:4F` resolves three FIRST objects in actor,
item, target order, followed by skill and adjustment. ScriptEngine retains each
identity before resolving the next operand. Quantifier `every` does not fan this
operation out. Numeric operands use the SDK's existing signed DWORD conversion.

`004352C0` returns0 for a NULL target before admission. Otherwise it checks
`004348E0(actor,4)`, constructs goal40 through `0044D4E0`, writes the target at
`+10/+14`, item at `+20/+24`, skill at `+68` and adjustment at `+90`, then registers
through `0044D520`. Success marks the actual last AnimID through `00436ED0`:
`00436D50` sets `0x4000`, with its clear argument zero. This differs from
`00436CB0`'s `0x400` marker used by other requests.
An NPC requests running only when legacy network mask1 is clear and current
fatigue is greater than8. Other types use `004304C0`. These numeric ports grant
no actor, allocation, item ownership or Source role.

The complete512-byte goal40 table at `005AA5D0` has three rows: `0042BEA0` sets
range1, `00425130` reaches MoveNear8 when necessary, then `00428E10` performs the
item action. The interpreter preserves the item, skill and adjustment while
running its existing MoveNear continuation. A missing skill executor throws;
it never manufactures an inert successful task.

`00428E10` asserts a NULL source and, when target is NULL, falls back to the
frame's item. It reads skill/adjustment before its normal early returns. Off or
Destroyed target/item objects and an item not owned by the actor reject before
skill invocation. It captures actor, target and item in order, then reads the
current frame item again and may replace that captured item. The full
`FFFFFFFF:FFFFFFFF` target sentinel becomes NULL. Frame bits1/2000 map to skill
flags2/1000. `004C7090` explicitly initializes the context LOCATION to0/0;
unwritten padding remains absent. The normal `004C7160` return is ignored.

## Internal Source PC registration

`requestAuthorityOriginalSourcePcItemUse` authenticates the World-controlled PC
and its actual Script draft. It uses that PC's resource and current flag owners
for `canAct`, the World's inactive action-accounting policy, real operand
References, and the shared 216-slot allocator. It does not borrow the selected
NPC's Native/Input pair. The request retains allocation pins and all five native
notifications, schedules the original clock-plus-five deadline, and sets
`0x4000` on the actual slot it just registered. Rollback releases the new pins,
queue entry and allocation with the rest of the transaction.

Notification capture uses the existing transactional Reference batch and joins
its lazy ObjectID, dirty-byte and cache writes to the common action's commit.
Assertions do not re-capture objects. The full-slot capture API's temporary
scratch bytes are discarded: only the native written-byte mask reaches the
goal, preserving absent padding and reserved tails for NULL/Destroyed operands.

The initial branch requires a stationary PC. It can now interrupt the actual
noncurrent PC goal2 through native priority arbitration and its external cleanup
runner. Cleanup resets the standing frame, clears the retired fidget's private
AID binding, cancels its events and frees only its actual common slot. Reuse
preserves that slot's CFC frame interval and advances its generation.

Existing unrelated lanes can remain live. Fidget notification checks use a pure
Reference projection of already initialized mobile IDs, so validation cannot
rewrite IDs or conflict with the new capture commit. Joining a newly mutating
lane's capture prefix is still unsupported. Other PC goals, an in-flight PC
callback, concealed cleanup artwork and detached-pose lifetimes still fail
explicitly. Text/text-floater position hooks need their defining owners too.
The constructor does not move a tool into the PC's inventory or
pretend to validate its eventual skill use: `00428E10` owns that later check.
The explicit internal `headless-pc-item-use-registration-v1` policy selects
`alwaysRun=false`; this is a host setting, not a recovered retail default. The
headless world's NULL legacy local-PC handle does not read desktop modifier keys.

This entry point is for trusted engine integration. No client command or
`queuedItemUse` script host calls it yet. Its diagnostic status says
`executable=false` and `persisted=false`. Reached scenery, motion and skill
callbacks report their missing defining owners with the actual original address;
snapshots and restoration refuse pending goal40.
The numeric scheduler can store the `item-use` lane, but a forged saved lane or
an Attack-frame40 cannot grant Source ownership. Checkpoint versions remain
unchanged because no new saved state is admitted.

## PC movement prerequisite

The selected PC's existing motion owner now preserves weapon selection1 through
Walk, Run, continuation, interruption and the return to Stand. The low AID bits
select equipment; they are not a combat boolean. Movement reads that selection
from the genuine current-word owner rather than keeping another equipment state.

The captured original `missing.dat` proves that this body's weapon1 Walk resolves
to `hmmuwxab.ART` through the missing-art fallback. Run resolves to
`hmmuwxag.ART` through the original action's weapon/shield normalization. Both use
the already verified Unarmed movement atlases while the canonical word retains
weapon1. Combat Stand still uses the separately captured Default/Stand artwork.
The fallback evidence contributes to the motion content identity. A declaration
without both verified movement aliases cannot grant weapon1 motion; its captured
Stand artwork remains available independently.

Motion still uses the same PC location/offset owner, native frame deltas,
crossing checks and common Ground/light/current-word transaction. Preparing,
applied undo and interruption preserve the prior world exactly. An active fidget
must first be retired through its defining Source owner, including when its
current frame is zero. The existing client pose contract already distinguishes
the resolved movement artwork from combat Stand; no protocol change is needed.

The actual original scene verifies combat Walk and Run after genuine fidget
cleanup, preservation of the unrelated NPC action and item-use slot, rollback,
and fresh-host restoration of the earlier idle checkpoint. These are headless
host-owned motion checks. Goal40 now has the executing range/MoveNear planning
adapter described below; its motion/skill callbacks, pending-action checkpoint
and normal player/script dispatch remain unfinished. Rendered and Wine
comparison acceptance remain separate.

The next planning boundary now has a controlled-PC reader:
`readAuthorityOriginalSourcePcPathParameters`. It uses that player's genuine
motion/stat owner, current World combat flags, reciprocal inventory and Source
fire-resistance/effect data. It does not reuse the NPC's Native input capture.
`45F550 -> 4AEB10` returns1 immediately for PC type15; only NPC type16 consults
an AI packet. The player's captured Critter family supplies its biped capability.

The shared `prepareOriginalActorPath` ports `425BF0` in native read order:
immobilization can refuse before other inputs, non-bipeds and door-incapable
actors add their respective flags, concealed actors query effective Prowling,
and fire resistance below45 queries nonzero Strength before adding `0x400`.
Mode1 adds `0x10` only outside combat. Existing flags are retained. The current
NPC native planner uses the same rules with its own authenticated inputs.

The selected PC reader supports the existing ordinary effect64 body without
worn Armor; wearing Armor requires its complete current resistance owner.
Carried starter Armor is still read at its real inventory location. The passive
inventory planning reader now follows the normal item view when a candidate
row omits the optional grid-location override, retaining its reciprocal-parent
and signed-location checks. This fixes a real original-scene planning refusal.

The scene verifies the path flags before and after actual combat, as well as
continued movement, interruption, rollback and earlier checkpoint restoration.
Changed Strength is tested through the genuine progression owner in the owned
fixture. Attribute purchases in the experimental Source movement world remain
refused; this work does not silently enable that separate mutation path.

The parameter reader supplies instantaneous inputs, and the PC-owned observation
below supplies the complete read-only search image. The selected common-event
adapter now owns the admitted Goal40 planning callbacks. Motion and reached
skill services must still join that actual slot before normal item use opens.
Primary path/capability exports are retained privately under
`local-data/research/2026-11-07-pc-item-use-execution/attempt1` through `attempt3`.

## Script API and remaining integration

`ScriptHost.queuedItemUse.useItem` receives retained IDs, signed skill and
adjustment, and the current transaction. AuthorityScripts forwards this optional
host service. It must finish synchronously and return no result; the original
normal request refusal is not a script fault. NULL target is a normal no-op
after all operands have been evaluated. Missing execution ownership and other
faults poison and roll back the script with its original row/opcode.

The Source Server does not install that service yet. The next integration must
complete the remaining PC goal interruptions and MoveNear motion, then implement
the reached skill path and its saved mutable state using the registered
actor/item/target owners.
Adding a numeric table alone cannot make targeted original item use playable.

Executable inspection also confirms that lock handling includes timers:
`00441DD0` schedules timeevent21 at3600000ms when unlocking a previously Locked
object; `00441F10` schedules the same event type at86400000ms when newly jamming
one. Source flags and their prototype objects must remain immutable inputs;
current lock/jam state, timer identity and effects need world-owned transactions
and checkpoints. Crime/AI notifications, skill modifiers, Fate and presentation
must keep their actual ordered semantics. An instant boolean flip would omit
required behavior.

The [lock and timer implementation](ORIGINAL_OBJECT_LOCKS.md) now supplies the
verified transitions, saved Lock21 event and transactional flag owners for
authored worlds and the selected Source Native world. `00441E90` is recovered: every expiry relocks, clears Jammed
and closes the object. Source Door closing and verified unchanged frame0
Container expiry are integrated; reached frame1 Container artwork and Source
item-use execution remain unsupported. This is not positive Source lockpicking
acceptance.

Private primary exports are retained under
`local-data/research/2026-11-07-script-item-use/attempt1` through `attempt4`.
Each uses explicit roots on an independently copied Ghidra project, with the
original executable and input hashes checked before and after. No Source-world
lockpicking, Wine comparison or rendered acceptance is claimed here.

## Earlier item-use milestone verification

All210 selected tests pass with zero skips. Twenty-one are new: fourteen item-use
request/callback/table cases, six scripting cases and one Source-checkpoint
admission case. The goal40 model matches all512 original table bytes. Tests cover
normal constructor refusal, signed operands, running gates, item ownership,
capture order, fallback/sentinel behavior, MoveNear continuation, missing owners
and caught-fault handling. Strict TS7 checks the engine, new tests and modified
checkpoint tests; declaration emission passes.

The literal current engine also runs the actual3,420-entity scene with the
unchanged retail module copies. Both original tech-item scripts return SkipDefault
normally for NULL target, initializing only their normal empty ScriptContext
data namespaces. Targeted use fails explicitly without changing the resulting
nineteen-view world image. Existing immediate Door toggling, pending NPC Use and
three exact nineteen-view public checkpoint roundtrips still pass. A public
checkpoint load with a numerically valid goal40 is rejected, preserving all
nineteen views and the running engine. Diagnostics are empty and teardown is
clean. This verifies refusal and existing gameplay, not positive Source item use.

Private guarded receipts are `2026-11-07-script-item-use-*` in
`local-data/test-results/`; current native3267 is complete. The earlier native3263
harness missed normal empty-data initialization, and native3266 used the wrong
checkpoint envelope path after twelve checks and three roundtrips. Those runs
remain failures, with evidence preserved. Production sources were unchanged
between these real-scene runs.

## Source PC constructor verification

The current original-data check loads 3,420 entities and passes seven named
checks with empty diagnostics and clean teardown. Preparing then canceling a
genuine PC request restores all 21 checked world views exactly, including the
Reference cache/current-ID image. Late RNG faults and reversed clock ordering
also roll back. The committed request has flags `0x4001`, five sparse native
notifications and its exact clock-plus-five deadline. Unsupported replacement,
execution and saving leave that pending allocation intact. A fresh server
restores the original saved 21-view world without inheriting its predecessor's
pending PC roster.

This uses an existing retail Generic healing item to exercise constructor
semantics; it does not claim lockpick-tool ownership or skill execution. No
item is inserted into the PC's inventory. Normal input, MoveNear, skill effects
and pending-action persistence remain unavailable. The private completed
receipt is `2026-11-07-source-pc-item-use3354-native.json`, using literal engine
API `current3352-source-pc-item-use-registration`; guarded inputs and failed
earlier attempts remain in `local-data/test-results/`.

The subsequent interruption check runs normal public PC movement for 11 frames,
then creates the idle through the actual NPC combat path. It replaces a nonzero
PC frame while the NPC attack remains live. Prepare/discard, late RNG fault and
applied-before-publication undo restore all 21 world views. Publication clears
the old frame binding, resets the actual Ground/light presentation and reuses
only the PC slot (generation1 to2, CFC200ms); the NPC state and event are unchanged.
A fresh server restores the saved pre-interruption idle frame and NPC event.
All eight checks pass, with empty diagnostics and clean teardown, in private
`2026-11-07-pc-item-use-interrupt3365-native.json`, literal engine3364.
That earlier registration check did not execute goal40 or expose normal item targeting.

## PC planning observation

`captureAuthorityOriginalPcPlanningImage` now acquires a complete read-only
planning reservation for the controlled player. It authenticates that actual
World, Server, player, draft and the captured map services before reading Source
suppliers. Every request must use the player's real Reference and captured
LOCATION. A copied service header, an NPC mover or an invented starting tile
cannot supply that identity. Ordinary NPC planning keeps its existing admission.

The reservation uses the same complete Reference population, maintained Ground
link order, terrain cells, current artwork, motion offsets, canonical life,
Door/lock state and reached Source/script checks as the existing native solver.
A distinct CurrentAid observation retains the other NPC's actual immutable
pose/word and any registered defender word. Those peers are geometry inputs;
their Input/Native callback or movement capabilities are never granted to the
player. A changed peer, retired world, stale draft or disposed receipt invalidates
the observation. Current admission requires the captured sole Native peer and
no separate NPC Motion writer.

Primary `0041F9F0` confirms that only NPC type16 samples, resets or charges the
NPC search budget. PC type15 uses the same weighted solver while preserving
that entire budget, including expired windows and signed counters. The PC's
mode-zero Trap restriction branch tests either original flag `0x01000000` or
`0x02000000` without reading an NPC party leader. Mode1 still refuses when its
unimplemented network restriction is reached. The Source world supplies its
actual headless restriction policy.

For a reached Portal with a verified absent Unlock attachment, the PC image now
resolves the default permission through the actual Portal service. This retains
its original direction/floor, calendar and local-party key checks. The fixed
solver emits a dependency, the service runs outside that solver, and unchanged
scalar data is replayed with the resulting permission code. Source and Script
proofs close around the service call. Bound Unlock hooks remain unsupported in
this PC path: their effects need a resumable query owner. Open, damaged, Busted,
Jammed and forced-blocking branches keep their original lazy reads.
Concealed light queries and unsupported Scenery goal state remain explicit
refusals too.

This reservation permits up to four searches, matching the bounded MoveNear
planning attempts, but has no Ground write/rewind, common-slot execution or
checkpoint permission. Its owner disposes it at the end of the read-only
scope. The World now retains it through the actual Goal40 planning transaction,
using the Engine's prepared-execution proof after public draft revocation.
Discard/publication release it. The native peer's immutable state is checked
through its own allocation owner, without an NPC callback or Input capability.
The planning transaction changes only its common frame/path bank; it cannot
adopt another PC motion prefix or other physical lane. Physical movement and
skill callback integration remain subsequent work. The existing item-use status
continues to report `executable=false` and `persisted=false`.

Primary exports are retained privately in
`local-data/research/2026-11-07-pc-item-use-planning/attempt1`. Original assets and
retail scripts are unchanged.

The original-data verification loads 3,420 entities and checks PC planning before
combat, alongside the actual active NPC and nonzero PC idle frame, and after a
fresh-process checkpoint restore. Each read-only search leaves all21 checked
world-state views unchanged; copied roles, false starting locations, proxy
requests, disposed images and expired service drafts refuse. Existing combat
Walk/Run, fidget interruption and applied undo still pass. These searches witness
nearby clear routes; weighted detours and Trap/Portal branches are separately
covered by numeric tests. Closed-Portal traversal and queued skill effects are
not claimed as playable. Headless checks are separate from rendered/Wine parity.

Scenes run in separate fresh processes at512MiB heap/8MiB semi-space and the
existing8GiB scene data ceiling. An earlier combined harness retained both worlds
through local motion/AID owners and exhausted its512MiB heap during the final
planning observation. That failed attempt is retained; limits were not raised.

## Selected PC item-use callbacks

The real `item-use` allocation now executes the original Goal40/8/61 tables one
callback/control boundary at a time. `42BEA0` sets range1, `425130` uses the real
captured locations and `425840` object-aware collision, and `427990` writes the
original approach path into that selected slot's physical bank. The native
`4254C0` moving-target maintenance is installed, including its lazy cleanup
boundary; reaching an unimplemented motion cleanup refuses.

A distinct scheduler write port requires that exact in-flight item-use key,
lane, generation and allocation serial. A copied key, another slot, another lane,
an unselected event or an old allocation cannot supply that write permission.
The retained self/item/target pins and original notification bytes survive the
admitted stack. The supported stack is root40, child8 and child61, with an optional selected
Portal11/12 fourth frame. Other children require their defining owners.

`425840` temporarily sets the target's NoBlock bit only inside its synchronous
numeric bracket. No Source flag, Ground ordering, light or render field is
published. Wall class0 remains a hard collision; the original other blocker
classes keep their own meaning. In particular, a Critter's NoBlock bit does not
remove its native life query. Reached permission defaults are supplied by the
World service described above, not an assumed clear ray.

The diagnostic status exposes the current numeric state and physical path,
including through a genuine active draft. It still reports `executable=false`
and `persisted=false`. Native motion and the skill14/tool/Fate/witness adapters,
normal terminal cleanup and pending-action checkpoints remain incomplete. No
client command or normal script service is opened by this milestone.
## Initial callback verification (state397)

Strict TS7 checks pass for the formats, engine and changed tests; all156
selected tests pass in10 fresh sequential processes with no skips. The
engine-only production bundle also builds. The literal validation API contains
728 actual source inputs; it neither replaces Source providers nor mints test
owners. Final source/output hashes are recorded with state397.

Four separate original-data processes load the3,420-entity scene and pass32
checks with empty diagnostics and clean teardown. The nearby original Door is
reached with two ordinary public cardinal moves, then the actual40-range branch
executes425130/425840 through the real absent-Unlock Portal service. It reaches
root40 row2, performItemUse428E10, which still refuses before any skill effect.

The far-target case executes the real40->8->61 stack. Callback427990 writes
8 directions into the selected common path, with ownerDepth1, native starting
LOCATION90220/84132 and target90214/84152. Static-target4254C0 maintenance passes.
At state397, the next boundary was goal61 row5, sceneryContext427640. It refused
without consuming the selected continuation. The near and far checks cover
preparing discard, a late fault with RNG use, and applied undo; the21 checked
world-state views and the Source target NoBlock word remain unchanged.

Existing public movement, NPC combat and PC idle interruption still pass. The
actual combat PC walks10 native frames and runs3, preserving its canonical
weapon selection and the unrelated common slots. A fresh process restores the
previous idle checkpoint and active NPC event exactly, then repeats the PC
planning observation. This is regression coverage for the existing movement
owner; Goal61 does not yet drive that owner.

Private receipts are2026-11-07-pc-item-callbacks3468-native.json through
3471-native.json. At that milestone, ordered scenery/blocker queries and native tile/move callbacks
still needed integration with the PC physical mutation transaction. The next
section records the completed geometry queries. Skill14 execution then needs the real tool owner,
modifiers, light, Fate and witnesses, followed by terminal cleanup and pending
checkpoint support. Normal targeted item use remains disabled.

All runs use project-local scratch/logs. Scene processes keep512MiB heap,
8MiB semi-space and the existing8GiB data ceiling; maximum scene child RSS was
713384KiB. A discarded long-distance public-walk fixture exceeded its285s CPU
allowance before the near test and is not counted as a pass. The adjacent
original Door allows the same branch to be checked within the unchanged limits.
These headless results do not certify rendered or Wine behavior.

## Ordered PC scenery and blocker callbacks (state398)

The actual Goal61 slot now executes `427640` and `4272E0`. Both read the
current artwork, then select the original signed path byte or artwork rotation
according to `path.flags & 1`. A distinct PC image port supplies the same retained
LOCATION, complete Reference population, maintained Ground order and reached
Wall/Portal proofs. It grants read access to geometry; physical movement still
needs its separate transaction integration.

`queryOriginalPcMovementGeometry` reuses the verified `4273B0` scenery and
`440700` Portal classification kernels over that scalar image. The scenery
query exhausts current Walls before the first Portal or reverse-facing neighbor
Walls; a later hard piece defeats an earlier soft piece. Its no-match result
preserves the frame's previous operand. A matched soft piece with no Portal
instead writes NULL. The blocker query retains native flags `5` and only accepts
classification `1`. Neither query reads creature life or invokes Unlock/Use.

A newly selected blocker must resolve to an actual live Reference and Manager
allocation before it enters the common frame. Every nonnull frame operand must
have a retained pin. Immutable frame replacements keep shared pin stamps alive;
discard and applied undo release new captures while preserving earlier pins.
Publication prunes noninitial operands no longer used by any frame. Runtime
checks witness capture, reuse across callbacks, discard, fault, applied undo,
publication and teardown. Normal Goal61 pop and terminal physical retirement
remain subsequent runtime acceptance work.

Strict TS7 checks and all 191 selected tests pass in 13 fresh sequential files,
with no failures or skips. The engine-only production build passes. Retained
Ghidra exports for427640,4272E0,4273B0 and440700 were freshly byte-joined to the
current original executable. No new Ghidra analysis was required.

Four fresh original-data scenes pass 35 checks, with zero diagnostics and clean
teardown. The clear approach publishes its real path, then runs both geometry
callbacks through discard, late RNG fault, applied undo and publication. It now
reaches Goal61 row8, `moveBegin42E9B0`, which remains explicitly unsupported.

The separate blocker scene uses ordinary public moves to the original gate at
[84130,90221]. Its Wall piece26 is outside4273B0's matching piece sets. The
owned fixture clears Locked through the actual Source lock service and verifies
the resulting native type21 relock timer at3600000ms; the gate remains closed. Its
item-use target is the distinct original Window at[84122,90221]. The scenery
callback preserves the tool handle, then440700 selects the closed gate as a new
frame blocker. Both callbacks pass the same rollback checks against 21 world
views. Execution reaches Goal61 row7, `blockerInteractable4284F0`, with that
separately retained Portal. This fixture exercises an unlocked world state; it
does not execute the still-missing lockpick skill.

Existing public movement, real NPC combat, PC idle interruption, combat Walk/Run
and fresh-process idle checkpoint restoration pass with the new pin lifecycle.
The private final scene receipts are pc-item-scenery3482,3495,3486 and3487-native.
Scene heap, semi-space, data and CPU caps remain unchanged; all scratch and logs
are project-local. Earlier fixture assertions and failed probes remain recorded
separately from accepted results.

Next are the PC blocker interaction and Portal11/12 continuations, native
move-start/tile/frame/cleanup callbacks and the actual PC AID/Ground/offset/light
commit. The existing high-level segment mover is not a substitute for those
native callbacks. Skill effects, pending-action checkpoints and normal targeted
item-use dispatch remain incomplete. Rendered and Wine parity are unverified.

## PC Portal continuations and transactional Door constructors (state399)

The real player Goal40 approach now admits Goal11/12 inside its exact
40/8/61 stack. The selected callbacks execute Portal type and closed/idle
checks, actor permission, inverted probes, feedback, Use and post-Use checks.
The same original numeric interpreter preserves arbitrary entry/continuation
state. An active Portal common cell makes the blocker non-idle even if its
current frame is still closed; resuming61 then performs its normal geometry
checks again before reaching the still-missing move-start callback.

Permission uses the actual player service and a proven absent Unlock attachment.
It does not assume a clear permission result. Use has a separate, short-lived
capability minted only by the defining World's selected428A10 callback. A
read-only geometry image or a permission receipt cannot grant mutation. The
service executes the actual attachment and retains the player's identity;
it never impersonates the selected NPC or borrows its callback/Input grant.
Sound uses the actual Server's current muted presentation policy.

Supported Use effects include typed shared data, saved script RNG and UI
messages. RunDefault advances the original control edge, SkipDefault suppresses
it and faults undo the callback transaction. Spatial/Off or attachment changes
that invalidate the retained planning image still require their own supported
prefix; this does not enable arbitrary retail Use scripts or bound Unlock.
Script effects commit at the Use callback boundary. The subsequent4246E0
callback owns the separate Door task submission, as represented by the
original common interpreter's committed micro-boundaries.

PC4246E0 and the existing genuine Native caller share the real Source Door
constructor. It allocates a separate common slot, initializes Goal70 and
retains the original five notifications. Door opening remains a scheduled
native animation, not an instant final-frame update.

The real-scene rollback check exposed an existing constructor bug: direct
notification capture published lazy ObjectID/cache writes during preparation.
The constructor now appends captures to a detached Reference batch and joins
one capture-only receipt to the actual Door/common transaction. Discard, late
fault, applied undo and publication cover that same prefix. Its exact guard
allows only the real Portal constructor cells and unchanged existing physical
payloads. It neither relaxes the PC insertion guard nor creates another
allocation universe. NULL/Destroyed notification padding keeps its original
unknown-byte mask; zeroed staging scratch is not presented as retail bytes.

The owned, readable SDK example is
[`pc-door-use.ts`](../@openarcanum/agate/tests/fixtures/pc-door-use.ts). It installs
a real Use1 attachment, declares validated shared keys, increments a counter,
uses saved RNG and emits a private UI message. Named entry handlers select
RunDefault, SkipDefault or an intentional fault. The fixture is GPL code;
retail assets, generated retail scripts and Source headers remain private.

Strict TS7 checks and all 322 selected tests pass in 21 fresh files,
with no failures or skips. The engine-only production build passes. Eight retained
Ghidra exports were byte-joined again to the actual supplied executable.

Five fresh original-data processes pass 47 checks with zero
diagnostics and clean teardown. Player Use tests cover nested faults, SkipDefault
and RunDefault through discard, applied undo and publication. The separate queue
check also covers a late RNG fault and exact Reference rollback. It preserves the
real50ms Portal-child delay and observes geometry rechecking after12 pops. It
reaches Goal61 row8 moveBegin42E9B0 without consuming that unsupported callback.

The genuine NPC38/12 request uses the same constructor, passes discard/fault/undo
and opens the original gate through its authoritative frames1..3, then enters
Goal72's auto-close wait. It does not require immediate task retirement. Existing
public Walk/Run, idle interruption, real NPC combat and a fresh-process idle
checkpoint restore also pass. Pending player item-use saves remain refused.

Private final scene receipts are pc-item-door3506,3512,3515,3509 and3520-native.
All runs use the project-local launcher and existing caps. The failed pre-fix
cache run and earlier fixture assertion mistakes remain preserved separately;
they are not counted as accepted passes. Maximum final scene RSS was
692476KiB. The owned fixture alone was compiled directly;
the protected retail-script builder and reference executable were unchanged.

Next is the actual PC61 moveBegin42E9B0 and its physical AID/Ground/LOCATION,
offset and light transaction, followed by next-tile/frame/debit/cleanup work.
The existing public segment mover cannot supply those native callbacks.
Skill14 still needs actual tool ownership, modifiers/light/Fate/witnesses,
effects and terminal retirement. Pending-action checkpoints and normal client
or SCR79 targeted dispatch remain unavailable. Status stays executable=false
and persisted=false. These checks do not certify rendering or Wine parity.

## Native PC movement start (state400)

The actual Goal61 row8 now executes `42E9B0` through the existing recovered
`originalAttackBeginMove` and `42EDC0`/`42EE90` timing kernels. The defining World
lends a short-lived capability for that selected player/common/draft tuple.
Copied scopes, a different motion owner and public method shadows cannot supply
it. No NPC callback or Input role is borrowed.

The PC motion owner now distinguishes the common interpreter's native pose from
an ordinary public route segment. The real semantic CurrentAid writer installs
the selected Walk/Run artwork through the world's captured clip content, and the
motion participant joins the existing common, Ground, light and word commit.
The scheduler keeps ownership of path progress and deadlines. An ordinary
segment operation cannot take over the pose; an ordinary tick cannot advance it
a second time. Idle-only saves also reject this active native state.

The callback preserves the previous AID in frame50, selects gait and native
effort, rotates the selected word and resets its frame when the original rule
requires it. It initializes the native extra target for even directions and
retains NULL for odd directions, calculates raw pause then the actual adjusted
frame interval, resets path index/flags and sets slot30. Existing native early
exits precede any new physical reservation. Current Source PC input/content
profiles and the World's declared realtime accounting still bound support.
Concealment skill6, turn movement and the slot400 next-tile prefix remain
explicitly unsupported by this PC adapter.

Strict TS7 checks and all 321 selected cases pass: 319
focused tests in21 fresh files, plus the two opted-in original-data startup and
owner/observer socket fixtures. Both initially skipped lifetime cases passed in separate fresh processes with
--expose-gc; no selected cases remain skipped. The engine-only
production build passes. Ghidra extracted six complete functions and two
explicit raw windows on an independent clone; all bytes were rejoined to the
unchanged supplied executable. A raw window is not a decompiled function.

The real3420-entity move-start scene publishes Walk frame0 at direction3 and
58ms, preserves equipment and frame90, stores the old word in frame50 and keeps
physical LOCATION/offset unchanged at this initial phase. Its actual native
extra target is NULL for this odd direction. Discard, a late RNG fault and
applied undo restore22 checked world/physical views exactly. The actual Ground
word matches the canonical PC word, while imported Visual/Base data remain
unchanged. Public segment takeover, duplicate ordinary frame advancement and
idle-only save admission are refused. The next original callback is reached
without consuming its unsupported continuation.

Existing public Walk/Run, combat Stand, live NPC combat, idle interruption and
exact fresh-process restoration also pass. The three headless original-data
processes pass29 checks with zero diagnostics and clean
teardown; the two separate socket fixtures pass with real loopback clients.
The socket route fixture validates existing ordinary motion, not rendered
acceptance of the new common61 pose. Final receipts are pc-native-begin3528,
3533,3534-native and full3536/full3538.

A separate12-Portal search found no reachable even-direction candidate in its
selected area; it is not counted as a pass. Even-direction extra-target logic
has numeric coverage but no witnessed new PC runtime acceptance here. Two old
geometry check labels in3528 still mention rollback although this new scene
only publishes those earlier callbacks; its new move-start rollback checks
are present and inspected. Earlier geometry rollback evidence remains in
state398/399.

All scratch/logs remain project-local. The Source7 startup fixture is a full
retail scene: a focused-cap attempt failed, then its existing full-scene
profile passed. Loopback listening required execution outside the sandbox.
The route fixture's initial unset opt-in skipped and is not acceptance. Final
heap/semi-space caps stayed512/8MiB and scene data cap stayed8GiB; maximum final
scene child RSS was717248KiB. The protected retail-script builder,
reference executable and Git index were unchanged.

This is motion start, not a completed native approach. The original-data run
reaches Goal61 row1 `nextTileInterrupt4270B0` after the real yield/schedule.
Next are its selected geometry observations, `moveUpdate4305D0`, actual offset
and LOCATION crossings, debit and cleanup through the same physical owners.
The existing public segment mover remains separate. Skill14 tool ownership,
modifiers/light/Fate/witnesses, effects and terminal retirement are still
unfinished. Pending item-use saves and normal SCR79/client targeted dispatch
remain unavailable; status is executable=false/persisted=false. Rendered and
Wine parity for this new native pose remain unverified.


## Native PC next-tile observation (state401)

Goal61 row1 now executes `4270B0`/`427110` in the actual PC common callback.
It reads LOCATION before CURRENT_AID, selects the signed current path byte or
artwork rotation, preserves the crossed-tile early return, and uses the recovered
near-end inequality. Creature queries retain Ground link order and actual
resource life. A living blocker gains a genuine Reference/allocation pin before
being stored in the current frame; it is released through the existing common
transaction. Trap queries and slot400 keep their original lazy order. Reached
Trap restrictions/eligibility and slot400 terrain/collision still require their
defining adapters and fail explicitly.

The retained PC image supplies only creature/Trap masks, bounds and already
loaded sectors. Its normal-game exclusion mask is authenticated by the real
Server factory and reviewed throughout the transaction. Off changes must already
be installed spatially. Query borrows are callback-local and the numeric kernel
releases each acquired borrow on both success and fault. A copied, foreign,
disposed or Native image cannot supply this distinct PC query. Read-only PC
images still cannot authorize Ground writes or rewind.

The real3420-entity scene compares these queries against live Ground membership
at the genuine player and NPC locations, checks living resource facts, invalid
masks/bounds, unloaded coverage, foreign tuples and disposal. It executes the
actual eight-step item-use route at index0, with no next-tile Trap. The false
callback result selects control3, then row2 `moveUpdate4305D0`. Preparation
discard, a late RNG fault and applied undo restore22 world/physical views.
Publication preserves path index/count and the retained blocker. No native
movement frame, screen-offset or LOCATION update is claimed by this observation.

The near-end living-blocker and Trap-effect branches have numeric coverage;
neither is witnessed by this route. The genuine query check observes living
creature membership separately. Slot400, movement frames/crossings, debit,
cleanup and actual skill14 execution remain incomplete. Normal targeted client
and SCR79 dispatch and pending-action saves remain disabled; diagnostic status
continues to say executable=false/persisted=false.

Strict TS7 checks and all139 selected cases pass (137
focused tests in8 fresh processes and two full original-data socket fixtures).
The engine-only production build passes. Three headless original-data scenes
pass34 checks with zero diagnostics and clean teardown, including
existing ordinary Walk/Run, live native NPC combat and exact fresh-process
checkpoint restoration. Four complete functions were independently exported
with Ghidra and byte-joined to the unchanged reference executable. These checks
do not certify rendered/Wine parity or realtime performance of the new callback.

Final receipts are pc-next-tile3549,3550,3551-native, build3552 and full3553/3554;
the complete scoped receipt is engine-current3560-state401. The first3547
harness reversed the table's false/true control expectations. It passed its
preceding rollback checks but failed its final assertion;3549 corrects only that
expectation, preserves all original assertions and uses unchanged engine source.
The earlier inherited geometry labels were also corrected to describe their
actual publication checks. All scratch/logs remain project-local. Heap and
semi-space caps remain512/8MiB, focused data1GiB and original scenes8GiB;
maximum final scene child RSS was725776KiB. The protected retail-script
builder, executable, Git index and HEAD remain unchanged.


## Native PC movement frames (state402)

The actual selected Goal61 row2 now runs the recovered `4305D0` kernel through
the PC's own motion participant. The World lends the same call-local common-cell
capability as movement start, with exact row/address admission. The physical
owner separately lends a synchronous word-step claim to its paired CurrentAid
owner. Those private claims carry the actual content and cell, expire on return
and reject copied owners/scopes before draft or actor suppliers. Public method
shadows cannot replace the defining routes. Ordinary semantic writers cannot
append to the active item-use word draft.

`43F7F0` advances the genuine clip frame, directly stores the next canonical AID,
then adds the next frame's byte-backed motion delta to the private signed32
offset. This raw store does not invoke the semantic setter. A nonzero offset
reaches `4423E0`'s mode0 position invalidation; the frame then clears its own
render147 bit27. Both masks join the existing single light/render candidate.
The common PC motion, Ground, spatial links, lights and CurrentAid commit and
undo together. Imported Visual and Base.offset remain unchanged. Client pixel
rectangles/redraw remain client-owned, as for the existing Native NPC adapter.
Native spatial records now use original-frame even though ordinary route mode
is null. No public route segment is created or advanced.

The kernel preserves actual path/slot flags, frame50 and frame90, performs native
`4B9420` normalization, and retains adjusted timing. The explicitly headless
World's legacy local-PC handle is NULL: the otherwise-unused `40D9F0` read is0,
and a reached sound lookup refuses before local-PC flags, terrain sound or RNG.
Floating, legacy replication, concealment skill6 and other unrecovered reached
operations still fail explicitly. The complete numeric kernel is not a claim
that every Source port has been implemented.

The actual3420-entity scene publishes4 native frames at58ms.
Every new word, frame and accumulated offset is checked against the original
ART bytes, independent of the editable atlas. Preparation discard, a late RNG
fault and applied undo restore22 world/physical views. A real public semantic
setter is refused within the native prefix and the whole draft rolls back.
Published words match maintained Ground; supplier Visual/Base offsets remain
unchanged. The next normalized LOCATION crossing reports its real missing
`43E770` owner and restores the attempted frame rather than consuming it.

This does not complete the native approach. `43E770` needs the PC's actual
terrain/Wading, jump-point, tile-script and spatial/position hooks. The current
NPC crossing owner cannot supply those PC-only operations. The raw-frame,
movement-update, offset, normalizer, location, position-refresh, sector and
cost functions were independently exported as eight complete Ghidra roots and
byte-joined to the unchanged supplied executable. The declared NULL local-PC
handle skips local-camera and local-PC sector delegates; it does not skip the
type15 jump-point or critter tile stages. These must be connected next, followed
by movement cost, Trap/slippery handling, debit, cleanup and skill14 effects.
The frozen data3333 test scene has Travel.json but no OriginalJumpPoints.json.
That missing declaration cannot prove there is no jump at a candidate tile;
crossing integration needs a fresh dataset with matching retail JMP and MapList
suppliers. Tile-script content already comes from the real Ground sources.
Normal targeted client/SCR79 dispatch and pending item-use saves remain disabled;
status stays executable=false/persisted=false. Rendered/Wine parity and realtime
performance of the new native path remain unverified.

Strict TS7 checks and all309 selected cases pass: 307 focused cases in17
fresh processes and two actual Source7 socket fixtures. The production engine
build passes. Three headless original-data scenes pass42 checks, with zero
diagnostics and clean teardown. Existing ordinary Walk/Run, NPC combat, idle
interruption and exact fresh-process checkpoint restoration pass too. Receipts
are pc-native-frame3581,3570,3582-native, checks3575/aid3578, build3572 and
full3573/3574; the scoped receipt is engine-current3580-state402.

The first3567 harness compared structured-cloned diagnostic cell keys by object
identity and failed after its first published frame. The immutable3577 fixture
compares exact slot/generation/allocationSerial; the physical owner's private
actual-key check remains unchanged. All original frame/offset/rollback assertions
are retained. The3577 follow-up also passed its frame/offset checks, then used draft-only
readObjectColor after publication. The final3581 fixture reads the committed
light snapshot instead. Both failed harness attempts are preserved and excluded
from acceptance; no engine changes were needed for the second correction.
The final path audit also caught a duplicated project prefix in the copied
checkpoint fixture. Its exact generated save was moved byte-for-byte into the
intended local-tmp folder and fresh-process restoration3582 passed from there.
The relocation receipt retains both paths and the unchanged SHA256. Only empty
directories created by that fixture were removed. No game inputs were moved.
All scratch and logs remain project-local. Caps remain512/8MiB heap/semi-space,
focused data1GiB and original scenes8GiB; peak final scene child RSS was
728284KiB. Protected builder, reference PE, Git index and HEAD are unchanged.


## Native PC tile crossing (state403)

The selected Goal61 row2 now connects `43E770` to the PC's genuine Motion,
World, CurrentAid, Ground and light owners. A private call-local crossing claim
admits only that actual callback, draft, common cell and PC tuple. It separates
check, LOCATION/OFFSET write and position refresh; copied/proxy owners and phase
substitutions fail before suppliers. The PC never borrows the NPC Native/Input
pair. Public movement does not take over the selected native action.

The raw ART offset and normalized LOCATION crossing remain two ordered spatial
and light operations, each with its own real light-prefix cursor. Coalescing
them loses the interleaved render masks. The final Base LOCATION is installed
atomically through existing party placement; Source Visual and Base.offset
stay unchanged. Position mode1/2 invalidation uses the actual PC word-step
owner, with mode2 light synchronization before the final render mask. The
accepted street crossing is within one sector; a PC sector crossing has not
been witnessed yet.

Position services retain actual terrain, original jump coverage and tile-script
read sets until common publication or undo. A fresh private dataset adds real
MapList and JMP inputs recovered from the installed retail module. Main map 5000
and temple 5017 both have genuine zero-count JMP files; missing files are never
interpreted as empty coverage. Their bytes independently match the unpacked
archive and no selected patch overrides exist. The frozen earlier dataset is
unchanged. Wading-changing destinations and nonempty native jump requests still
refuse until their canonical transition/queue owners exist.

The tile stage uses recovered `4C0980`: the candidate PC location is visible to
the nested Use script while committed Base placement waits for the transaction.
It uses the actual copied-header and shared-state machinery. A nonempty PC tile
script has not yet been witnessed in this full scene, so the empty covered
street hook does not certify arbitrary retail tile effects. Five new complete
Ghidra roots (4101D0,4C0980,4B7CD0,40DA20,40D9F0) were independently byte-joined
to the supplied executable. Inactive action accounting returns 1 without effort
debit. Running-fatigue/damage paths still require their actual owners.

A real applied-undo test exposed a pre-commit-only Engine proof retained across
installation. ScriptEngine now keeps private transaction lifecycle metadata.
The new host-only assertion accepts exactly that transaction's original state
or genuine installed state/revision, checks unchanged planning inputs, and
expires after undo/discard/publication. Original read-only solver proofs remain
strict. It rejects foreign proofs, replaced state and newer transactions; no
phase DTO or public script operation grants installation authority.

The 3,420-entity headless scene publishes 9 actual ART frames and
1 native tile crossing. Preparation discard, a late RNG fault and applied
undo restore 22 world/physical views, including Base LOCATION, Ground order,
lights, words and common path. Publication releases all PC position services.
The next actual center step reaches unsupported `current-tile Trap query` and
rolls back exactly. Trap/slippery handling, native debit/cleanup, complete
MoveNear, skill14 tool/effect ownership, pending-action saves and targeted
client/SCR79 dispatch remain unfinished. This is internal engine progress,
not playable item-use, rendered/Wine parity or performance acceptance.

Strict TS7 checks and 418 selected cases pass in 24 focused files and
two Source7 socket fixtures; the engine-only production build passes. Ordinary
Walk/Run, NPC combat, PC idle interruption and exact fresh-process checkpoint
restoration pass in the new dataset. Three headless scenes pass
51 checks with zero diagnostics and clean teardown. The broader
legacy jump suite still has 9 failing fixtures: read-only registry mutation and
Source admission setup fail before placement. Both failure categories reproduce
with 9 actual pre-change production files, independently of these edits; they
remain test debt, not passing coverage. Detailed receipts are crossing3605,
3597,3598-native; checks3606/aid3602/transaction3603/extra3607; build3599; full3600/3601;
and engine-current3610-state403. Failed3591/3595 attempts are retained. The first
misused the completed-common snapshot boundary; the second found the real
transaction-proof bug, which was fixed and retested. No acceptance assertions
were removed. All scratch/logs remain project-local; existing caps are unchanged.
Peak final scene child RSS was 737368KiB. Protected builder, reference PE,
Git index and HEAD are unchanged.


## Native center checks and complete Door approach (state404)

The actual Goal61 movement kernel now reaches its current-tile `4407C0` Trap
query and `4D71C0` slippery-terrain read through PC-owned services. A private
operation-scoped center claim authenticates the real Motion/World/draft/common
cell before any Server or Ground supplier. It cannot be replaced by an image,
phase label, diagnostic boolean, copied owner or an NPC Native/Input role.
The query captures the actual maintained loaded bucket, ordered handles,
incarnations and flags, including covered absence. Candidate Trap Off must agree
with installed Ground. Borrowed query handles close on success and fault.

The read set is retained through the whole transaction. Ground queries run at
coherent whole-world preflight/apply/undo boundaries; Motion's inner review
checks service identity without querying Ground halfway through its physical
rewind. Actual tile metadata is read lazily only when the kernel reaches the
slippery operation. Air and Critter2 bit1000 keep their original short circuits.
The native numeric kernel still owns path progress, dexterity and saved RNG.
A reached Trap Use1 refuses before pretending to run a script:441980 has
restriction and script-header/profile gates that the ordinary invocation helper
alone does not establish. A successful slip still needs its fall/goal owner.

433270 now follows the actual inactive headless action-accounting policy and
literal effort4. The ignored table argument1 is not treated as the debit cost.
430F20 marks path ownership and does not store its computed Stand artwork.
The real blocked case therefore retains native Walk frame0 and returns from
61 to8 for replanning. It does not receive a fabricated Stand or completed
interaction. The offline -4 schedule reads the real legacy network policy and
consumes one original LCG0..300 draw with the exact native due time.

42B090 is a separate parent/root pose cleanup. Its genuine Goal8/40 cleanup
scope now drives the PC's own semantic current-word and zero-offset setters,
including equal-word invalidation. It cannot retire a different common pose.
Its private operation tag permits only those cleanup word operations, preserves
ordinary-writer isolation and expires on return. This reuses the actual PC
CurrentAid, light-prefix and Ground frame composition. Concealed artwork,
legacy packets and other unrecovered branches still refuse explicitly.
Moving-target4254C0 still reports its missing430FC0 cost adapter:430F20 path
cleanup is not a substitute for that different function.

The unchanged original PC approaches the real locked Door at[84130,90221]
from[84132,90220], using the recovered direction6 route.13 byte-backed frames
cross[84132,90221] and[84131,90221], then finish at the adjacent tile. The center
threshold is crossed with raw offset[-2,0]; exact zero is not required.
The native end step resets it to[0,0], completes path ownership, runs430F20,
then42B090 and returns through Goal8 to the actual Goal40/row2 callback428E10.
That item-use callback is still unsupported and its attempted step rolls back.
Tool ownership, skill14 effects and physical retirement remain unimplemented;
normal client/SCR79 dispatch and pending-action saves stay disabled.

The second real Door at[84130,90220] is blocked by the retained NPC at
[84131,90220]. The test verifies that actual bucket and NPC handle, the original
wait's seed transition and due time, the true row9 debit,430F20 and the pop back
to Goal8. The NPC and PC positions stay intact and replanning remains pending.
Unblocked terminal movement skips row9, so debit acceptance is witnessed in
this separate real blocked branch rather than asserted on an unexecuted path.

Both scenes exercise exact transaction behavior: center and parent pose cleanup
preparation discard, late faults/public Stand mixing refusal and applied undo;
blocked debit discard, late RNG fault and applied undo.22 world/physical views
restore exactly. The new diagnostic center boolean contains no capability and
is never used as permission by the engine.

Strict TS7 checks, 435 selected tests in 26 focused files and two Source7
socket fixtures pass, together with the engine-only production build. Four
headless scenes pass 43 checks with zero diagnostics and clean teardown,
including ordinary Walk/Run, NPC combat, PC idle interruption and exact fresh
checkpoint restoration. Fifteen complete Ghidra roots were independently
byte-joined to the unchanged executable. The nine known legacy jump-fixture
setup failures remain test debt from state403, outside passing coverage.
Receipts are native3631/3643/3637/3638, checks3634/aid3636, build3639,
full3640/3641, primary3644 and engine-current3648-state404.

Failed diagnostics are retained:3614 caught an omitted TS parameter type;
3617 chose a blocked setup tile;3619 completed its public repositioning only
at 255s and hit the unchanged 285CPU limit after starting the native approach.
That slow long-route setup is not performance acceptance.3621 exposed the
real -4 wait's missing network/RNG ports.3625 reached430F20 and exposed the
missing parent42B090.3633 omitted its before fingerprint when a new event ran
row9 directly from a null process.3635 incorrectly expected parent cleanup in
the blocked loop; the native table actually replans through Goal8 instead.
The corrected3643 checks that real branch and retains its original Walk pose.
No original-source pose or NPC was edited to make a fixture pass.

Source files, Git index, HEAD, reference PE and protected script builder remain
pinned. No commits or pushes were made. Scratch and logs remain project-local.
Existing 512/8MiB heap/semi-space, focused 1GiB and scene 8GiB data limits are
unchanged; peak final scene child RSS was 688492KiB. Rendered/Wine parity,
real-time performance, other actor targets, nonempty Trap effects, wet/slip/fall,
Wading changes, nonempty jump requests, sector crossings and full item-use
remain separate unfinished requirements of the active game-engine goal.


## Correct tool operand, ownership and completed task lifetime (state405)

A new full-function export of4352C0 confirms that it writes the tool at20/24,
matching428E10's reads. The previous constructor incorrectly wrote18/1C,
which is the independent blocker operand. `patchOriginalItemUseGoalOperands`
now writes words8/9 and preserves the initialized blocker. A regression carries
the actual constructed tool through the callback's parent check; it cannot
silently become a NULL item and skip validation. The real unblocked approach
now retains a NULL blocker rather than reporting the container-held tool there.
Historical movement receipts did not accept item ownership or skill effects.
No pending Goal40 checkpoint was previously admitted, so no saved task migration
is introduced by this correction.

The genuine selected PC40 row2 now calls the existing428E10 kernel. Its live
World, ScriptEngine draft, common allocation, retained operands and selected
callback are checked before suppliers. Flags come from the actual PC planning
image.4612A0's Inventory/parent query comes from the canonical Ownership owner,
including candidate placement and complete reciprocal holder membership.
It uses passive DATA fences and the captured defining method; a copied owner
cannot inspect foreign providers. A non-Inventory item returns before its
parent field is read. The reached parent read remains fenced through commit,
with the same actual item and parent Reference, then releases on every close.
These facts grant no independent execution or transfer authority.

The original foreign-parent return0 is preserved before object capture, skill
execution, RNG or lock writes. Both Goal40 table outcomes terminate the task.
The owner now retains its exact inactive post-interrupt tail, retires the common
slot and releases its operand leases transactionally before4B4320. Ordinary
noncombat PC state takes the native early return. A reached combat/reaction
fidget still requires its defining constructor; it is not fabricated. The
scheduler's actual pump must finish before accepting another animation clock.
Normal client/SCR79 dispatch and pending-action checkpoints remain disabled.

In the unchanged original scene the PC completes the same13 ART frames and two
crossings to the real locked Door. Its actual Generic operand belongs to a
real Container, so the callback rejects it. The Door lock and script RNG remain
unchanged, and the common task retires. Center, pose cleanup, callback and
retirement preparation discard, late faults and applied undo restore23 views,
including the real calendar. A normal authoritative frame then advances the
other world services before the public save. A fresh process restores every
recorded view exactly. A genuinely carried starter operand passes the ownership
check and reaches the explicit missing440E0 capture adapter; that attempted
step also restores exactly. This verifies the next boundary, not Source skill14
effects or normal player item targeting.

The Ghidra batch independently byte-matches ten complete functions, including
the constructor, registration, parent lookup, capture wrapper, retirement and
post-interrupt functions, against the unchanged supplied executable.4440E0
delegates to443EB0; integrating its actual transactional Reference capture and
its read fences precedes4C7160, lockpick effects and public dispatch.

Strict TS7 checks, 430 selected tests (26 focused files and two
Source7 localhost fixtures), declarations and the engine-only production build
pass. Two headless scenes pass 30 checks with zero diagnostics and clean
teardown. Receipts are checks3670, build3669, full3671/3672, native3682,
owned3685, primary3667 and engine-current3690-state405. The nine known legacy
jump-fixture setup failures remain separate debt from state403.

Failed diagnostics are retained.3653/3654 exposed wrong fixture assumptions:
the selected Generic was carried and this loaded corpus has no loose Generic.
The read-only3656 census established its real Container/NPC parents.3657 then
exposed the constructor's wrong tool offset.3658/3664 retained a stale numeric
blocker assertion, corrected in3665.3663 assumed a frame still existed during
the inactive tail.3673 omitted the completed pump drain;3676 then refused its
calendar-inconsistent manual checkpoint.3679 advanced the calendar but bypassed
AI clock advancement, correctly refused by3681.3682 uses the actual final
authoritative frame.3684 redundantly tried to drain an already idle restored
pump;3685 checks the actual phase. No invalid save was edited or accepted and
no production admission, clock, Source or restore guard was weakened.

All scratch/logs remain project-local. Existing 512/8MiB heap/semi-space,
focused1GiB and scene8GiB data limits remain unchanged; peak final scene child
RSS was 718064KiB. Inputs, Git index, HEAD and protected builder are unchanged.
Rendered/Wine parity, real-time performance, positive Source skill effects,
Trap/fall branches, other actor roles and the major gameplay goal remain open.

## PC capture, skill effects and Portal lighting (state406)

The actual PC40/row2 callback now joins440E0/443EB0 captures with the existing
4C7160 skill14 kernel. It retains canonical tool-parent checks, opaque
same-invocation captured operands and original instruction order. The NULL-tool
path makes six captures and two original LCG draws. Capture masks expose only
native-written bytes; staging scratch does not establish unknown padding.
Full read-only planning closes at the first real capture. Independently consumed
flag, Off, parent and installed-Server-owner reads remain fenced through the
transaction, together with a fresh post-effect ScriptEngine proof. Actual
Reference capture receipts still reserve all lazy-ID/cache writes.

The real scene exposed two composition defects. Color145/render147 cache
updates previously prepared an unnecessary allocation-table candidate; a
strictly color-only private prefix now uses the existing fixed-roster light
finalizer. A lock preflight also reached the mutation-reserving capture host
just to test Destroyed. The new passive Reference projection validates its
actual allocation and raw flags without acquiring ObjectID write permission.
The ordinary capture/ID mutation guards remain unchanged.

Fresh complete exports of4C8430,442520,4DCE10,4DC210,4C83E0 and443EB0 are
independently byte-joined through the supplied PE section table in
`local-tmp/scratch/pc-item-skill-root-2026-11-08/primary3696.json`. The Portal
branch of4DC210 uses requested CURRENT_AID rotation, normalized to an odd
facing. Facings3/5 step the LOCATION before sampling; facings1/7 do not. The
horizontal offset is20 or-20 and vertical offset-10. Failed in-place map-edge
steps retain the input LOCATION. It ignores object offsets and physical ART
fallback rotation. Walls still require their separate gradient/material path.

`native3705` loads the unchanged3,420-entity scene, restores the accepted native
approach, and addresses the same retail Door. A genuine lock-service setup
unlocks it; skill14 with NULL tool and signed adjustment-1000 then witnesses
the original successful **lock** branch. The adjustment deliberately makes
this a success-path test; it does not establish ordinary player success rates.
The real rolls are33/40, brightness254, result flags1 and packet flags9.
Preparation discard, an injected preparation fault and applied undo restore
all23 checked world views. Retry commits the lock and light cache, then
physically retires the common task and operand leases. A complete authoritative
frame precedes public checkpoint save.

`restore3707` restores those23 views in a fresh process, including the saved
RNG, Locked state and cached color. A separate ordinary adjustment0 attempt
against an unlocked target fails with rolls95/68 and flags0, yet returns the
native processed result1 and retires normally. A locked-target retry reaches
the retail notifyNPC6569 witness operation; that explicitly unsupported branch
rolls back captures, RNG, pending unlock/timer and every checked world view.
It is **not** accepted as a successful unlock. Both final headless scenes have
zero diagnostics and clean teardown (18 checks total).

Current verification:140 targeted tests in23 fresh processes, strict TS7
engine/formats/changed-test checks, declarations and engine-only production
build pass. Receipts: `2026-11-08-pc-item-skill-checks3706.json`,
`2026-11-08-pc-item-skill-build3708.json`, `...skill3705-native*`,
`...skill3707-restore*`, and `2026-11-08-engine-current3709-state406.json`.
The historical nine jump-fixture setup failures remain separate debt; this is
not a full-suite clearance. Failed3694/3698/3702 diagnostics are preserved:
they exposed the missing Portal sampler, competing Reference candidate, and
read-only Destroyed validation incorrectly taking the mutation path.

Normal client/SCR79 dispatch and pending Goal40 saves remain disabled;
`executable`/`persisted` status stays false. Non-NULL tool durability/bonus,
NPC witnesses and reactions, other skills/actors, active-task restore,
rendered/Wine parity and real-time performance remain open. Scratch stays in
project-local `local-tmp`; heap, semi-space, data and CPU limits are unchanged.
The overall game-engine objective remains incomplete.

## Theft witnesses and attached TypeScript (state407)

The PC40 NULL-tool skill14 callback now enters `4AEE50` through
`OriginalTheftNotification.ts`. Six fresh Ghidra exports were independently
matched to bytes in the supplied executable. The kernel retains the original
loaded-tile square (radius10, NPC mask0x10000), enumeration order and duplicate
visits. It tests NAME/notifyNPC or guard social class5 before life and
MindControlled checks; sight succeeds before hearing is queried. Only an exact
CatchingThief return of1 permits the NPC response. A missing attachment returns1.

Successful theft and sleeping witnesses reach4A9650. An awake failed attempt
first adjusts reaction by-20, reads hostility threshold packet index10 and
uses4C0CC0 with flags0. The existing4C0CE0 flags1 query is not interchangeable.
Warning availability preserves the two independent45D790 queries. These
numeric branches have focused coverage; their missing Source mutation owners
still fault explicitly and roll back the complete action.

The world adapter uses the installed spatial query owner and an existing
bounded rectangular query. It retains allocation, Ground and Reference checks
through apply/undo, then releases the query on publication, discard or fault.
The real selected NPC reads canonical Native actor state. Unmanaged witnesses
require genuine read-only Resource life/perception proofs; the adapter does
not borrow an NPC execution token to run a PC action.

CatchingThief slot11 executes through the real ScriptEngine with the guard as
attachee, the PC as triggerer/player and the Door as extra. A private World
claim admits only the selected invocation and its current draft. No script or
SDK API grants that claim. Shared typed state, script RNG, attachment changes,
lock timers, native captures and presentation all remain in the same transaction.

The original3420-entity scene reaches guard
`C7509037-6022-4F5C-80D9-7E1C40B6E1C0`, whose NAME6569 matches the Door notifyNPC.
The unchanged guard sees the unchanged PC (sight distance0). Its retail
CatchingThief slot is empty: the default1 reaches the still-missing4A9650
attack response. That is an expected unsupported boundary, not a completed
retail theft reaction.

A separate owned script pack installs readable, strictly compiled TS handlers
in that recovered empty slot through `ctx.game.changeScript`. The veto handler
increments declared module shared data, sends one private PC message and
returns SkipDefault. Real scene runs verify preparation discard, applied undo,
publication and a deliberately throwing handler. All23 checked views, including
RNG, lock/timer, native captures, shared data and common-task state, restore on
rollback. Query counts and sector pins return to zero. The successful action
unlocks the Door, retires its task and saves after a real authoritative frame.
The deliberately adjusted-1000 roll verifies the success branch; it does not
measure an ordinary untrained success rate.

This integration exposed eager allocation of empty shared/player module data
before a later-loaded script declared a schema. Namespace data is now allocated
on access, using the current module schema. Unused namespaces remain absent;
actually used incompatible untyped data still fails validation. Both cases have
regression coverage, including nested calls and rollback.

Targeted player/SCR79 dispatch remains disabled, as does persistence of an
active PC40. Generic tools, other skills/actors, default guard aggression,
failed-theft reaction changes, active-task restore and rendered/Wine/performance
acceptance remain subsequent work. The owned veto is an editable scripting
slice, not permission to omit original guard behavior.

## Default retail guard response (state408)

The actual PC40 NULL-tool skill14 callback now completes4A9650 on the unchanged
retail guardC7509037-6022-4F5C-80D9-7E1C40B6E1C0. Its empty CatchingThief slot
returns1. The same transaction enumerates current party links and alarm rows,
clears the original NPC override bit through its Social owner, constructs a
queued Native turn53, records the PC as last attacker and hostile, and selects
fight mode with the PC as combat focus. EnterCombat13 uses the real script
bridge. No NPC execution token is borrowed during the selected PC callback.

Fifteen explicit Ghidra roots were independently joined to original executable
bytes, including4A9650,433440,4411C0/441260/441310/4413E0,4AE0A0 and the reaction
wrappers. Direct follower lists retain slot order. Recursive enumeration
captures each direct prefix before appending that prefix's recursive child
lists. Combat groups put the original PC roots before their follower lists;
a non-PC group contains that object alone. Group strength includes the leader
and recursive followers, with signed INT32 level accumulation. These are
separate semantics, not a single generic list traversal.

4C0D00 first checks4AFB30's hostility list. On this reached path4AF8C0 has already
added the PC, so both subsequent reaction queries return0 before racial, Beauty
or meeting-memory queries. This is the verified native early return; it does
not supply invented neutral stats or implement an unreached reaction writer.
The guard's current17-word AI packet, authentic health and canonical PC level
then select fight mode through the existing numeric combat rules.

The new turn constructor requires the exact private World/payload/draft claim
and selected PC theft invocation. It uses current Native rotation and genuine
Resource life, admits the original433440 gates, writes initialized DATA+78 and
allocates/schedules53 in the real common pool. Its callbacks execute later
through the Native payload owner. The PC notification-capture finalizer admits
that actual constructor's Native cell while retaining its other lane guards.
Existing-goal interruption and flee/surrender word changes that lack their
owners still refuse explicitly. The committed NPC response projection exposes
immutable memory/focus data, not a mutation capability.

Real3420-entity scenes verify preparation discard and applied undo across24
views, including NPC memory/reactions, physical flags and Native/common state.
The successful default response unlocks the Door and retires PC40. A real50ms
frame changes the guard's AID705699872 to705701920 (rotation4 to5); turn53
retires before saving. A fresh process restores all24 views and advances a
nonzero Native clock before saving again. Queries and sector pins return to
zero; these scenes have no unexpected diagnostics and clean teardown. The
success attempt uses adjustment-1000 for branch coverage, not an ordinary
untrained success-rate claim.

The frame API accepts an absolute monotonic timestamp. Tests use the server's
last accepted timestamp plus the intended elapsed duration. A preserved earlier
harness run supplied50 as an absolute value and advanced no time; its failed
facing assertion is not animation evidence.

A further fresh restored scene runs40 actual100ms frames. The Native clock
advances from13824 to47824, the guard retains its fight focus, and the PC remains
at30HP with no attack goal. This identifies the next integration: the server's
Native AI decision loop currently requires the explicit module-hostile-player
policy; Source notification focus alone does not activate it. Turning and
entering fight mode therefore do not yet demonstrate automatic retaliation.
The next implementation must use that genuine Native AI/request owner.

Receipts are `2026-11-08-pc-theft-response3750-discard*`,
`...response3753-undo*`, `...response3755-commit*`,
`...response3756-restore*` and `...response3759-idle*` under ignored
`local-data/test-results/`. Kernel, owner-boundary and existing combat checks
are recorded in `...response-checks3754.json`. The source data, earlier receipts
and failed diagnostic runs remain intact. No Wine/rendered or real-time
performance acceptance is claimed.

Failed-theft reaction/warning mutation, additional witness/follower reactions,
Generic tools, other skills/actors, automatic pursuit/attacks, active-PC40
restore and normal player/SCR79 dispatch remain open. The engine goal remains
active; this milestone supersedes state407's missing4A9650 boundary for the
verified guard.


## Shared PC action movement service (2026-11-10)

The physical common61 callback service is now named `PcActionMotion`; its
call-local token retains the actual action family, common cell, World, motion
owner and transaction. PC40/8/61 item-use and PC18/79/61 attack approach invoke
that service through their defining callbacks. A numeric path or copied token
still grants no movement permission. The real original-data Portal regression
reaches Walk and its first physical crossing after the extraction. Broader
item-use behavior and earlier verification above retain their stated scope.
See [original player combat](ORIGINAL_PLAYER_COMBAT.md#original-approach-planning-and-movement)
for the attack-owned crossing, undo and completed approach/strike witnesses.
