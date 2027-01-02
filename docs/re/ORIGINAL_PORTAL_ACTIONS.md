# Original portal actions and script changes

This work extends the bounded [shop entrance](ORIGINAL_SHOP_ENTRY.md) audit.
It separates the original animation-goal algorithm, permission decisions and
physical script attachments from the modern door pose. The production PC/NPC
entry points now use the bounded source goal/permission adapter described below.
The declared Native NPC profile now plays the source Door animation described
below. Combat AP and broader campaign acceptance remain unfinished.

## Server NPC approach and completed Door use (2026-11-07, Rules97)

The server-owned Native NPC Use38 task now checks the complete final path edge
before omitting the Portal destination. The
[NPC approach helper](../@openarcanum/agate/src/server/authority/SourceNpcPortalApproach.ts)
keeps all eight steps of intermediate batches and drops the destination step
only when an accepted batch actually reaches it. The Native adapter uses the
same original solver, Source/Reference owners, collision image and transaction;
it retains the checked target direction in the output buffer without executing
that step. Walls and doorway jambs remain solid.

This is an explicit **server NPC policy**. Byte-matched complete Ghidra exports
show that generic `44D520` passes literal `0` to `44D540`, while `54ED30`'s
selected-actor input path conditionally adds `0x4000` for Portal/Scenery
interaction. Those exports do not establish every original NPC-script caller.
Use38 now sets its own
endpoint-omission bit instead of borrowing the local-input helper. The original
UseObject, MoveNear, NPC search, collision, greedy/weighted path and movement
numeric kernels remain unchanged. Flee25 retains its separate policy.

Two failed candidates explain the distinction. Rules95's target-bypass route
stopped diagonally beside the real jamb and could not pass the near check.
Simply removing endpoint omission in Rules96 let movement open the Door and
enter its tile; arriving Use then selected Close49/50. The 3192 chain and its
extension remain failed gameplay candidates. Rules97 combines a checked final
edge with endpoint omission; neither earlier result is promoted to acceptance.

The literal 3198 original-world chain starts the Halfling Guard at its untouched
original pose and requests Use without a preparatory NPC RunTo or waypoint.
The authored PC spawn initially blocks its first step, so the real authoritative
PC movement handler first moves the player one tile aside and verifies that the
NPC pose is unchanged. General NPC crowd yielding is still open; no collision
rule or saved pose is edited to clear that blocker.

Across six sequential bounded processes, the guard walks and replans, reaches
the cardinal tile LOCATION`(90215,84152)` outside the Door at`(90214,84152)`,
centers there and selects Open11/AttemptOpen12. Portal70 opens the Door, goal72
waits, goal71 closes it, and twelve further whole frames leave both tasks retired. There
are zero runtime diagnostics and clean teardown. Thirteen public save/load
roundtrips compare all nineteen state views exactly; five fresh-world
continuations also compare the producer's exact Native image and PC placement.
Each process retains the 512 MiB heap, 8 MiB semi-space and existing data ceiling.

All 77 focused cases pass: 17 planning, 10 UseObject, 18 MoveNear and 32 authority
cases, with zero skips. Strict TS7 formats/engine/test checks, declaration
emission and the production engine build pass. The literal runtime has 720
hashed source inputs; transformed diagnostic bundles are excluded. Native9,
schema67 and protocol24 remain unchanged; Rules97 rejects previous rules
identities. The protected retail-script compiler was neither edited nor run.

Admission in this witness is a trusted engine task, not recovered player UI or
network authentication. Rendering, matched Wine NPC interaction/timing,
interactive performance, general crowd avoidance and the concurrent Door-task
contention described below remain open. The separate Wine Temple-door/map
transition witness is documented in [the oracle notes](../ORACLE.md#temple-door-reference-save-2026-11-07).

Private evidence: `2026-11-07-npc-native-portal-full3198-chain.json`,
`2026-11-07-npc-native-portal-qa3199.json` and
`2026-11-07-npc-native-portal-primary3186.json` under
`local-data/test-results/`. The preserved attempts and literal harness are under
`local-tmp/scratch/npc-native-portal-approach-root-2026-11-07/`.

## Historical interaction policy and budget recovery (2026-11-07, Rules95)

The Rules95 server-owned Native NPC Door request retained slot`0x4000`, in
addition to its existing constructor bits. It borrowed54ED30's noncombat
Portal input policy; Rules97 above separates that controller from server NPC
tasks. Original54ED30 applies the bit both through44D540 and through the
post-registration436ED0→436D50 route. The latter ORs the flags into the actual
slot. Player selection, keyboard and legacy-network controller coverage was
not established. Combat interaction is refused; the recovered
actor Spell`0x20000` gate returns false. Flee25 keeps its own constructor policy.

The Native host also joins423560's callback-budget exit. At101 callbacks it
calls the actual4B7C90 owner, then the numeric process cancels, cleans frames in
reverse order and frees its allocation. It returns before the normal event's
post-interrupt idle tail. A private budget proof authenticates the actual
100→101 transition and each installed reverse-cleanup boundary. The common
scheduler reservation remains genuine until retirement; it is not substituted
for the original current-table index, which423560 clears before priority6
interruption. Caller-supplied phases and copied callbacks grant no cleanup.

Original-world3135 starts from the untouched NPC pose, reaches that budget,
retires the blocked Use and keeps the server running. A subsequent genuine
RunTo moves the same NPC. Saves after retirement and during the new movement
compare all nineteen state views exactly. There are no runtime diagnostics and
teardown is clean, under the unchanged512 MiB/8 MiB limits.

**Door arrival remains incomplete.** Unedited Rules95 saves continue through
3136→3139→3140→3141. Use is requested twelve tiles away, walks its eight-step
batch, replans three steps and stops at LOCATION`(90215,84151)` beside the Door
at`(90214,84152)`. The near check refuses; the next path has zero steps, goal6
waits and the actor task retires. The Door stays closed. Eight cumulative public
roundtrips compare nineteen state views; subsequent idle frames and teardown
have no runtime diagnostics.3141 exits1 because its intended open-Door
acceptance condition fails. It is not a successful Door-use gameplay test.

A separately labelled, transformed diagnostic bundle3143 restores that exact
save and logs unchanged near-collision control flow: target terrain returns0,
rotation is2, and traversal returns a nonnull class0 blocker. The saved genuine
Reference table identifies it as Wall prototype1024, original
`Arcanum/maps/Arcanum1-024-fixed/88181048705.sec`, record offset70305,
record length83, SHA256
`81d4f4b40f79711d70eeb1d87767a717d0283bb9161f1e9ba78d91d5e9338295`.
This identifies the next geometry/retail-comparison case; it does not establish
that the wall or its collision should be removed. The diagnostic bundle is
excluded from runtime acceptance. No new Wine gameplay or pixel parity is
claimed.

TS7 engine/formats/desktop checks, declaration emission and the production
engine build pass.145 focused numeric/checkpoint tests and32 authority tests
pass, as do14 oracle unit cases. All4305 supplied reference files remain
unchanged. Five existing Ghidra exports were byte-matched to the original PE.
Native9/schema67/protocol24 layouts remain unchanged; Rules95 rejects previous
rule identities. The protected retail-script compiler was not run.

Private evidence is indexed under
`local-tmp/scratch/npc-native-portal-interaction-root-2026-11-07/` and
`local-data/test-results/2026-11-07-npc-native-portal-interaction*`.

## Concurrent Native Door tasks and UseObject (2026-11-07)

The supplied executable's `004246E0 → 0044D520 → 0044D540 → 0044D730`
route requests a fresh common allocation. It does not interrupt or reuse an
existing Door animation. The engine now retains one canonical Door record
(current AID, object-flag deltas and revision) with independently scheduled
Portal70/71/72 payloads. Each payload owns its own physical slot, generation,
allocation serial, copied DATA, notifications, continuation and deadline.
Dispatch reads the current canonical Door state in actual scheduler order.
Retiring one payload leaves the other payloads and Door state intact.

An engine-owned authoritative request admits UseObject38 for the declared
Native NPC and an actual same-map Door Reference. It retains the interaction
operand separately from the combat-target input cursor. The complete original
six-row table selects Open11→AttemptOpen12 or Close49→AttemptClose50;
closing dispatches no opening Use hook. Callback `00428930` selects range1
for Container/Pc/Npc and range2 for other types. `0042BE50` copies the selected
target into the block operand. Nearness uses the existing original distance
and collision primitives, including temporary target exclusion. A real close
callback checks Off, Destroyed and MagicallyHeld, with a retained Source and
allocation preflight. The higher-level request is an engine entry point;
the original UI caller has not been claimed as recovered.

The numeric interpreter also accepts the original root replacement into11/49
and AttemptOpen12's root `31000000` preserve-path pop. Native checkpoint9 and
world schema67 store each Door's `cells[]`; an empty array retains a completed
Door without resurrecting a task. Empty cancellation tails retain their real
selected cell with zero goal contribution until physical release. Old layouts
are rejected. Protocol24 is unchanged because its Door-frame projection has
not changed. Rules94 adds the MoveNear execution described below to this
execution and persistence policy; the recorded3086 replay used Rules93.

A request failure before the finalized World participant installs now takes a
separate validation path. The private Native/Payload owners must still hold
their original states, and the actual common receipt and all World rosters must
prove the uninstalled prefix. Fully installed and undone work continues to use
its existing undo proofs. A caller-supplied phase or copied token grants neither
path.

The private original-world replay `2026-11-07-npc-native-portal-multi3086`
continues untouched public saves from a fresh RunTo. It admits Use38 at actual
Door frame1, verifies a discarded request and a participant failure before
World installation against all nineteen state views, and rejects a foreign
target without invoking its getter. Portal70 retains slot1/serial1; Close71
receives slot2/serial3. Public save/load preserves both payloads exactly, and
twelve subsequent whole frames complete without runtime diagnostics and with
clean teardown under the unchanged512 MiB heap limit.

**Contention remains under investigation.** In this engine-owned request
sequence, both tasks remain active and counteract each other at frame1 with
matching125ms intervals. The replay proves distinct allocations, shared state,
rollback and persistence; it does not prove a completed close, cancellation,
retail UI reachability or Wine/pixel parity. The original UI admission and
cancellation policy must be verified before enabling this case through player
controls or treating the contention as resolved.

Player Use integration, non-Door live Use
targets, Window execution, active AP/legacy multiplayer rules and sound
presentation remain subsequent work. The original numeric non-Portal branch
is covered separately from the admitted Native Door runtime.

## MoveNear8 and persistent approaches (2026-11-07)

`OriginalMoveNearPath.ts` implements the supplied executable's `00427990`
planner and `004254C0` target maintenance. The complete512-byte goal8 table at
`005A69D0` matches SHA256
`4bd47839655485edd7a37031f1bcf46713a8d7dd7058c7b9b8dba89f8568bdb6`.
Native Use38 can now push8 and movement61. The actor's interaction Door is a
retained Reference independent of its combat target. Native admission currently
supports real Doors; the numeric planner's other object types confer no Source
or mutation authority.

The original planner has distinct behavior from ranged approach4280D0:

- Every425BF0 call uses mode1. Initial attempts retain the original endpoints;
  retries install the provider's rewritten endpoints. Positive range trimming
  occurs only on the original retry branches.
- Container2, Scenery3, Pc15 and Npc16 temporarily receive Off, use a zero
  effective range and require more than one step. The original fallback can
  perform four searches using the same PathData and output buffer. Its early
  refused retry precedes the Off clear; numeric tests preserve that ordering.
- Maintenance4254C0 checks the target LOCATION without the ranged planner's
  continuation, ray or weapon queries. It executes430FC0, ignores that return
  value, copies the fresh parent counter and then updates path and slot flags.

The Native430FC0 owner is shared by its actual movement and maintenance call
sites. A running-fatigue claim authenticates the real caller, goal and row;
maintenance does not impersonate a movement callback. Debit433270 ignores its
table argument1 and calls4B7CD0 with literal4. The joined server branch uses
the actual disabled action-accounting policy; active AP accounting is refused.

Scalar Door reads now reserve the actual Door Source token, Reference,
allocation, raw fields and ScriptEngine state. Apply preflight closes those
owners. Reading type, LOCATION or flags grants no collision query, permission
or writer. Full collision images are acquired when a collision is reached.
This avoids repeatedly materializing whole-population collision read sets on
the initial distant-Use event. Three earlier512 MiB heap-limit failures remain
diagnostic evidence; the later scene runs retain the same limits.

The private replay chain3118→3119→3120→3121→3123 starts from untouched original
data, performs a genuine RunTo, then requests Use from its reached pose twelve
tiles from the Door. A foreign target invokes no getter. A discarded request
and an injected participant failure before World installation preserve all
nineteen checked state views. Public saves preserve the approach before its
first event, during walking, after replanning and during Portal animation.
Cold restores retain the exact Native image. The NPC walks, consumes a partial
route, replans, opens the blocking Door through11/12/70, completes38 and then
continues for twelve whole100ms input frames. The final replay has zero runtime
diagnostics and clean teardown. Intermediate runs stop at their declared wall
budget and are continuations, not complete gameplay passes.

**The final Door is closed.** Movement opened it before arrival; the subsequent
Use38 observed an open Door and selected49/50/71. This verifies the literal
control flow, movement, animation, ownership and persistence. It does not verify
the intended user-facing action of opening a Door from a distant click.

At Rules94, the original UI caller54ED30 supplied a missing policy: its
noncombat Portal branch selects38, marks a local flag and ORs slot4000 into
44D540's constructor flags. That engine-owned NPC Use supplied400, without
claiming that UI constructor. Planner427990 uses4000 to choose its initial path
flags and suppress retries. Rules95 joins that specific policy as described
above; the complete player input controller remains unimplemented.

A Rules94 request from this NPC's original initial pose reached a blocked first
step and the then-unjoined100-callback budget-interruption owner. The diagnostic3117
bundle logs scalar movement ports through an explicitly marked instrumentation
transform; it is not runtime acceptance. Primary423560 logs/asserts at101,
calls4B7C90, clears its selected index and interrupts the real slot with priority6.
Rules95 now joins that cleanup through the private ownership proof above. Wine input
did not reach gameplay in this cut; visual and performance parity remain
unverified.

## Native NPC Use integration (2026-11-07)

Selected AttemptOpen12 now executes callback `00428A10` against the Portal
retained in the common goal's block selector. It uses the actual Native actor,
Reference allocation, movement image and current ScriptEngine transaction.
The realtime `004B7CD0(actor,2)` branch performs no AP debit. Active-turn AP
accounting is still unsupported. The `00425840` collision check temporarily
excludes the target through an invocation-local NoBlock view, restores that
view before Use1, and leaves imported object flags untouched.

Permission and Use have distinct, expiring capabilities. Use also requires the
Native owner's currently selected callback; an independent permission query or
planning image cannot execute it. Use resolves the current attachment after
earlier Unlock effects, passes the NPC as TRIGGERER and EXTRA, and preserves
normal veto effects. A fault rolls back the transaction. The shared hook
supports pending attachment changes, RNG and scheduled calls in that draft;
the Native planning image still refuses attachment or spatial changes that
would invalidate its retained object view.

The headless original-world replay resumes the genuine RunTo-selected door
checkpoint and installs unchanged compiled SCR1162 into that door's Use1 slot
as an explicit test fixture. Its original Unlock slot remains unbound. The
committed native journal witnesses permission0, replacement11→12 and Use0;
the NPC stays adjacent, returns to idle and the door stays closed. Two public
save/load comparisons cover18 state views, with eight settled idle frames,
zero runtime diagnostics and clean teardown. This fixture does not establish
SCR1162's original Caladon attachment. Private receipt:
`local-data/test-results/2026-11-07-npc-native-portal-use2995.json`.

## Native Door animation and persistence (2026-11-07)

Successful selected `004246E0` now queues a Portal-owned goal70/71 in the real
shared216-cell scheduler. It copies the current actor frame's160-byte operand
range, preserves unknown padding, then installs the Portal artwork and actor
parent. All five reference notifications come from the actual registry. Static
NULL ObjectIDs acquire their positional identity through verified complete SEC
ordinals; that narrower counter certificate grants no Find or cache chronology.

The World owns canonical current AID, object flag deltas and render invalidation
state separately from imported Visual/prototype data. The numeric70→72→71
continuation preserves the original deadlines, physical frame interval, common
event order and goal contributions. Opening/closing writes flags`0x430`; the
movement image reads those instance deltas. Auto-close queries the actual loaded
creatures and current life state. Client snapshots carry the authoritative frame,
so presentation follows intermediate frames as well as the final pose.

Private `scripts/import/import-portal-art.mts` copies605 original Portal ART files and
their MES table from the local archive into the selected data root. The loader
checks source hashes and the converted atlas's frame count, FPS, flags and resource
path. Repeating an identical import is a no-op; an edited source is refused.
Already converted source atlases are required. Run through the local launcher:

```sh
npm run local -- node scripts/import/import-portal-art.mts ARCHIVE DATA_ROOT FRESH_REPORT
```

The shop replay follows an actual fresh-start Native RunTo, then resumes its
unchanged public saves. It witnesses Door frames0→1→2→3→2→1→0, passage through
the door's cell to its other side, retirement of the Portal cell and eight
settled frames. Mid-opening and closed-state public roundtrips compare19 state
views exactly, including Door snapshots; a separate fresh host restores the
closed Native image exactly. The successful run has no runtime diagnostics and
clean teardown. The preceding selected Use is inferred from its guarded actual
Portal70 submission; that diagnostic journal is not persisted by checkpoints.
The private receipt is
`local-data/test-results/2026-11-07-npc-native-portal-queue3047.json`.

Checkpoint schema66, Native image8, rules92 and protocol24 retain the Portal
continuation and retired instance state. Restore enrolls the genuine Portal
allocation lease. The authenticated Native mover uses cell occupancy when
restored: Walls and Portals define edges, rather than filling their entire cell;
the native critter-bypass rule remains in effect. Terrain and bulk objects still
block occupancy. Ordinary PC and AI restores retain their grid policy.

Native Window execution and the original external cancellation route,
turn AP, legacy multiplayer branches and sound playback remain unfinished. The
current source host uses its explicit muted sound policy. This headless scene
and client frame test do not establish Wine visual parity or performance.

## Original control flow

The inspected executable is SHA256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Read-only Ghidra exports and byte-backed goal-table inspection are retained
privately under `local-data/research/original-door-actions-2026-10-17/`.
The public implementation contains named algorithms, rather than copied native
tables or retail assets.

Native UseObject 38 selects Open 11 for a closed portal and Close 49 for an open
one. AttemptOpen is 12; AttemptClose is 50. Dispatcher `00423560` interprets a
plain transition number as a local state index plus1, rather than a new goal.
The tables also contain explicit goal push/pop and yielding operations.

Successful opening evaluates permission three times before Use and once after
Use. Each reached permission may run Unlock 3. The actor is TRIGGERER; Unlock
has no EXTRA. Use 1 receives that actor as both TRIGGERER and EXTRA. Outer
probe denial and attempt-probe denial run an additional permission callback
whose result is ignored. Attempt-actor denial stops directly. Normal vetoes
retain completed script effects. Off/Destroyed guards are not identical at
every callback, so one precomputed permission result cannot replace this flow.

Closing performs portal, closed/animation and MagicallyHeld checks and queues
closing without opening Unlock or Use hooks. Native `00428620` does not test
tile occupancy. OpenArcanum's additional occupancy guard remains an explicit
modern collision rule. The current modern door switches to its committed pose;
native animation frame timing, queue capacity, sound and interrupted animation
remain separate work.

`OriginalPortalGoals.ts` implements the reviewed logical opening/closing flow.
`OriginalPortalPermission.ts` implements the lazy native permission order:
Busted, actor type, Unlock, Jammed, MagicallyHeld, independent-NPC/directional
bypass, current lock flags/time, then keys. The timed-lock daytime interval is
07:00 through 21:59; it differs from the calendar's day/night scheduling window.
AlwaysLocked suppresses the bypasses but does not itself set Locked.

## Physical script attachments

Original action 99 changes an object's selected event slot. Primary assembly
`00449991..00449A34` reads the old12-byte header, then replaces only its script
number. The header consists of flags, packed four byte counters, and script
number. Native num 0 keeps a stored nil header with its previous flags/counters;
it does not delete/reset the row. An absent effective array or logical slot
reads as twelve zero bytes. The lower setter's Script branch allocates
12-byte elements and copies the whole supplied header without inspecting num.

For the current physical attachment, replacement is deferred while existing
code continues. Each invocation copies its header. Native wrapper `00441980`
compares the final three DWORDs with their entry values, writing back only when
different. A nested physical replacement survives an unchanged ancestor; a
changed ancestor counter can cause its whole header to overwrite that nested
replacement. Restoring a temporary flag to its entry value does not count as a
change. Explicit self replacement overrides AutoRemoving; self num −1 leaves
that decision unchanged.

The SDK exposes `ctx.game.changeScript(object, slot, scriptIdOrNull)` and the
converted numeric action 99. Source-header initialization is separate from
modern typed JSON defaults. Existing custom data is preserved and validated
against the selected module's schema. Trap slots remain unadmitted because
native nil Trap handling has separate lifecycle effects. No automatic new
heartbeat scheduling is inferred from changing a script slot.

Required source attachments and optional runtime installations have separate
checkpoint rules. Optional installations require a canonical recovered owner
and event slot, preserve instance headers, survive unrelated generated births,
and can disappear on rewind to an earlier snapshot. They do not preallocate
36 slots for every object. Commit-time source proofs do not retain a revoked
script draft. Current rules v43 reject earlier development checkpoints.

## Key lookup boundary

Primary `00463370` selects the ultimate PC leader, otherwise the immediate
leader, otherwise the actor. It scans that inventory and then the recursively
collected followers. Native collection appends all direct followers before
their recursively collected subtrees. Native multiplayer sharing options are
additional branches; a modern TCP connection is not evidence those options
are enabled.

Inventory and keyring lookup scan logical slots from 0 up to the native count,
excluding that count. The count is independent of the highest sparse slot.
Keyring active element count is not its maximum slot plus1. IDs compare as raw
DWORDs: zero never matches; either nonzero ID 1 is universal; otherwise the bit
patterns must match. A signed negative ID can therefore match the same unsigned
keyring value. The earlier owned-key convenience predicate is deliberately
narrower and cannot establish full native key access.

`OriginalKeyAccess.ts` implements this local-party algorithm with explicit
synchronous host capabilities and bounded traversal. Its 16 focused cases cover
sparse slots, native counts, raw signed/unsigned IDs and follower ordering.
The live adapter binds these capabilities to the candidate party/inventory and
source portal service as described below. Lock picking, magical unlocking, trap
lifecycle, theft notification, complete portal mutation scripts and native
animation queues remain unfinished.

## Live runtime binding

`OriginalPortalActions` now connects the source goal and permission kernels to
player Use, NPC arrival and original follower Near. The source social world opts
in explicitly; legacy authored workshops retain their existing policy. Source
approach validation does not reject lock, key, Jammed, MagicallyHeld or timed
conditions before Unlock. NPC planning stays read-only and grants no permission.
The arrival action resolves each live candidate attachment and stages the final
frame in the same ScriptEngine transaction. Closing runs neither Unlock nor Use.

Permission uses `calendar.dateTimeAt(draft.gameClockMs())` and
`originalDateTimeHour`: its day interval is 7 through21 inclusive. The calendar's
separate scheduling `isDay()` interval must not be substituted. Direction/floor
bypass uses source ART and the reviewed Near geometry helpers without invoking
Near recursively or adding extra Unlock calls.

Leader and direct follower reads create/reuse the sole cached social draft.
Inventory reads lazily enlist the existing ownership candidate. The native scan
uses candidate parent/list reciprocity, with PC ID0 mapped to its source owner;
held source poses need not match the holder's current map. Followers retain
native direct-list order with no Off/dead/distance filter. Native multiplayer
sharing options are not inferred from the modern TCP transport.

`rules/OriginalKeys.json` optionally admits a complete fixed Key/KeyRing census
through hashed original MOB/PRO records and complete recomputed facts. Runtime
capture pins exact key components, prototype data, backing flags and sparse-ring
arrays/rows. A matching prototype alone grants no key authority. Dynamic keys
and unreviewed key objects fault when reached. Keyring lookup is exercised with
owned byte-backed fixtures; the reviewed Shrouded Hills source world contains six fixed
Keys and zero KeyRings. A separate private profile preparation verifies those
six original records; preparation is not a live original-key witness.
This profile proves key values and lineage; original Key acquisition, native
transfer/grid integration and KeyRing gameplay remain separate work.
The reviewed six fixed Keys are held rather than loose ground pickups. Native
gift support needs separate Item/ART/footprint proofs, the original named-item
transfer operation and real removal/insertion hooks with candidate PC grid
validation. The key-value descriptor grants none of those transfer permissions.

Reached geometry, calendar, source metadata and candidate Off reads share a
bounded aggregate participant. Hook Off changes refresh the expected final
projection; unexpected external edits reject commit. Noncolliding Gold
registrations do not invalidate the collision read set. Immutable source Portal
flags remain pinned because no Portal-flag mutation SDK writer is admitted yet.
Checkpoints validate source final-frame support without rerunning hooks or
requiring the key still to be held. Constructor-unadmitted source doors retain
only their imported initial pose; a revoked admitted proof still rejects even
that baseline. Teardown releases all captured source tokens. Current rules are v43, with protocol11 and
checkpoint31 unchanged; earlier rule versions reject.

Imported Visual records carry `_prototype` and `_parent` links from the real
Manager/Prototype loader. Source admission validates and pins that finite
Visual/classes/current lineage, including effective inherited ART scalars and
raw source descriptors. Instance ART can differ from prototype ART and remains
authoritative. Unknown object-valued metadata still rejects; checks never walk
the cyclic parent graph. Four regressions use the actual loader rather than
plain source-shaped objects. A separate read-only original-world diagnostic
confirms admission of the actual entrance.

Normal permission/Use vetoes commit permitted effects. Late default or source
faults roll back the combined transaction. Publication follows commit and does
not replay hooks or pretend to undo committed gameplay on delivery failure.
The permission kernel retains native codes0–5, but the live routes collapse
denial to Near deny, a skipped PC default action or NPC `SCRIPT_VETO`.
Code-specific native denial feedback and presentation remain unfinished.

The modern geometry subset requires distinct cardinal arrival, source floor
metadata and collision checks excluding the target Portal. It deliberately
avoids the native raycast's temporary target NoBlock mutation. Source Use is
restricted to the real-time AP mode: native004B7CD0 requests2AP before geometry,
and returns1 before actor/AP reads while its005FC22C turn-based gate is disabled.
Owned encounters expose that real-time mode explicitly. Merely enabling
attacks therefore no longer disables source door Use; the ordinary actor,
source permission, geometry and script checks still apply. Full turn-based AP, native raycasts,
animation queues/duration, damaged Busted art, traps, lock picking, magical
unlocking, theft notification and general Portal flag/Off mutation remain
unfinished. Pending teleport geometry faults rather than reading the old pose.

The focused service regression has64 passing cases, including real script
loading, source approach/frame guards, party/key composition, late faults and
postcommit delivery failure. Party-changing fixture hooks use an explicitly
owned draft-aware host adapter; they do not claim newly implemented retail
party-write opcodes. The production build and new original-world run are
recorded separately below when completed.

## Evidence

The exclusive `table-attempt1.json` source receipt binds the original EXE,
five goal tables, goal/parameter vectors and ten bounded symbolic traces.
SHA256: `9513785f3e7971ad38df6f0eb1af4be5fe59cdaaaa69cfe767163b966e84feec`.

The exclusive `change-script-attempt2.json` receipt binds action 99, invocation
header comparison, effective slot reading, lower stores and ten detached
header examples. SHA256:
`40548acc132252098403eaacdaf0c0fd1c0f1019b5c617e1ab3d0ac32aeb197a`.
Attempt1 remains preserved as a command-argument failure before source reads.

The exclusive `caller-keys-attempt2.json` receipt binds the original click
entry, actor ability, party/key/keyring lookup, sparse-array readers and their
lookup initializers. It checks all 65,536 sixteen-bit popcount values and 33
prefix masks independently. SHA256:
`68e566a295060b09d77635dcb328e6e13deb6dd43c7cc0ce4f409459a6617a8c`.
Its first attempt remains preserved as an enum-parser rejection of the original
header's mixed-case identifier. The header itself is unchanged.

These three receipts establish source analysis, not Wine execution or playable
campaign coverage.

The actual converted retail SCR 1053 then passes four headless runtime cases
over explicitly owned synthetic objects/party/headers. Its full entry 0 sets
named flag `deathOfMagnusShaleFist` (original ID 1021). Following=false keeps the
dialogue attachment; following=true replaces it with script 1869 while retaining flags,
counters and modern data. Committed rewind, a late default fault and an excluded
script 1869 module verify rollback. All 4,824 declared source/module/runtime inputs are
rechecked unchanged. This does not establish an original Magnus MOB attachment
or a playable death event. Receipt: `original-1053-attempt3.json`, SHA256
`89c2cdf22a470efe346d00dcb017a599fa3f81cbe65f127b567730eedc8111fc`.
Two earlier attempts remain preserved: a required explicit CLI heap option was
missing, then the harness used a wrong archive prefix. No game data was changed.

The historical rules-v42 production TS7 build passed for 827 authored files, 2,399 retail scripts and
eight owned modules. All 2,975 Node tests passed with zero failures, cancellations
or skips. The actual Electron/local-server inventory workshop passed its door,
inventory, character, dialogue, item-lifecycle and checkpoint loop with zero
application errors or failed requests and a stopped child host. Automation used
renderer evaluation. All 21,982 pinned source/runtime/example inputs remained
unchanged; symlinks are checked as metadata, not a full retail-asset census.

That historical private receipt is
`local-data/test-results/2026-10-17-portal-actions/run2/verification.json`,
SHA256 `c1c0ef4d1798956f6aa79286543c58bade7347e3b4846e602f9a17b47de21745`.
Earlier partial test runs are preserved. The broad run exposed an obsolete
nil-slot rejection and an inventory race assertion that incorrectly required
exactly one public revision increment; required/foreign-slot and one-winner
item-conservation checks remain enforced.

## Current rules-v43 verification

The strict TS7 production build passes for 834 authored files, all 2,399 retail
scripts and eight owned modules. All 3,027 Node tests pass with no failures,
cancellations, skips or todos; the focused portal/party/key service run passes
64 cases. The full run took 11 minutes 53 seconds and recorded peak RSS of
3,249,640 KiB under the unchanged launcher limits.

The actual Electron/TCP original-world run selects `OriginalPortalActions` for
the original shop entrance. Ordinary Use, doorway crossing, indoor roof removal,
the complete original NPC sprite and three unobscured canvas colors pass.
Gaylin's unchanged Talk/Barter route buys the retained wine for24 Gold and sells
the same object for5, then ordinary UI Save/Load preserves it. Private observer
checks, normal NPC callbacks and clean shutdown pass. The run records zero
application errors or failed requests. It uses a labelled validated outdoor
checkpoint setup, renderer automation, an entrance with NeverLocked and empty
Unlock/Use slots, and no installed original key profile. It does not witness
nonempty retail door scripts, original key sharing, OS input or Wine parity.

The rendered inventory-workshop gameplay and checkpoint loop also passes with
zero application errors or failed requests and a stopped host. After all
runners exit, final verification rechecks all 22,298 pinned implementation,
runtime, test and owned-example inputs, plus the original native plan's complete
65,491-input closure. The implementation census checks symlinks as metadata and
excludes `node_modules`; the native plan closes original assets separately.
Original data and prior artifacts remain unchanged.

Private receipt:
`local-data/test-results/2026-10-17-portal-live/run6/verification.json`, SHA256
`5a827047becd1028c5e0549662d7dc136c27806d31c741fac40ea6337eec0f9d`.
Failed checkpoint/admission attempts and the local Xvfb default640×480 run are
preserved. The accepted run explicitly uses1280×1024; it retains the same full
RGBA, DOM/scene occlusion and three-color checks. Project-local scratch, 512 MiB
focused/native heaps, serialized heavy jobs and the normal full-suite caps were
retained throughout.

## Native NPC approach: doorway jamb investigation, 2026-11-07

The Rules95 native NPC Use continuation still fails its open-Door acceptance
check. The genuine actor reaches location low90215/high84151, then Near rejects
the diagonal approach to the Door at low90214/high84152. The subsequent wait
retires the action without opening the Door. Clean teardown and checkpoint
roundtrips from that run do not turn it into a successful interaction.

The blocker is the original Wall prototype1024 in sector `88181048705.sec`,
record offset70305, length83. Its effective current ART is `0x10056900`:
rotation5, piece21. The supplied `original_source/Art.h` names piece21
`tig_wall_doorway_3_left`. Its location is low90214/high84151 and its spell flags
are zero. The location's serialized optional-int64 field includes a one-byte
presence marker; treating that marker as a coordinate produces a wrong result.
Both the original reader and converted Wall retain the correct location.

Independent PE-byte checks revalidate existing complete Ghidra exports for
`0043FDC0`, `0043FE00`, `00502880` and `00503A60`. The diagonal collision routine
checks the intervening cardinal edges: this orientation of the left doorway
jamb blocks the first edge of the reached approach. The evidence supports a
solid jamb, and does not justify deleting the Wall or weakening its collision.
The next comparison must investigate the interaction approach and arrival side.

An owned numeric regression now covers piece21/rotation5: the diagonal corner
is blocked, while an outside cardinal approach remains clear. Wall collision
uses its ART and spell flags; generic NoBlock does not override that branch.
All18 focused collision cases and their strict TS7 compilation pass. These are
kernel fixtures, not a live successful Door use by the original NPC.

Private source receipt:
`local-data/test-results/2026-11-07-npc-native-portal-wall3151-primary.json`.
The earlier verifier attempt is preserved separately; its mistake was the
optional-int64 presence-byte offset, and required no engine change. Runtime
Rules95, Native9, checkpoint67 and protocol24 remain unchanged by this cut.
The reference harness now supports verified native input and a reusable
original Crash Site save; see [the oracle workflow](../ORACLE.md). A matched Wine
Door approach remains outstanding.

## Cardinal approach, crossing and restore verification, 2026-11-07

The genuine NPC from the failed far-Use checkpoint can complete the Door cycle
when commanded through a clear cardinal approach. A real Source RunTo first
moves it to low90215/high84152; a real Use then opens the original Portal at
low90214/high84152. A second RunTo crosses the doorway and reaches
low90213/high84152 inside. The test uses the actual server, ScriptEngine
transactions and imported objects. Saved poses, original content and collision
rules are unchanged.

The recorded continuation follows Use 38, goals 11/12 and Portal 70. Opening
replaces the Portal goal with wait 72; after the NPC clears the doorway,
close 71 finishes and retires. Independent checks byte-match six complete prior
Ghidra exports against the supplied executable and reconstruct the exact 512-byte
tables for70/71/72. The doorway-clear callback queries living Critters at the
Portal location. These observations do not establish Wine timing parity.

The complete commanded sequence passes eight save/load roundtrips, including a
checkpoint while the NPC occupies the open doorway. All19 canonical public
state views match after every load. A separate fresh World initially imports the
Door closed, then restores that same occupied/open checkpoint and all 19 producer
views. Its saved movement continues inside, the Door closes, and 12 subsequent
frames remain settled. Two further roundtrips pass in this fresh World. Both
runs finish with no captured runtime diagnostics and clean teardown.

This checkpoint stress test exposed a social callback retaining previous restore
transactions; [the lifetime fix](ORIGINAL_SOCIAL.md) removes that chain. Earlier
capped allocation failures remain preserved. The successful full-scene runs use
the same 512 MiB heap, 8 MiB semi-space and 8 GiB process data ceiling, real event-loop
jobs at committed boundaries, and no forced collection or inspector. Separate
allocation profiles are diagnostic evidence only.

Private receipts under `local-data/test-results/`:

- `2026-11-07-npc-native-portal-arrival3157-primary.json`: executable/table checks.
- `2026-11-07-npc-native-portal-arrival3171.json` and its `-run.json`: full sequence,
  eight checkpoints and 29,792 unchanged declared inputs.
- `2026-11-07-npc-native-portal-fresh3172.json` and its `-run.json`: fresh-world
  restoration, two checkpoints and 29,794 unchanged declared inputs.
- `2026-11-07-npc-native-portal-qa3173.json`: strict TS7 checks, eight related
  dialogue tests, engine build and supplied-original integrity verification.

This is a successful commanded cardinal approach and crossing. The original
automatic far-Use route still reaches the blocked diagonal jamb and remains a
failed acceptance case. A matched original-game Door interaction and rendered
NPC continuation remain outstanding. The oracle now has a normal-UI Shrouded
Hills save for that comparison. Rules 95, Native 9, checkpoint 67 and protocol 24 are
unchanged.

## Immediate scripted Door toggles (2026-11-07, Rules98)

The supplied executable's SCR88 dispatcher at `00447220:58` resolves FIRST
through `0044B960`, then reads `OBJ_F_TYPE`. Portal type1 calls
`004EEF80 → 004F08F0`: it reads the current frame and repeatedly calls opening
`004F0950` or closing `004F0A90` until no step remains. The wrapper's legacy
network bit emits packet `0x6B`; this local server profile requires that bit off.
Container type2 follows separate `004EEEC0`/`004EEF20` animation routes. Other
known types return without an effect. NULL behavior is not inferred.

ScriptEngine now exposes the Portal branch through its existing named SCR88
action, with a transaction-owned `ScriptHost.portalFrames` service. The genuine
Server, Scripts, Source World, draft, same-map Door source and live Reference
must agree. The World reuses `toggleOriginalPortalFrames` and its canonical
instance AID/flag records. It preserves existing task cells and uses ordinary
World finalization and Door projection for commit/undo. Source Visual and
prototype AIDs are never destinations. There is no Use hook, key/range policy,
new task, sound request or task interruption on this route. Pending toggles
compose in invocation order.

The new seven-case scripting fixture checks FIRST and registered types,
non-Portal no-ops, explicit unsupported branches, sequential writes, rollback,
caught faults and synchronous void host results. All 62 selected scripting and
Portal cases pass, with zero skips. Strict TS7 checks pass for the engine and
new tests. The original-world harness loads the actual 3,420-entity scene and
verified retail modules plus owned TS scripts through the normal module loader.
Opening reaches the orientation-correct frame3 and closing frame0 immediately,
with zero Portal tasks and no Source Visual edits. Three public checkpoints
preserve nineteen canonical state views exactly. A genuine pending NPC Use38
payload, deadline, actor pose and script state survive the toggle and fresh
restore. Late script failure restores the full nineteen-view image; a foreign
Scripts owner is refused. Runtime diagnostics are empty and teardown is clean.

Private evidence is under
`local-data/research/2026-11-07-script-portal-toggle/` and
`local-tmp/scratch/script-portal-toggle-root-2026-11-07/`, with guarded receipts
`2026-11-07-script-portal-toggle-*` in `local-data/test-results/`. The first
real-scene attempt correctly rejected an incomplete replacement manifest; the
second exposed the harness's wrong frame6 expectation for this rotated Door.
Neither is a pass. The completed native3242 run preserves all retail modules
and uses the actual orientation. No retail-script compiler ran.

Rules98 rejects older rules identities. Native9, checkpoint67 and protocol24
retain their existing layouts. Container/window coverage, ordinary player Use
admission, active Portal-animation interference, rendered acceptance and the
remaining Native frame latency are still open.
