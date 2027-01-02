# Original queued NPC movement

The original `RunTo` operation uses an animation goal queue. A route is found in
batches, the actor rotates, and movement frames update its logical tile and
screen offset. The server must commit the queue cursor, actor word, placement,
references and lighting together. The existing selected NPC adjacent-step API
is a separate, narrower capability.

## Actor-owned artwork and current words

Motion content and the motor now retain each admitted source actor's actual
body, equipment and palette bits. The reviewed families are Human Villager
(prototype 17106, palette 1) and Half-Ogre Leather (prototype 17262, palette 0).
Walk/Run and rotation replace only their animation, facing and frame fields;
they no longer construct every NPC word from the Human artwork constant.
Content admission still checks the original MOB/PRO identities, raw ART,
missing-art resolution and complete staged frames for that actor.

Both the canonical current-word reader and Editor admission now dispatch by
the actual actor allocation. Adding a delegate invalidates existing planning
images; duplicate or competing word writers refuse. A genuine two-actor
fixture checks separate Human/Half-Ogre gait commits, Editor facing, unchanged
loader artwork and rollback after a late common-finalizer failure. Existing
single-NPC movement, input and Editor regressions remain separate checks.

The original Half-Ogre Stand/Walk/Run assets have also been materialized into
a private local overlay with before/after archive guards. Content identity and
actual Source enrollment remain separate: an ART declaration alone grants no
actor, motion provider or movement authority.

## Complete declared Source movement factory

The paired opt-in options `npcMotion: {profile: 'source-critter-motion-v1'}` and
`npcRun: {profile: 'source-critter-scripted-movement-v1'}` use the complete initial
`OriginalNpcMotion.json` declaration. The declaration contains 1–128 unique
Source actor paths; Server canonicalizes their order. The factory resolves
every row to its actual current allocation and checks its MOB/PRO, motion content, ART, Resources,
References and Source service tuple. The checked families currently cover
Human 17106 and Half-Ogre 17262; a prototype or profile label alone admits nothing.
This is a declared roster, with no fixed encounter or three-NPC allowlist.
The generic pair also requires the selected source-PC16086 motion owner and
uses the existing authority `--config JSON_PATH` transport. It does not introduce
a new CLI flag. The competing NPC Float/turn writer remains excluded; the
reviewed original-data variants omit the owned Float declaration rather than
combining both word providers.

All actual Motion owners and shared Inputs enroll before any Queue. Each row
then receives its genuine Planner, Route, Queue and Pump, retained by the actual
actor allocation. Current-word and Editor readers dispatch to that actor's
writer. Enrollment closes before ordinary live work; it cannot add a row during
a draft or restore. Mixing legacy selected enrollment with cohort enrollment,
duplicate writers and competing same-actor Motion/turn owners refuse.

World owns one 216-cell common scheduler and one planning budget for the entire
roster. Per-Queue private identity checks join the selected common cell's lane,
subject, generation, allocation serial and event to its actual owner. A touched
row appears once in actual first-touch order. The aggregate finalizer prepares
Queue→Route→Motion per row, then joins all physical moves to one Ground frame,
one Light frame and the genuine Pool receipt. Core prepares last, installs
first and publishes last. A failed common commit rewinds every started row.

Trusted server SCR74 modules may address any admitted row through its captured
Server factory. Native NULL, signed operand packing, opaque `3`, ignored normal
false and same-draft lifetime fences retain the contract described below. The
default world and older clock-only profile still leave the Script host absent.
The declaration does not enroll ordinary event 10 / Heartbeat 19 agenda work.
The existing goal-7 producer remains an internal authenticated request, rather
than a replacement for that native producer.

The selected-profile singular getters, finalizer and checkpoint methods remain
compatibility wrappers for exactly one owner; they refuse a multi-actor world
instead of selecting the first row. There is still one movement payload per
actor. Marked executing movement cells cannot acquire another payload, and
shared same-actor Motion/turn arbitration remains unsupported. Full campaign,
real-time rendering and Wine movement parity are separate goals.

Schema 58 / rules v80 saves this roster in the aggregate `originalNpcMovement` group;
see [declared movement checkpoints](ORIGINAL_NPC_RUN_CHECKPOINTS.md#declared-movement-registry).

## Shared planning state and standpoint movement

The live Source world now owns the NPC weighted-search budget. Its queues use
the same transaction candidate, rather than independent per-NPC allowances.
The recovered native checks allow a search when the existing count is 10 or
elapsed charge is 250; they refuse only above those thresholds. The window
resets after a signed wall-clock difference greater than 999 milliseconds.
Nested fallback searches add elapsed time to the current shared accumulator.
Atomic planning rejects stale budget readings, and failed operations rewind
their staged charges with the common animation transaction.

The aggregate checkpoint has one outer `budget` field for this world-owned
state; per-actor Queue rows omit redundant copies. Legacy selected images retain
their existing field. Restore anchors its relative age once, checks the Queue against that same image, and
holds the budget reservation through Source publication or the complete outer
rollback. The canonical NPC current-AID provider also uses an actor-keyed
registry. Enrolling a new motion owner invalidates earlier planning captures;
duplicate writers for the same actor refuse.

### Native root priority

Native 004233D0 scans eligible physical slots in order and returns the first ROOT
header priority whose header+8 is zero, or zero when none qualifies. It does not
take a maximum, inspect the TOP child or follow compatibility aliases. The pure
selector models that numeric rule; numeric slot data grants no Source authority.

The captured `readAuthorityOriginalNpcActorPriority(world, actor, draft)`
reader joins the actual ready generic cohort row to its genuine Reference,
private Queue payload and common cell key, subject, slot, generation and
allocation serial. Only owned roots 7/55 enter this finite Source projection.
They return 2 even with native movement 5, retry 6 or rotation 53 on top. A marked
bit2 payload and an inactive post-free event tail return 0, while any retained
common cell still requires its exact lifetime join. Actual foreign, unbound,
retired or disposed owners and unrelated or expired drafts refuse.

A pure query owns only its passive Queue receipt: it creates no Core plan,
budget clone, dirty row, scratch write, frame or clock acceptance. Its receipt
seals, applies, undoes and releases private guard state without installing a
movement result; the aggregate finalizer returns no mutation participant for it.
The first real request, step or interrupt promotes that Queue Work once. Later
queries see its actual candidate; the existing repeated-request retarget rule
preserves root, opaque operand and event deadline. A query cannot authorize a
second native boundary for that Queue. Read actor A may compose with real actor B work without
adding actor A to the dirty finalizer order.

Source registration and restore keep their existing reservations and complete
publication/outer-undo tails. Registration while a passive read is pending
refuses atomically. This bridge does not enroll event 10, evaluate equipment
agendas, activate ordinary AI or resolve competing same-actor goal writers.
Those producers and their native gates remain separate work.

### Bounded adjacent native prefix

An adjacent target can use the existing dispatcher entry gates and exact greedy
prefix through one genuine Route operation. It retains the actual mover, Source
bindings, acquired-query read set and closing transaction guards. Only a real
terminal prefix result is accepted; it samples no weighted-search clock and
touches no weighted-search budget. Native flag-1 zero still requires weighted
continuation unless the original no-weighted flag applies. Rejected direction
bytes and partial-count history remain intact.

The private probe defers any Portal permission before Unlock and discards the
entire probe result. Requests requiring weighted search or deferred permission
use the unchanged full atomic planning path, retaining all reached genuine
reads. Ordinary Source faults remain faults. Earlier clear-adjacent
original-map attempts missed the public Pause acknowledgement deadline,
including an attempt where both chosen edges matched the actors' genuine current
facing. Those failures did not establish responsiveness or a complete checkpoint;
the later bounded success is recorded in [current verification](#current-verification).
Soft collisions, Portal and weighted fallback need separate runtime coverage.

### Distinct read-only native Route queries

Native Route uses a separate acquired-query token and read-only purpose. Before
any map selector, full Source pairing read or selected allocation provider, it
captures fresh complete registry/map/Base/LOCATION DATA and genuine Manager
allocation stamps. Passive global pose and lifetime checks run on both sides of
each reached callback, including every member's allocation review in handles.
The fresh DATA recipe checks actor identity, manager and exact registry membership;
the genuine Manager stamp separately checks the original private allocation token,
actor and registry lifetime. These checks are rebuilt for each acquired query.

Selected rows retain their actual Source, lease, flags, offset/current-word and
ordering checks. Callback-free DATA fields use a fresh DATA reader; real providers
still receive both closing fences. Materialization returns the exact immutable
facts that were just checked, without fetching a second unchecked provider value.
Route's reached-row/bucket signatures and complete finalizer replay remain
mandatory. No successful verdict is reused across callbacks.

Within audited fixed synchronous sequences, a callback's fresh closing proof
can also serve as the next callback's opening proof when the intervening work
uses only captured, callback-free DATA operations. This shares only an identical
adjacent boundary. Every actual provider still closes with a fresh full proof,
including on exceptions. Allocation DTO reads, lease checks, flags iteration,
pose and tile callbacks, ordering, materialization, row handoffs and replay keep
their independent guards. Missing optional providers and thrown callbacks cannot
continue into a later repair callback. This does not reuse a verdict across a
whole operation, query, actor, commit or restore. A private invocation-local
receipt is usable only after the actual lease callback and its fresh closing
proof return. Pose eligibility must be getter-free own DATA; accessors and
Proxies retain the full opening. The ordinary post-provider Entry pose read remains fresh. Allocation-to-lease
adjacency additionally requires captured own-DATA descriptors for all fourteen
consumed DTO/row/Entry fields and non-Proxy objects. Getters, Proxies, absent or
inherited fields keep the original full opening and evaluation order. The real
lease lookup/call stays inside its provider with the same fresh closing proof;
no Entry freezing, public permission or cached verdict is added.

Static's fixed supplier sequences use the same limited rule. Each reached
supplier closes with a fresh Ground pose proof and exact Static owner check;
callback and closing failures are preserved together. A successful Ground row
query already supplies its own closing proof, so Static checks its owner rather
than repeating an identical adjacent Ground assertion. A failed row query still
attempts both closing reviews. Each handle-member allocation review retains its
independent boundary; no provider result approves a later callback.

The native Route purpose attests global physical completeness and selected facts; it does
not attest legacy global ordering or an arbitrary cross-row snapshot of live
flags, offsets and words. Public legacy queries retain their full contract and
cannot consume the new tokens. The two token classes share the modern query
admission bound. Exact Static owner lifetime is checked after callbacks and
before installing or returning a query. Cleanup retires only genuine token/pin
and proof metadata, even after a stale-world failure. No successful verdict or
query capability is retained across physical apply or Source restore.

The first original-map attempt with this purpose did not reach the requested
Pause operation: dense target scouting took 60.753 seconds, both connections
ping-timed out, and the later command never reached the server. The next attempt
already used independent genuine actor transactions, rollback and an event-loop
yield after each actor, but its 60.776-second scout still lost both connections
before Pause reached the server. These are failed scout/transport diagnostics,
not gameplay or Pause-latency results. The closed scout CPU profile diagnoses
proof-construction and repeated validation cost; it does not establish a gameplay
speedup.

The test-only setup now runs those same read-only scouts before opening the
owner and observer transports, then connects both to that same genuine server.
Later fresh boots retain their original immediate-connect behavior. All four
clear-prefix proofs, RNG/group checks, gameplay/checkpoint assertions, 20-second
public ACK and 600-second case cap remain. This setup repair does not relax the
gameplay deadline.

An uninstrumented Source attempt failed: the actual advance took
35.594 seconds and the Pause command took 36.353 seconds. A separate counter-only
diagnostic took 33.460 and 34.130 seconds respectively. Both remained healthy but
missed the same ACK deadline; the latter is diagnostic instrumentation, not a
performance comparison. It counted 4,548 global Raw/Ground checks, 158 queries,
196 handle reviews, eight Route operations, 56 reviews and 120 replay bucket
entries. The 46,694,316 node and 63,385,476 edge totals are sums of saved recipe
lengths across checks, not measured executed DATA reads; the largest recipe had
10,267 nodes and 13,937 edges. Complete original-map cohort checkpoint and
performance acceptance were absent at that snapshot.

After the Static boundary change, a further healthy original-map attempt still
failed: the actual advance took 30.652 seconds and the Pause command took
31.390 seconds. The 20-second ACK and all gameplay/checkpoint assertions stayed
unchanged. The following normal attempt with Lookup integrated also failed: actual advance
29.392 seconds and Pause command 30.150 seconds, healthy with all 700 monitored
source pins unchanged. It stopped at the Pause ACK before the active-gait
assertions and checkpoint suffix. No complete cohort checkpoint or latency
acceptance is established by these runs.

### Current verification

Current evidence records **381 unique targeted passes**: the prior 366 plus
seven numeric priority cases and eight genuine World/Queue cases. The latest
refresh covers 61 cases: 18 slot selectors, 19 World-owner, five registry,
11 pump and eight priority cases. The registry cases overlap the unique total;
other Ground/Route and broader evidence retains its earlier snapshot provenance.
No broader fresh-suite claim is made.

Source35 passes the complete bounded scenario in 234.443 seconds with all
722 monitored inputs unchanged. Five committed priority drafts cover all three
declared actors before requests, during active movement, after retained/fresh
restore and after completion, preserving Queue/Core keys, RNG and clocks.
Active/completed Save/Load, atomic roster refusals, late physical undo/retry,
both adjacent routes and both sockets pass. The first gait advance takes
18.367 seconds; Pause takes 19.081 seconds with ACK true. This remains one
three-actor/two-moving Human/Half-Ogre scenario, with no general performance,
real-time, GPU, Wine or broader NPC autonomy acceptance.

Earlier Source34 repeated the bounded three-actor original-map checkpoint scenario in
236.818 seconds with all 713 monitored inputs unchanged. One Human and one
Half-Ogre reach nonzero gait offsets; active/completed Save/Load, retained/fresh
key remint, atomic roster refusals, late physical undo/retry, adjacent route
completion and both sockets' poses all pass. The first gait advance is
19.132 seconds and the first Pause 19.867 seconds with ACK true.
Latency remains measured in seconds, with no real-time, GPU, Wine or broader
NPC autonomy acceptance. The existing heartbeat/agenda limitations remain.

Earlier Source31 passed one complete original-map scenario using owned scheduled Script
requests in 237.744 seconds, with all 710 monitored inputs unchanged. The
three-actor declared roster moves one Human
and one Half-Ogre through genuine nonzero gait offsets. Schema58 active Save,
retained/fresh restore with new private runtime keys, atomic short-roster
`CHECKPOINT_INCOMPATIBLE` and duplicate-row `CHECKPOINT_INVALID` refusal,
late apply fault undo/retry, both adjacent routes and both sockets' final poses pass.
Completed Save/fresh Load also passes. The first Pause trace is 20.058 seconds
with ACK true; advances still take seconds. This is bounded cohort checkpoint
acceptance, with no real-time, broader NPC movement or GPU acceptance.

Test check27 and current production build11 pass. Build11 takes 119.423 seconds
with all 4,021 monitored inputs unchanged, including 12 owned and all 2,399
private scripts. The local [priority progress receipt](../local-data/test-results/2026-10-23-npc-live-roster/attempt1/verification-npc-priority-progress.json)
separates the current 61-case refresh, prior evidence and the complete Source35 run.

Earlier test check25 and production build10 passed. Build10 takes
119.301 seconds with all 4,011 monitored inputs unchanged, including
all 2,399 private scripts. Ground and strict Raw named processes retain the
512 MiB heap, 8 MiB semi-space and 1 GiB data caps; earlier combined cap
failures remain diagnostics. Source32 also completed the scenario, but its CPU
profile was not flushed; Source33 profiling is diagnostic, not normal-run
acceptance or a general performance comparison. The local
[lease-gap progress receipt](../local-data/test-results/2026-10-23-npc-live-roster/attempt1/verification-lease-gap-progress.json)
(v9) separates current refreshes, unchanged prior evidence and historical runs.

### Earlier original-map attempts

Source20, after the cohort join, failed healthily at 23.186 seconds
for actual advance and 23.902 seconds for Pause. Value-identity comparison
also missed the unchanged 20-second ACK: Source21 took 22.152 and 23.101 seconds,
with all 703 monitored inputs unchanged. Neither reached the active-gait or
aggregate checkpoint suffix. These failures established no complete checkpoint,
playable latency or general speed acceptance.

The subsequent normal runs also fail: Source22 records 21.499 seconds in the
advance and 22.324 for Pause, Source23 records 21.305 / 22.167, and Source24
records 21.077 / 21.854. The diagnostic Source25 profile records 21.202 / 22.026;
its instrumentation is not a normal-run comparison. All stop at the same
20-second public ACK before the active-gait/checkpoint suffix. Normal Source26
then records 20.790 / 21.652 seconds and Source27 records 21.036 / 21.798 seconds.
The latter remains healthy with all 707 monitored inputs unchanged, but still
misses that ACK. [Source27's receipt](../local-data/test-results/2026-10-23-npc-live-roster/attempt1/source-roster27.json)
preserves the failure. Source1–27 were all unaccepted and had not reached the
complete cohort checkpoint suffix. Source28 then recorded 20.460 / 21.204 seconds
and Source29 20.310 / 21.074, again missing the ACK. Source30 reached active Save
with 19.313 seconds for the advance and an acknowledged 20.060-second Pause,
then stopped on an incorrect fixture expectation for the valid short-roster
rejection code. Source31 corrects that test expectation without a production
change. No timeout or memory cap was raised; the earlier failures remain history.

### Separate physical Lookup recipes

The Lookup capability has a distinct private runtime kind from strict Raw.
Cross-purpose readers and assertions refuse; wrong-purpose disposal cannot
retire the other genuine capability. It records own DATA descriptors and only
the JavaScript prototype links that resolution actually traverses. An own
undefined DATA field still shadows JavaScript inheritance, while genuine branded
component fallback through `_prototype` keeps its exact semantics. Unknown
input or visited-prototype proxies and accessors refuse before invocation.
Explicit prototype/accessor pins preserve named policy even when a lookup would
not traverse it; the known GameMap manager-getter branch requires both the map's
actual prototype and the original getter identity.

The physical pose join retains complete executable registry membership,
including inactive allocations, each actual actor's identity/manager/map and
resolved Base location, all map geometry, and genuine Manager lifetime tokens.
It does not reduce review to declared movers or treat original source hashes as
proof of mutable instances. Selected Source, lease, ordering and replay checks
remain independent. This capability grants no Source or movement permission.

Lookup may compile immutable dependency topology, never a successful world
review. A redundant lifetime instruction is omitted only when another required
instruction checks the same private weak reference; an isolated immutable leaf
still expires. Descriptor values, traversed links, aliases, membership and
lifetimes remain fresh on every assertion. Generic Raw retains unconditional
prototype checks. Both kinds now reject an expired expected object or accessor
function instead of accepting a replacement primitive undefined; actual expected
primitive undefined remains valid. Genuine-GC regressions cover own fields,
Map keys/values and getter/setter identities.

### Private capture storage and original allocation cohorts

Only constructed, nonescaping capture vectors use null-prototype genuine Arrays
with captured native append. Public returned arrays, tuples, iteration and
freezing retain their ordinary semantics. The redundant capture-list WeakSet
registration/check is removed only after every append target was proved to be
one of those nonescaping private vectors. Null-prototype storage, captured
native append, recipe brands and all other lifetime/deduplication checks remain.
This preserves every fresh observation and comparison; the rejected earlier
single-use assertion-target Array experiment remains separate and uninstalled.

The finite Route physical proof replaces its repeated per-member token checks
with one genuine Manager cohort. Capture includes EVERY actual registry actor,
including inactive executable rows, using each original retained lease. Seal
checks complete exact registry membership and current private tokens. Manager
captures its token-table operations and synchronously, permanently revokes a
cohort when any member token changes, before observers or pooling cleanup.
Pooled-object/id reuse cannot revive it; unrelated staged create/dispose remains
valid. Weak ownership and metadata-only cleanup preserve failed capture,
quarantine, physical rollback and disposal boundaries.

This witness covers private token lifetimes only. Ground first performs the same
complete fresh Lookup registry/id/manager/base/map/pose checks and weak-presence
proof, then checks the cohort. Actor GC and public membership changes are not
inferred from a token notification. No successful world verdict or global epoch
substitutes for those fresh checks.

### Count-only Map capture projections

`recordAuthorityLookupPlanningMap(recipe, input)` returns the actual native
Map size after the same complete ordered private capture. The registry capture
uses that count, and the map-registry capture discards it; both previously
allocated public arrays and frozen tuples that these two callers did not use.
The recorder preserves input-before-scope refusal order, native Map kind and
size checks, every key/value Reference, insertion order, remembered history,
weak lifetime, alias and later assertion semantics. It grants no movement or
Source authority.

`readAuthorityLookupPlanningMap` retains its ordinary frozen public arrays and
tuples with the same values and order. Strict Raw and all other projected
readers retain their contracts. This is an output-projection change: complete
Map capture and all fresh validation still run. The eight new public-API cases
cover reader/recorder composition, history, wrong purpose, error order, proxy and
native-intrinsic poison refusal, partial-prefix cleanup/retry, and genuine
Map/key/value GC without skips. It establishes no general performance result or
original-map responsiveness acceptance.

### Purpose-specific inputs and raw DATA review

Run admission, empty Spell/Critter flag checks and fatigue callbacks use the
genuine `readRun` Input query. It retains the existing actor/binding, raw Source
shape, live HP/fatigue, Resource revision and Off guards, including closing
checks after actual providers. It computes no carrying weight or movement
speed; canonical raw stat descriptors still remain checked. The reached native
encumbrance leaf, Motion and route planning retain their full independent
carrying/speed queries. A prior narrow read grants no later movement approval.

Raw planning assertions check out private per-recipe null-prototype Array
scratch within native Array limits, retaining the old numeric-object fallback
above them. The slot is unavailable during the call; finally clears all strong
references with captured native fill on success or failure before reuse,
including nested refusal paths. Only empty storage survives. On a cache miss, the
freshly read object must own the exact saved Reference in the recipe's private
immutable identity table. Primitive comparisons retain exact Object.is behavior;
expired objects cannot pass as undefined. Recipes retain weak targets, and no
validation result survives the call. Every own
DATA descriptor, prototype, accessor identity, ordered Map/key membership and
flag comparison stays fresh and in its original order. Late changes still
refuse. These changes do not establish actual Source responsiveness or a
general performance gain. Every alias assertion still performs the current
captured loader-target lookup, even when its expected target is already in the
invocation-local identity table. Native Map assertions retain fresh native size,
insertion order and key/value identity checks. Their private callback latches a
fault and throws only after native traversal returns, so a retained canonical
Error does not retain the traversed world through a native callback frame.
Nonempty saved Map rows containing only string keys and private Reference values
use a private immutable classification to omit generic expected-type dispatch.
Actual size, order, identity and liveness checks still run; empty/mixed rows keep
the generic path, and every remembered history remains required.

The selected getter-only adapter binds captured native call to native WeakMap.get
once at module initialization and replaces two private identity-table reads.
It binds no recipe or world receiver, introduces no Scope state, and performs no
late bind metadata reads. The existing dereference point and all fresh checks
remain. On the one owned 512-actor, 1,024-alias, two-1,700-entry-Map assertion
workload, paired medians change from 42.690 to 41.183 ms; Lookup medians change
from 19.930 to 19.475 ms. This is bounded owned evidence, with capture excluded,
not a Source or general speed result. The optional getter-plus-dereference
variant is uninstalled: paired medians are 0.31% slower and Lookup 1.81% slower
on that same workload.

The fixed Ground Off, wading and own-DATA Entry type selectors share one
ephemeral recipe only within their callback-free segment. The same selectors,
scalar updates, refusal order and numerical type guard remain; disposal still
precedes all later providers. No provider boundary or fresh pose assertion is
removed, and no recipe survives the invocation.

A separate uninstalled experiment replaced only the
assertion-local null-prototype numeric object with a null-prototype Array. Its
one owned physical-layout graph measured median rounds 1.50% slower, showing no
benefit; that experiment was rejected. The later scratch reuse above has its own
clearing, nested-call and genuine-GC checks; neither change caches a world verdict.

The pure queue interpreter additionally covers native root 7 (MoveNearTile),
with its exact seven-row table and movement/rotation children. Its request
preserves compatible root 7/55 history and does not enable running.
Unimplemented compatible roots 3/4 still refuse explicitly. The scalar stored
with the goal is preserved; it does not establish an arrival radius.

The selected Source Queue now also admits goal 7 through the captured internal
`requestAuthorityOriginalNpcAgendaMove` operation. It requires the actual
retained actor and Script draft, and uses the same allocator, physical scratch,
search budget and Queue/Route/Motion finalizer as `RunTo`. Fresh requests walk;
compatible 7/55 retargets preserve the existing root, opaque operand, child
stack and deadline. Strict checkpoints admit both roots and check goal 7's
seven-row state bound. A marked executing movement cell still refuses a new
request because this Queue has only one retained movement payload.

This producer does not enroll an agenda timer. Ordinary event 10 / Heartbeat 19
production and shared same-actor turn/movement arbitration are still required
before changed standpoints autonomously drive both of Lukan's henchmen.
Script 1041 requests `RunTo` for its Lukan attachee only; admitting additional
factory rows does not change the original script. Whole-world NPC movement and
Wine gameplay parity remain unverified.
The preceding [shared-foundation receipt](../local-data/test-results/2026-10-23-npc-multi-owner/attempt1/verification.json)
records that earlier batch's tests, Source checks and build.

The current original-map goal-7 check passes a genuine two-tile walking route,
paused active save, retained and fresh-server active restore, late physical
restore failure/retry, and completed save/fresh load without replay. The turn
scenario separately passes executing-cell termination, another actual
same-actor allocation, external cleanup and complete installed rollback before
its existing active/completed speech-turn save/load sequence. See the local
[body/goal verification receipt](../local-data/test-results/2026-10-23-npc-generic-motion/attempt1/verification.json).
These are headless server checks; no new renderer or Wine comparison is claimed.

## Implemented components

- `OriginalQueuedRun.ts` implements ordinary roots 7 and `0x37` (55) → `0x35` (53) → 5/6
  dispatcher, its eight-frame stack, 100-callback budget, interruptions,
  scheduling and cleanup order. It retains path history and the intermediate
  even-direction target. Initial path and intermediate-target values are
  explicit; acquiring a reused slot does not imply empty history.
- [`AuthorityOriginalNpcRunQueue.ts`](../@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue.ts)
  owns one actual NPC's movement payload in its Source world. The world constructs
  and pairs the Queue, Route and Motion owners before initialization. Bound
  requests acquire a genuine cell from the common allocator and read that
  physical cell's retained 200-byte path history. Callback tokens retain their
  exact invocation and transaction; copied capabilities refuse. Queue-local
  generations, cancellation acknowledgements and free counts commit and rewind
  with the actual common cell, event and physical scratch. Earlier Queue-only
  requests, retargets, completion, interruption and late rollback have genuine
  fixture coverage; current shared execution coverage is recorded below.
- `AuthorityOriginalNpcMotion.ts` stages the recovered movement and cleanup
  callbacks through private Motion work. It keeps the visual current AID
  separate from kinematic state. The Queue dependency uses captured operations
  bound once by the world, avoiding a module initialization cycle. Admission,
  crossing costs and failed-route cleanup use a separate owned inactive
  action-accounting policy. Mode0 alone never establishes that policy.
- `OriginalActorCollision.ts` implements ordinary native actor collision. It
  preserves recursive edge order, wall and window pieces, portal permissions,
  living-actor blocking and the separate status, blocker, class and soft-cost
  outputs. Its query ports require native loaded order and cleanup. Projectile
  collision and the modern occupancy loop are separate algorithms.
- `OriginalRunPlanner.ts` implements the ordinary outer planner using the
  recovered greedy and weighted kernels. It checks destination terrain and
  occupancy before search, preserves rejected greedy bytes and partial output
  across fallback, and caps the exposed batch to eight without truncating the
  retained direction buffer. Other native solver profiles refuse explicitly.
- `AuthorityOriginalNpcRouteWorld.ts` connects the kernels to actual acquired
  Source objects, native loaded order, canonical life state and byte-backed
  terrain. It separates collision, destination and special-object query masks,
  reads slippery and sound metadata independently of sector blocking, and keeps
  portal permission hooks in the current script transaction. Its read receipts
  reject changed objects before movement and retain quarantine until outer
  Resource and placement rollback finishes, including a failed partial apply.
  Every query checks the current map's full critter roster, including both
  controlled-player aliases, against pending travel and staged Off state. A
  trusted ScriptEngine batch charges one host observation for this check;
  it still validates each object before and after the query. The ordinary
  1,000-instruction limit remains unchanged, with no cached approval or new
  editable-script capability.
  The native slot400 predicate checks real sector terrain with its verified
  zero ignore mask, then performs ordinary collision. Its Queue adapter derives
  collision flags from the actual NPC's Spell field, AI packet and checked
  Critter AID, retaining its Human or Half-Ogre family.
- `AuthorityOriginalSpellWorld` now authenticates the exact world, NPC, Motion,
  Inputs and service tuple for the route adapter. The check also works while a
  motion transaction is pending. Its effect-target proof authenticates the
  retained Source effect pool's closed Pc/Npc roster. Each declared movement allocation
  additionally proves exclusion from actual spell subjects, pending origins
  and the controlled-parent creation/restore policy. A genuine Source Server
  can bind its finite fresh-model writer policy: ordinary Scenery still needs
  nonfire flags and literal initial EMPTY overlay lanes. Imported native goal
  queues and other Scenery writers remain outside this policy.
- `OriginalActorSound.ts` implements the numeric footstep lookup, including
  current-PC gates, armor families, six terrain sound materials and one saved
  native RNG draw. The Route adapter supplies the genuine current PC, terrain
  and saved RNG; the Source Server owns an explicit muted presentation policy.
  A source-absent Trap Use1 branch and dry center effects are bound. Compiled
  trap interception and slippery terrain skill/fall behavior still refuse.
- [`AuthorityOriginalNpcAnimationPump.ts`](../@openarcanum/agate/src/server/authority/AuthorityOriginalNpcAnimationPump.ts)
  forwards bound requests to the genuine common Run lane. Its shared profile
  refuses local clock acceptance and local event draining; World alone owns
  those operations. The earlier empty-Casting clock and local drain remain
  separate legacy behavior for unbound fixtures.

`game.runTo(target, [x,y])` and raw SCR74 now delegate transactionally to an
optional queued-movement host. Default worlds do not bind that service or run
the experimental pump automatically.

The explicit World queue binding is internal and opt-in. Once bound, legacy
adjacent-step operations refuse. The schema 57 / rules v79 delivery added the full
queued-Run continuation contract. Current schema 58 / rules v80 retains that process
image inside the complete declared movement group, with protocol 19 unchanged.
Same-epoch registry changes remain separate and must preserve the owners and
exact scheduled queue state through genuine Reference/Ground/Light publication.
Route and Planner remain caller-owned and must finish their receipts before
world teardown. The default and clock-only profiles keep the Script host absent;
the separate host option below has bounded actual Source validation.

## Opt-in Source SCR74 host

The new Server option `npcRun: {profile: 'selected-source-lukan-scripted-run-v1'}`
binds the genuine queued-movement Script host after the actual Source factory
has paired its Queue and Pump. It also requires the existing selected PC/NPC
motion profiles and their complete Source owners. The older
`selected-source-lukan-native-run-clock2-v1` profile and default worlds still
leave this Script host absent. Neither option grants general NPC movement,
heartbeat agendas or arbitrary movement providers.

The existing authority `--config JSON_PATH` option carries this profile; no
new CLI flag is needed. For example, an ignored configuration for a reviewed
Source variant can contain:

```json
{
  "dataPath": "./local-data/your-reviewed-source-variant",
  "mapId": "Arcanum1-024-fixed",
  "scriptManifestPath": "./local-data/your-reviewed-source-variant/scripts/arcanum/manifest.json",
  "checkpointPath": "./local-data/saves/source-lukan-scripted-run.json",
  "pcMotion": { "profile": "selected-source-pc16086-private-walk-v1" },
  "npcMotion": { "profile": "selected-source-npc17106-private-walk-run-v1" },
  "npcRun": { "profile": "selected-source-lukan-scripted-run-v1" }
}
```

From the repository root, after a current production build:

```sh
node scripts/with-local-tmp.mts node @openarcanum/agate/dist/authority.cjs --config local-data/source-lukan-scripted-run.json
```

The paths above are a configuration template, not supplied game data. The
current genuine Source fixture derives its input from Source4 and omits the
owned `rules/OriginalFloatingSpeech.json` declaration, retaining every retail
script/MOB/prototype byte. Combining the Run host with that competing NPC speech
writer remains unsupported. The option does not make default retail content or
the complete campaign playable.

The selected profile accepts the current genuine Lukan allocation. The declared
roster profile resolves each requested actor through its own retained factory.
Neither accepts a copied object, ID-only substitute, undeclared actor or
independently constructed service tuple.
Any admitted trusted server module may call the host; script1041 is a witness,
not an authority predicate. The actual Server factory, World, Queue, Pump,
References, Inputs and Script bindings must remain paired. Stopped, restoring,
replaced and foreign owners refuse. The separate profile policy enters content
identity, so enabling the host does not silently reuse a clock-only save identity.
The old profile's policy literal remains unchanged.

Raw SCR74 resolves its scalar actor once, then evaluates its two signed32
operands in order. It packs native LOCATION as
`low = first >>> 0`, `high = (second | (first >> 31)) >>> 0`. Thus
`(-1, 7)` produces two `0xffffffff` DWORDs; independently truncating each
operand would be wrong. The readable `game.runTo(actor, [x,y])` wrapper supplies
`first=y`, `second=x`. This Source profile explicitly refuses packed negative
or out-of-bounds coordinates under its constructor-captured map limits; it does
not clamp or reinterpret them.

A native NULL scalar remains a void no-op after the genuine live owner/draft
check. The SDK still evaluates and validates its signed operands, but the
adapter reaches no coordinate pack, Queue request or commit fence for NULL.
A foreign non-NULL actor is an explicit profile refusal, not a NULL substitute.
For an admitted actor the adapter requests its actual Queue with native opaque
argument `3`. The initial native goal is `0x37` (decimal 55). A normal false admission
result is ignored, as in the original dispatcher; already-staged priority or
allocation work is retained and the Script host returns no value. A host that
returns a boolean directly remains an SDK error.

The request uses the same genuine Script draft and its candidate common clock.
It reads no committed clock, advances no time, moves no actor and drains no
event. World alone accepts time and dispatches the common scheduler. Queue-only
common work also composes the actual clock-only Pool receipt when no overlay or
Motion operation was staged. Any reached pose/light operation still requires
the full Light path, and every real Pool word setter retains its actual Light
invalidation. This keeps the clock transaction whole without admitting a word
or pose change through the clock-only branch. Multiple Run requests in one invocation reuse one private lifetime fence, so the
unchanged 1041 loop does not consume a participant per repeated request. Queue,
Core, Script state and physical effects keep their existing transaction and
rollback ownership. The fence rechecks the genuine tuple and allocation before
apply/publication, without requiring a still-active draft after revocation;
its own undo/discard calls no fresh physical provider.

The earlier selected-profile original-map dialogue229 case passed through the unchanged
280-row DLG and 1041 rows7/12. Retail commands update all three NPC day/night
standpoints while their physical poses remain unchanged at request time;
repeated RunTo calls address Lukan. He then reaches the full
24-tile destination at `[84168,90081]` through 134 real clock pumps: 134 events
scheduled and consumed, none cancelled, one freed allocation. The case also
passes genuine rewards, a late apply fault with complete rollback/retry, both
sockets, and completed same/fresh public Save/Load without replay. Retail
script/MOB/prototype bytes remain exact; only the owned Float declaration is
omitted to avoid a competing NPC word writer.

That delivery's scheduled-SCR probe also passed through a normal verified TS/CJS loader
with one owned module while all 2,399 original manifest rows remain unchanged.
One real accepted 250ms step advances the Script/Core clock by 2000,
commits the Pool clock by 250, and schedules one event due at 2005 in PENDING.
The actual Server merges it into MAIN without consuming it; the callback runs
once. Genuine NULL and ordinary admission-false calls preserve Script flow.
Actual foreign-target, replaced-Queue and revoked-draft refusals preserve the
bounded Script/Core/Queue/pump state and exact repair/rollback.

The natural-case runtime is retained across one test-only type assertion. Its
[exact erasure proof](../local-data/test-results/2026-10-23-source-scripted-run/attempt1/natural-type-equivalence.json)
records source identities and byte-identical Node24 and esbuild CJS outputs;
production source bytes are unchanged.

That selected-profile delivery passed **370 focused cases across 26 files** plus the
two actual original-map cases: **372 cases across 28 files**. Its full production
build2 passed TypeScript 7.0.2 checks for **1,507 authored source/declaration
files**, with no authored JavaScript or unchecked source suppressions. All
engine/UI, desktop, converter and GUI stages pass, including 12 owned and 2,399
private scripts. The [delivery receipt](../local-data/test-results/2026-10-23-source-scripted-run/attempt1/verification.json)
binds the final source set, runtime results, build and type-erasure lineage.
Earlier checkpoint and shared-animation receipts remain evidence for their
recorded profiles. These cases do not establish native UI/GPU behavior,
real-time responsiveness, broader NPC admission or a complete encounter.

## Current shared Source integration

[`OriginalAnimationScheduler`](../@openarcanum/agate/src/server/authority/OriginalAnimationScheduler.ts)
now owns the shared 216 physical cells, allocation generations and event
insertion serials for admitted Casting, actor-turn and Run lanes. A Run can use
any actual first-free cell; slot zero is not remapped or assumed. The common
owner retains a physical scratch bank across lane occupancy. Every allocation
resets native path owner depth and maximum steps, and free resets path flags;
it does not erase retained directions, cursors, endpoints, limits, intermediate
target or frame interval. Queue acquires and stages the actual cell's scratch,
including before release, within the same transaction as its state changes.

The finite World adapters authenticate the actual retained lane owner, private
grant and Script draft. They expose neither the mutable scheduler plan nor a
caller-selected callback registry. Source clock acceptance opens the common
pump before scheduled SCR in that same draft; Calendar and Pool advance after
those scripts. Ordinary callback insertions enter PENDING, explicit immediate
insertions enter MAIN, and finishing the pump merges pending heads using the
recovered insertion-before-equal behavior. The selected event remains in flight
across committed native process boundaries until the lane really finishes it.
The 501-event bound applies to this modeled animation-clock domain; the separate
4,096-operation ceiling is a modern host limit. Source pause freezes the accepted
simulation clock and its remainder; this is an explicit Source policy.

An external Run interruption starts cleanup while its original event remains
queued. A genuine selected in-flight event always continues first. With no event
in flight, World resumes the head of the saved external cleanup order, one
real draft per native boundary, until that owner finishes. The order records
actual first interrupt calls and is transactional; it is not inferred from
actor paths, enrollment order or MAIN deadlines. Multiple actors can retain
external cleanup even after the head's cancellation has removed its MAIN event.
Cancellation counts cancelled events rather than consumption, and external
cleanup never calls selected-event completion. Interrupting an already selected
Run sets native slot flag 2 and retains its process, callback budget and event.
These retained boundary transactions are a modern host policy, not evidence
that original external native calls yielded. Both routes keep Source, Route,
Motion, identity, placement and rollback checks.

This is a finite writer profile. The controlled PC is the admitted spell parent;
each Run actor has no competing actor-rotation enrollment. The selected
spell lane currently admits only its reviewed empty-FX/projectile-absent path.
Nonempty FX, imported queues and unreviewed goal writers are not covered by the
scratch-overlap proof.

### Checkpoint continuation: same/fresh Source validation

The [checkpoint slice](ORIGINAL_NPC_RUN_CHECKPOINTS.md) now persists the complete
Queue frames, path and process, lane event/goal accounting and selected common
cell, together with Motion's current word, accepted frame and private offset.
Its distinct Core checkpoint API preserves MAIN/PENDING/inFlight and a partially
completed pump. The old Core idle snapshot contract remains unchanged. Restored
private keys come from the actual common candidate; Queue-local generations
are independent of physical-slot generations. Relative search-window age
excludes checkpoint downtime as an explicit modern persistence policy.

Source Save/Load still requires pause and centered idle controlled-PC motion,
with no pending owner transaction. It can represent an active selected NPC Run
or a retained native process. Raw supplier offsets remain zero; restored private
Motion offsets join lighting and public pose. Decode/apply/publication do not
replay physical callbacks, native RNG draws or scheduled Script effects. Resume
drains an already-accepted pump before any new clock. The schema 57 original-map
socket case passed same/fresh midgait and completed restoration. Five separate
genuine Source-generation checks cover retained control, external and post-free
processes, late undo and fresh-key retry.

Same-epoch registry registration retains genuine scheduled Run state only when
`process === null`; it still refuses pending Queue/Route work or an unfinished
native process. Checkpoint restoration does not widen that registration policy.

The schema 57 focused batch passed 351 cases across 23 files, including the five
genuine retained-process checks. The original-map socket case brought
coverage for that milestone to 352 cases across 24 files, with no failed or
skipped cases. The
[checkpoint evidence](ORIGINAL_NPC_RUN_CHECKPOINTS.md#verification-status) separates
those scopes and does not add earlier diagnostic passes. Full production build2
passes all TS7 checks and engine/UI, desktop, converter and GUI stages, including
12 owned and 2,399 private scripts. Build1's sandbox `EPERM` at its final script
stage remains diagnostic, not a full-build pass. The earlier 200-case suite
remains historical evidence;
no fresh GPU, native UI, campaign, original-save compatibility or performance
claim follows.

### Earlier shared-runtime verification (schema56 / rules78)

The preceding delivery passed ten common-pump cases, fifteen genuine World-owner
regressions and eight Run registration cases. A derived Source4 scene also
completes a real two-tile Run in physical slot1 while a public Salve cast occupies
slot0; it checks equal-time
MAIN order, pause/resume, physical arrival, standing cleanup and exactly one
heal. The scene changes only the declared PC spawn and omits the owned Float
declaration to avoid a competing NPC word writer; retail rows remain exact.
The complete six-tile Source Run also passes through the genuine common clock
and fixed World dispatcher, with event conservation and physical arrival.
Its Gold/Key Flags, ordinary movement/rotation and same/fresh idle-save baseline
remain checked before Run binding. After binding, the checkpoint refusal remains
checked even after the route completes; this is not queued-Run save support.
The six-tile portion uses explicit finite host ingress and does not activate a
public Source SCR74 host or default scheduler. That delivery totaled 200
focused cases across 14 files and three original-map cases in three files
(203 cases overall), plus production build3. These bounded routes do not
establish responsiveness or campaign coverage.

Those historical results are recorded in the [shared-animation receipt](../local-data/test-results/2026-10-23-shared-animation-live/attempt1/verification.json)
and [durable review archive](../local-data/test-results/2026-10-23-shared-animation-live/attempt1/review-archive/index-final.json).
The [native cap assessment](../local-data/research/2026-10-23-shared-animation-cap/assessment-attempt1/review.json)
records the exact primary closure and modeled clock-domain limit.

The dated verification sections below preserve earlier implementations and
results, including the old local empty-Casting pump, failed scheduler attempts
and their limits. Their historical receipts do not certify the new shared path.

## Native behavior that integration must preserve

Terrain blocking includes sector block masks and tile metadata. Slipperiness
uses a different metadata bit. Collision uses ordered current objects and
same-draft portal permission hooks, including Unlock3 effects. The destination
query has its own mask and reads NoBlock before object type or life.
Native object flags are field `0x13`; movement's Spell flags are field `0x14`.
The public kernel ports name these separately. Secondary Critter and Scenery
flag readers enumerate only declared bits, preserving unknown-bit rejection.

Fire avoidance checks actual Scenery animation goals. Original startup can
create a fire animation goal, and a fire effect can enqueue a goal before its
deferred overlay words are visible. Empty overlays or an empty replacement
registry alone do not prove absence. The loaded Source map contains fire
scenery; admission must inspect reached rows and the genuine world writers.

The movement callback captures the actor word before advancing a frame. An
internal turn can write that captured frame back with a new direction. Batch
completion restores the captured animation at frame zero; root cleanup instead
sets Standing. Consequently, visual animation and active kinematic movement
need separate private state. A standing-only checkpoint must reject an inactive
Walk/Run word.

Footsteps are tested against the pre-advance frame. The recovered lookup reads
the current tile's sound material and consumes the saved native RNG before
playback. A server audio policy may suppress playback, but muting cannot skip
that RNG operation. The authoritative game clock and the planner's native
wall-time budget are also separate clocks.

## Verification and remaining integration

Focused tests cover ordered collision and cleanup, portal-effect rollback,
actual greedy/weighted detours, destination gates, partial buffers, route
limits, queue interruption and reuse, intermediate-target rollback, and genuine
world pairing across pending Motion. Source motion tests retain their existing
CurrentAid, reference, light, checkpoint and late-failure checks.

The preceding ownership delivery passed 109 focused cases across eight files, with
three existing tests skipped because they require explicit GC. Twelve route
cases use real GameMap/Sector acquisition with owned native-format bytes,
including nonempty Portal/Scenery/Trap scenes, health rollback, placement
conflicts and the native slot400 predicate. Seven new ownership cases exercise
actual Queue initialization, capability rejection and common/outer rollback.
An additional original-data regression passed adjacent movement, one-octant
rotation, gold pickup and same/fresh-server checkpoints. It keeps queued
movement disabled and does not witness the new native Queue callbacks.
That delivery's full TypeScript 7.0.2 production build passed with 1,446 authored files,
all 2,399 retail script modules and 12 owned modules.

The subsequent composition passes 11 genuine Queue-owner cases, 16 Route
cases, nine composed pump cases, 23 Goal-engine/clock cases, four new RunTo SDK
cases and 31 existing scripting-runtime cases. These include a staged Off
fault after event dequeue: the queue restores its private prefix before outer
discard and can retry. Small elapsed clocks, Calendar coupling, inactive AP
policy, event conservation, interrupted-event cancellation, same-location
completion and slot reuse have separate coverage. Same-location completion
does not demonstrate a physical route.

Seven additional real ScriptEngine cases cover the batch observation, its
unchanged instruction limit, both player aliases, false candidate Off values,
pending travel, disappearing targets, caught-fault poisoning and late apply
rollback. These are host-validation tests; the actual Source route pilot is
recorded separately from fixture coverage.

The composed original-data pilot now passes the earlier Gold, rotation and
same/fresh-server checkpoint baseline before binding the genuine Queue. It
then runs from `[84188,90105]` to `[84182,90111]`: six tiles, 317 transactional
boundaries, 36 animation events and eight observed positions, using goals
`0x37`, `0x35` and `5`. It verifies Run words, final Standing/zero offset, public
poses, saved-RNG footsteps, unchanged resources/references and protected
checkpoint bytes, complete input censuses and clean teardown. This pilot
accepts clocks through the real Casting/Pool/Calendar owners but drives the
private pump explicitly; it does not exercise automatic Server scheduling or
the Source SCR host. The complete case takes 447.09 seconds. Full-world
validation overhead remains a major responsiveness problem.

The complete TypeScript 7.0.2 production build at this milestone passes for 1,452
authored files, 2,399 retail script modules and 12 owned modules. The durable
composition receipt is under
`local-data/test-results/2026-10-20-npc-queued-composition/run1/verification.json`.

A subsequent read-only diagnostic uses one fresh Source host and twelve
independently rolled-back drafts. Across three samples, median facade time is
31.59 ms for Inputs, 127.91 ms for Planner and 153.95 ms for Route's adjacent
coordinate calculation; complete preparation/rollback takes 45.04, 141.28 and
167.83 ms respectively, versus 9.86 ms for an empty draft. The registry has
3,420 objects. Clocks, RNG, allocations, poses and all source/save bytes remain
unchanged, and the case completes in 29.23 seconds. These measure complete
read facades without instrumentation hooks; attribution of the full route's
cost and any improvement still require separate evidence. The diagnostic's
new test source also passes strict typechecking.

The first optimization replaces Planner's third, discarded Input snapshot,
which only authenticated the draft, with the same captured Engine ownership
check already used by Inputs. Both complete before/after snapshots, direct
Ownership validation, source-shape checks and phase receipts remain. Ten
Planner cases include copied/expired/foreign drafts and a caught, repaired
canonical-source fault that must still poison its real draft. These and the
16 Route, 11 Queue-owner and nine pump cases pass in fresh processes.

The unchanged diagnostic then passes again with the same source census,
registry size, state checks and limits. Three-sample median facade times are:

| Read                      | Before (ms) | After (ms) |
| ------------------------- | ----------: | ---------: |
| Inputs                    |       31.59 |      32.53 |
| Planner                   |      127.91 |      90.89 |
| Route adjacent coordinate |      153.95 |     122.04 |

Planner and Route medians fall about 29% and 21% in these samples. This is a
read-cost result; the six-tile end-to-end case above precedes the optimization,
and responsive gameplay cadence remains unverified. The subsequent full TS7
build passes for 1,453 authored files and all 2,411 script modules. Its focused,
build and timing receipt is
`local-data/test-results/2026-10-20-npc-queued-composition/planner-draft-auth-attempt1/verification.json`.

Default enablement and SCR RunTo activation remain separate work.
Mixed Casting events need a shared event ordering policy. Compiled trap
interception, slippery skill/fall behavior, unsupported blocker interactions
and weighted light queries still need their complete owners when reached.
Queue checkpoints remain unavailable. New Electron/Wine
timing and rendering checks require the completed live composition.

Same-epoch registration now passes eight focused cases with genuine native-byte
fixtures. These preserve the future event and animation clock, acquired slot,
native word and frame offset; late and partially applied failures retain the
read quarantine until outer Registry and Resource rollback completes. Copied
and foreign clock/generation witnesses refuse. The explicit-GC lifetime case
also passes. Registration uses the actual Ground journal; native motion frames
retain their existing References and use the actual SourceFrame light path.
The existing 11 Queue-owner, nine pump, 16 Route and 17 default SourceWorld
cases pass separately; the default SourceWorld GC-only case was skipped in
that invocation. Thirteen existing Casting cases also pass with explicit GC.
These fixtures do not prove a live generator birth during
queued movement.

The internal Server option
`npcRun: {profile: 'selected-source-lukan-native-run-clock2-v1'}` requires the
existing selected PC and NPC motion profiles. It binds genuine Planner, Route,
Queue and Pump owners after startup publication, accepts one common
Script/Calendar/Pool/Casting clock and dispatches NPC work before plain PC
frames. It leaves normal generator, AI and light processing in place; no
Source SCR host is installed. Teardown releases the retained pump and readers
before the Source world.

This scheduler is **not accepted for normal gameplay**. The full production
build passes, but the fresh original-data integration test fails. Its first
run stopped on an acknowledgement timeout after synchronous route scouting.
Scouting now yields only after each genuine draft is rolled back and verifies
that clocks, RNG, references, allocations and poses remain unchanged. The
retry reaches both movement requests, then its first movement tick blocks for
110.04 seconds; owner and observer disconnect with `ping timeout`. There is no
reported Script or World fault. The 240-second case limit, 270-second outer
limit, socket limits, six-tile NPC corridor and concurrent public PC Run
assertions remain unchanged. Neither test proves route completion, pause/resume
or the final replicated poses. Full input/save censuses and teardown run in
cleanup; the unexpected disconnects remain failures.

The slow-query observations include native collision ports around two seconds.
Full-world pose and source validation currently repeats within the native
planner. A bounded number of dispatcher boundaries alone cannot be assumed to
split an expensive synchronous pathfinding callback. Responsiveness must be
fixed and the complete original-data check must pass before default activation.

The final build, including the explicit owned-host loader forwarding fix, passes
for 1,456 authored files and all 2,411 script modules. Its three genuine-load
cases bring this delivery to 77 focused passes and one default SourceWorld
GC-only skip. The accepted registration and loader work, both failed live
scheduler runs, exact source snapshots and build logs are preserved in
`local-data/test-results/2026-10-20-npc-queued-composition/registration-scheduler-attempt1/verification.json`.

## Measured first-tick cost and a second read optimization

An unchanged live test run under V8's 10 ms CPU sampler reproduces the socket
failure. Its first movement dispatch takes 111.71 seconds. The closed profile
contains 198.13 seconds of sampled elapsed weight for the entire process:
84.22 seconds have Queue `#findRoute` on their stack and 114.05 seconds have
Server `advanceNpcQueuedMovement` on their stack. Ground pose checks account for
132.31 seconds across the whole run, including scouting. These are overlapping
inclusive measurements and must not be added. Component-name validation and
allocation lookup are prominent self-time entries. Script snapshots and
cloning are smaller contributors in this profile.

The parser weights actual `timeDeltas`, de-duplicates recursive inclusive
samples and reports a conserving disjoint partition separately. An owned
nonuniform/recursive fixture passes its expected totals; a missing-deltas file
is rejected. A reconstructed, pinned esbuild bundle and source map disambiguate
private method names. Source-map and plain builds produce identical JavaScript
and the sampled declaration anchors align; this is reconstruction evidence,
not a claim that the live profiling bundle was saved.

The native planner is synchronous inside one queue callback. Each Route port
replays all previously reached buckets in that draft, so limiting the number
of queue callbacks alone does not split this work. A proposed pair of global
pose sweeps cannot replace the per-query checks: an offset callback can move a
Scenery object into an empty bucket, then a later callback can restore it
before the closing sweep. Locking shared component-name globals would also
change existing cross-world and dynamic-component contracts. Neither shortcut
is implemented.

Route now removes only its discarded extra Input snapshot. It authenticates
drafts using its genuine constructor Engine; Planner still performs both full
Input reads, and all stationary, bucket, row, source and lifecycle checks remain.
Temporary service-engine replacement is detected inside the actual draft's
guard, so catching the error and restoring the pointer cannot commit the draft.
The Engine reference is released on constructor failure and disposal.

The 18 Route, eight explicit-GC registration, 11 Queue-owner, nine pump and ten
Planner cases pass separately. The unchanged original-data twelve-draft read
diagnostic also passes with all 27,280 staged files and eight protected saves
unchanged. Its three-sample Route facade median falls from 122.04 to 99.23 ms
(18.7%); total prepare/rollback median falls from 134.92 to 111.78 ms (17.1%).
Input and Planner medians remain similar. This is not an end-to-end route or
frame-rate result; live scheduler acceptance remains unresolved.

The full TS7.0.2 production build also passes for 1,456 authored files and all
2,411 script modules. The profile and read optimization have separate durable
records under
`local-data/test-results/2026-10-20-npc-queued-composition/first-tick-profile-attempt1/verification.json`
and `local-data/test-results/2026-10-20-npc-queued-composition/route-read-auth-attempt1/verification.json`.

The native evidence, original assets and verification receipts stay in ignored
local data. The redistributable implementation and owned tests contain no
retail scripts or asset payloads.

## Immutable projections and the remaining planning cost

Runtime References now reuses its frozen allocation-row projection only after
the same fresh handle, pool, membership, component-name and lineage checks.
The private weak memo keys the actual Entry and exact immutable row/current-ID
records. Current-ID writes and installed universes get fresh projections; held
snapshots do not follow save/restore or rollback. Disposal clears the memo.

Ground likewise reuses only previously validated frozen scalar facts and their
pure ordering string. Every allocation review, physical check, flag read,
offset callback, artwork read and point validation still runs before reuse.
Exact offset and ordering comparisons remain current. Canonical pose comparison
uses its admitted string/integer fields directly. Three new Ground cases check
callback counts, fresh flags/artwork, signed zero, invalid words, repeated
refusals and mutations made by a later callback. Three References cases cover
metadata drift, held restore snapshots and genuine pooled allocation expiry.
The complete focused verification passes 164 cases in separate capped
processes, including explicit-GC lifetime checks and owned Ground integrations.

Before the Ground change, the unchanged original-data twelve-draft diagnostic
passes with the References projection memo. Its Route adjacent-coordinate
median changes from 99.23 to 93.28 ms. This operation does not perform a Ground
bucket sweep, so it cannot measure the Ground memo's benefit.

The unchanged complete scheduler pilot still **fails**. With both DTO changes
and the preceding Route authentication change, the first movement dispatch
takes 93.31 seconds, versus the prior unprofiled 110.04 seconds (about 15.2%
less). Both clients still disconnect with `ping timeout`; the NPC has not left
its starting tile and the PC path index is still zero at that boundary. The
case ends after 170.68 seconds. Its input/save censuses and teardown complete;
no complete route, pause/resume or final replica acceptance is established.
The existing case, outer and socket limits remain unchanged.

The remaining cost is structural: each native Route port replays every
previously reached bucket, and every replay performs a fresh full-population
pose check. Exact duplicate buckets are already deduplicated. A separate
atomic planning image could run the numeric solver over private immutable
inputs, retaining complete fresh reviews at operation boundaries. This needs
genuine callback-free projections for current flags, artwork, life and Portal
permissions; Ground's maintained ordering state alone is insufficient.
Executing arbitrary Unlock hooks during a pure search would be incorrect.
This design is not implemented by the DTO memo, and the current dynamic-query
guards remain intact. Default scheduling and Source SCR RunTo remain disabled.

The full TS7.0.2 production build passes for 1,456 authored files, 2,399 retail
scripts and 12 owned modules. Exact source snapshots, focused logs, the retained
failed pilot and build evidence are recorded in
`local-data/test-results/2026-10-20-npc-queued-composition/spatial-dto-attempt1/verification.json`.

## Atomic planning foundations

`OriginalNpcPlanningSearch` now runs the existing native greedy, weighted,
collision and Portal permission kernels against a private scalar copy. It
accepts no Entity, mutable world provider or script callback. Loaded lists keep
their supplied native order and exclusion mask3. Missing life, terrain,
Scenery goals and other unsupported facts refuse only when reached. Open,
damaged, busted and forced-blocking Portal branches preserve their native
Unlock laziness. A reached bound Unlock remains an execution boundary; reached
absent hooks are returned as requirements for the authoritative adapter to
reserve. Separate consumption lists record actual Spell, life, Portal-state,
Portal-permission and Scenery-goal reads; a later reviewer must not demand
Door state merely because the collision loop inspected that Portal's artwork.
Script candidate capture rejects inherited Off/attachment entries and changes
to the canonical table prototype without invoking their getters.
The native search count/time checks use the captured Node clock at the
original weighted-search points, after data materialization.

Supporting owner readers capture References/Ground membership, imported raw
fields, canonical life state, Editor source facts, Door state and ScriptEngine
candidate Off/attachment availability. Structural recipes inspect DATA fields
and privately branded loader targets, reject unknown proxies/accessors without
invoking them, and retain world joins weakly. Full Source validation remains a
separate operation; callback-free closing checks detect later changes to
earlier actors. Equivalent empty flag backing Sets are permitted where the
existing Source owner already permits that replacement. Resource capture
requires primitive numeric seeds instead of accepting JSON coercion objects.

At the foundation checkpoint, these readers and the scalar search were **not
connected to the live Queue**.
Ground/References capture requires a quiescent committed image. A passive
check can survive a newly prepared candidate while the committed state stays
exact, but actual application expires it. Even equal-state rollback advances
the owner epoch: the old image stays expired and a new image can be captured
after complete undo. Route integration still needs an authenticated phase
bridge for its actual common rollback, genuine NPC/PC/AI offsets and current
artwork, and the remaining child Source-capability lifetimes. Captured Base
offsets alone cannot supply the authoritative movement offset.

The existing dynamic Route checks remain in use. No faster Source scheduler
result is established by these foundation tests, and the preceding failed
scheduler pilot remains the latest end-to-end result. The experimental
scheduler stays opt-in; default scheduling and Source SCR RunTo stay disabled.

Foundation verification passes 216 focused cases in separate capped processes,
including explicit-GC ScriptEngine and Resource lifetime cases. The complete
TS7.0.2 production build passes for 1,462 authored files, all 2,399 retail
scripts and the owned modules. Exact source snapshots, logs and remaining
integration requirements are retained in
`local-data/test-results/2026-10-21-npc-planning-foundations/attempt1/verification.json`.

## Queue planning integration

The experimental Source Server now binds its genuine Route owner to
`AuthorityOriginalNpcPlanningImage`. Queue pathfinding supplies only detached
scalars to the native greedy/weighted kernels. The adapter captures complete
Reference/Ground membership and native loaded-list order, actual NPC/PC/AI
offset precedence, private current artwork, ScriptEngine candidate state,
canonical life state, Editor source metadata, Door state and the current PC
leader. It does not run editable scripts inside the numeric search.

Original Portal Unlock availability comes from both decoded effective Source
slot3 and the actual Engine candidate. An absent compiled binding cannot turn
a bound original script into a default. Open/damaged/busted branches preserve
their lazy reads; unavailable source data refuses only when that port is
reached. The adapter enrolls absent Engine hooks and the ordinary Social
leader read at the authoritative boundary when the solver actually uses them.

Fresh full reviews surround search. Passive checks follow every callbackful
review and run again at installation: Motion mints a private, one-use fence
bound to its actual Work, draft, step, Queue provider and placement. Placement
invokes it after its last validation callback and before its first write.
Rotation/continuation boundaries without a fresh Route read retain their
existing Queue/Motion checks. Copied tokens and prepared placements grant no
movement authority.

Actual Ground/Reference prepared receipts can renew a planning image only
after their recorded rollback and complete physical undo. Renewal creates a
new capability; an equal-state undo never revives the old one. Source child
lifetimes, Manager acquisition records and supplemental private motion state
remain part of the proof. Retained terminal adapter receipts clear their world
closure on disposal.

Complete Source capture initially exceeded the generic structural edge bound,
then the diagnostic's 512 MiB heap. Reference/Ground rows now use fixed groups
of64 with every group checked and released. Structural storage shares weak
references, stores primitives directly, and omits redundant stored edges for
permanent own DATA fields while retaining target lifetime/prototype checks.
Earlier mutable/absent observations remain fenced even if later locked.
Individual structural limits, the 512 MiB diagnostic heap and the existing
data/time limits are unchanged. The full 3,400-plus-object Source capture now
completes under those limits; this alone is not scheduler acceptance.

The native scheduler remains opt-in. Source SCR RunTo, queued checkpoints,
PC-led restriction behavior and the other explicit unsupported native ports
remain unavailable. Actual complete scheduler results and verification receipts
are recorded separately below.

The unchanged complete Source scheduler pilot now reaches the new Queue search
without a Script/authority fault or heap exhaustion. Its first50ms dispatch
took31.86s, versus93.31s in the preceding DTO-only pilot. Both clients still
reported ping timeouts, so this is **not complete scheduler acceptance**. No
socket timeout, frame count, terrain corridor or memory limit was relaxed.
The full Source capture plus strict scalar-input validation also passes in a
separate bounded diagnostic; its equal-location path deliberately performs no
movement and proves no route completion.

The remaining per-frame cost includes repeated Queue World/writer proofs,
Planner and NPC Input/Ownership/inventory reviews, and nested Route center
operations. Capturing the full world planning image on every movement frame
would increase both cost and retained memory.

Final verification passes114 focused cases in13 separate capped processes,
including actual Queue late-fault/retry, multi-chunk renewal, explicit GC,
Source Unlock metadata and registration regression cases. The complete TS7.0.2
production build passes for1,468 authored files, all 2,399 retail scripts and
12 owned modules. Exact source snapshots, logs, retained failures and bounded
peer evidence are saved in
`local-data/test-results/2026-10-21-npc-atomic-planning/attempt1/verification.json`.

## Reducing movement review allocation

Motion still receives one detached full Step view on entry. Adjacency, effort,
center and footstep callbacks now use a private Queue guard directly instead
of cloning the entire 200-direction path and process again. Each callback still
checks the actual Step, draft, executing callback, World and current frame.
Effort reads its depth/slot flags freshly; no mutable Queue context is exported.
The genuine fixture reaches Walk/Run begin and also verifies that a Source
mutation during view materialization is rejected, rolled back and retryable.

Structural recipes intern identical own-key, Map, accessor and flag observations
within one recipe. Every read still observes current data before looking for an
identical tuple. Different observations remain separate witnesses, including
ones whose underlying data is subsequently repaired. Weak indices do not grant
allocation or gameplay authority, and all existing recipe limits and disposal
rules remain in effect. The new comparison uses a captured intrinsic so a
temporary global comparator replacement cannot erase a changed observation.
History links are read as own descriptors. A new key-list witness can be
omitted only when the target was already nonextensible before traversal and
every freshly read property is nonconfigurable. Such keys cannot change;
writable values, prototypes and all earlier key-list witnesses stay checked.

A profile of the baseline and intermediate Source bootstrap/capture diagnostic
shows substantial time in structural assertions. Its equal-location search
remains a capture diagnostic, with no final speed claim or movement acceptance.
Selected-only NPC Input and empty
Casting shortcuts were reviewed and left unimplemented: existing full readers
also validate the wider Ownership census, current Reference allocation and
Source lineage. Replacing those readers requires preserving that complete
scope rather than retaining an earlier successful result.

Final verification passes 151 focused cases in 15 fresh capped processes and
the complete TS7.0.2 production build. The unchanged complete Source scheduler
pilot still fails: its first 50ms dispatch took 31.06s and both clients reported
ping timeouts. No engine fault or heap exhaustion was logged. The small timing
change from the preceding 31.86s run does not establish a substantial speedup.
No socket timeout, corridor assertion, memory cap or Source activation gate was
relaxed. Complete corridor and pause/resume acceptance remain unwitnessed.

The next performance investigation should profile the whole actual dispatch,
including repeated World/Reference and Ownership reviews, before replacing
them with a genuine complete read-set proof. The new Step/observer changes,
exact final sources, intermediate profiles, rejected shortcuts and complete
failure log are retained in
`local-data/test-results/2026-10-21-npc-step-reviews/attempt1/verification.json`.

## Joined Ground and Reference review

A full CPU profile of the unchanged real-map scheduler identifies structural
planning assertions as the primary dispatch cost. Across the sampled movement
dispatches, they account for about 15.7s inclusive; Reference population
validation accounts for about 14.5s within overlapping call stacks. The World
writer-policy proof accounts for about 68ms. These sampled totals are diagnostic
and must not be added together or treated as a wall-clock acceptance result.

The adapter previously asserted its Reference population immediately before
Ground asserted that same population again. Ground now accepts an optional exact
population constraint and still performs the complete owned Reference assertion,
Ground DATA recipes and Source lifetime checks. The adapter uses that joined
proof once at each existing boundary. A combined snapshot reader returns the
existing frozen Ground rows and weak actor roster after one complete assertion,
replacing two consecutive independently reviewed projection reads.

No successful validation is cached. Wrong genuine populations, independently
disposed owners, late physical changes and revoked Source children still refuse.
Stable-Reference rollback keeps the exact population and renews only the Ground
capability; allocation-generation rollback must supply its actual renewed
population. Full reviews and closing checks around callbacks remain in place.

A separate Ownership census closure-hoist candidate remains uninstalled so the
real-map measurement can isolate this change. The Reference/Pool audit found no
hidden linear lookup on the active path, and its proposed scope-threading change
was also left unimplemented because the intervening helpers can run callbacks.

Final verification passes 123 focused cases in 13 isolated capped processes
and the complete TS7.0.2 production build. In the unchanged real-map scheduler
test, the first 50ms dispatch takes 23.96s, compared with 31.06s before the
joined proof. Both clients still report ping timeouts; complete movement and
pause/resume acceptance remain unwitnessed. There is no logged engine fault
or heap exhaustion. All memory, timeout, corridor and activation gates remain
unchanged. The paired runs show a useful reduction, not playable tick latency.

Final sources, regression logs, baseline CPU profile, deferred research and
the remaining failure are recorded in
`local-data/test-results/2026-10-21-npc-joined-planning/attempt1/verification.json`.

## Permanent raw facts and retained review boundaries

Raw recipes now retain a permanent prototype certificate only when an ordinary
target is already nonextensible at its first observation. Such a target cannot
change its prototype. Writable values, inherited fields and the first prototype
of an initially extensible target remain checked. References use the captured
native WeakRef constructor, so replacing the public constructor cannot redirect
a certificate to a different object.

Consecutive descriptor rows for the exact same saved WeakRef reuse its strongly
held target within one assertion. The first dereference and Proxy check remain
for each run, and every descriptor read and comparison stays in its original
order. Diagnostics format a property name only on failure, through the captured
String intrinsic. Five new cases cover these invariants, including mutation and
repair during a dynamic comparison.

A proposed review-entry fusion was rejected and the adapter restored exactly
before final verification. Frozen child arrays can be Proxies, or ordinary arrays
with custom iterators; removing their iteration or a subsequent entry fence can
drop an observation. All full review boundaries remain. Sharing the Universe
and Reference registry witness is also deferred: retaining both capture-time
observations is insufficient if it removes the later runtime registry check
after callback-bearing work.

Final verification passes 128 focused cases in 13 isolated capped processes and
the complete TS7.0.2 production build. A separate diagnostic uses the actual
Source Server and role owners without source overlays. Equal-target planning,
Source mutation refusal and exact restoration, a request-accessor mutation at
the retained pre-solver fence, disposal and rollback all pass. This diagnostic
does not establish movement acceptance.

The unchanged real-map scheduler still fails. Its first 50ms dispatch takes
24.27s, compared with 23.96s in the preceding run, and both clients time out.
These paired measurements show no measurable gameplay speedup from this change.
No engine fault or heap exhaustion is logged. Complete corridor and pause/resume
acceptance remain unwitnessed; memory limits, socket checks and Source activation
gates remain unchanged. Further performance work needs to address the repeated
full-world validation rather than assume cheaper individual field checks solve
the dispatch stall.

Final sources, regression/build logs, the genuine diagnostic, rejected fusion
and qualified registry-sharing research are recorded in
`local-data/test-results/2026-10-21-npc-raw-permanent/attempt1/verification.json`.

## Fixed native observations and shared registry history

Raw observations and the private Prototype bridge now use captured native
operations throughout their successful paths. Replacing public JavaScript
helpers cannot invoke a callback between these checks. Primitive property keys
and private descriptor writes retain explicit validation; physical changes,
owner retirement and disposal still refuse.

The early Universe registry capture and later Reference registry capture now
append to the same owned Raw history. Both observations still occur at their
original sites. Equal tuples share storage, while changed tuples remain witnesses
even if a later callback repairs the registry. The Reference manager descriptor
remains an independent observation. Only the intervening Universe and initial
Source lifetime checks were made callback-free. Full Reference, History and later
Manager reviews retain their separate fences; successful verdicts are not cached.

Verification passes 266 cases in 20 fresh capped processes, the full TS7.0.2
production build, and the genuine Source capture diagnostic. A broader fixture
also exposed an old expectation that native null item parents were omitted.
Replaying the prechange production sources reproduces that failure. The corrected
test checks the existing canonical null before and after binding; production
conversion behavior did not change.

The unchanged real-map pilot reduces the first dispatch from 24.27s to 17.83s.
Both clients remain connected, two movement advances complete, and the test
reaches pause/resume. Resume then fails the lighting monotonic-clock guard:
manual paused frames have already accepted a later absolute timestamp, but
resume resets the Server baseline to an earlier wall-clock sample. Complete
corridor acceptance remains pending. Memory limits, socket checks and Source
activation gates remain unchanged; 17.83s is still excessive tick latency.

Exact sources, regression/build logs, preserved failures and baseline replay are
recorded in
`local-data/test-results/2026-10-21-npc-fixed-registry/attempt1/verification.json`.

## Monotonic pause and resume boundaries

Server ticks and pause commands now retain one monotonic accepted wall-clock
timestamp. Older callbacks consume no elapsed time. Resume first acknowledges
the boundary while the world is still paused, so lighting observes that interval
without charging it to animation. Script, Calendar, Casting, overlay and Light
clocks retain their distinct native scales, including Light's existing small
elapsed-time remainder. A boundary tick that stops or faults the world refuses
the command before changing pause bookkeeping or returning a success response.

Two owned actual-Server regressions exercise future paused frames, resume with
zero elapsed time, stale callbacks, subsequent ordinary clock progression, and a
lighting failure during resume. All 156 focused cases in seven isolated capped
processes pass, along with the full TS7.0.2 production build.

The unchanged real-map pilot now passes pause/resume and its zero-time checks,
then continues concurrent PC/NPC movement. The full route still exceeds the
existing 240-second case limit. Its first dispatch takes 18.32s; recorded later
dispatches take roughly 3–7.7s. No authoritative fault, heap exhaustion or socket
timeout is logged. Full route acceptance remains pending, and Source scheduling
still requires explicit opt-in. Original SCR RunTo binding and queued checkpoints
remain unimplemented. Further work must reduce the repeated full-world reviews
before enabling this path more widely.

Exact sources, passing regression/build logs and the retained timed-out pilot
are recorded in
`local-data/test-results/2026-10-21-server-pause-clock/attempt2/verification.json`.

## Closing the intervening History review calls

History lifetime assertions, Reference population assertion entry/return, and
Manager allocation/document assertions now use captured native helpers. The
successful interval between the two History Map reviews no longer dispatches
replaceable public JavaScript helpers. All existing fact checks and their order
remain, including both full Map comparisons and the standalone/rewind paths.

Three new genuine Source cases cover 17 replaced public helper slots, physical
identity and registry changes with exact repair, retired allocations, and
independent Source child/owner retirement. All 186 focused cases in 11 isolated
capped processes and the complete TS7.0.2 production build pass.

This is preparation for composing the two History reviews; it does not yet
remove a scan or establish a gameplay speedup. The preceding real-map timeout
remains unresolved. Sharing must retain both capture-time observations and each
child lifetime, while every standalone and rewind assertion stays complete.

Sources, tests, build logs and bounded peer evidence are recorded in
`local-data/test-results/2026-10-21-history-native-interval/attempt2/verification.json`.

## Joined History capture and actual ordering dispatch

History-backed Ground captures can now append their genuine later Map
observation to the Reference capture's owned Raw history. Both ordered
observations survive, including a changed later observation followed by repair.
The Ground child retains independently captured Source lifetimes. Parent
revocation precedes callback-capable cleanup; child cleanup preserves the
parent's independent ownership, and interrupted cleanup can be retried.

The canonical joined assertion performs the complete Reference/shared Raw
review, Ground Raw review, and exact child-lifetime tail in one native interval.
The partial helper grants no Map approval. Standalone History, generic Ground
and rollback/rebase paths retain complete Map checks. No successful verdict is
cached across invocations and no caller flag can suppress a full review.

NPC capture selects from the genuine retained ordering owner. History-backed
worlds use the joined path; Editor-backed worlds keep the full generic path.
The first real-map integration attempt exposed an incorrect unconditional
History-only call. Its failure is retained, and a genuine Editor/History
dispatch regression now covers the corrected selection.

All 289 focused cases in 21 isolated capped processes and the complete TS7.0.2
production build pass. The unchanged real-map pilot uses Editor ordering, so
History sharing is inactive there. It again passes pause/resume and zero-time
checks, then continues concurrent movement until the existing 240-second case
limit. Its first dispatch takes 17.91s, with no logged authoritative fault,
socket timeout or heap exhaustion. This batch establishes no gameplay speedup
for that map. Complete route acceptance remains pending; the next investigation
targets an adjacent duplicate full Reference review on the actual Editor path.

Final sources, genuine regressions, build logs, the retained integration failure
and the corrected timed-out run are recorded in
`local-data/test-results/2026-10-21-history-ground-join/attempt2/verification.json`.

## Strict Reference read at Ground capture

Ground capture now obtains the genuine frozen Reference population through a
purpose-specific reader that first performs its complete capture-time assertion.
The native Raw factory and local record construction can then proceed without
the adjacent duplicate full Reference assertion. The generic reader, standalone
full assertions, rewind/rebase bodies and final Ground assertion remain intact.
The earlier pending-state check can change which invalid-input diagnostic wins;
it does not make an invalid population usable or cache a successful review.

Two actual Editor-backed regressions cover private population identity, pending
work, physical registry drift and repair, owner lifetime, replaced public helpers,
and a genuine child-capture callback that changes registry order after the read.
The closing full Ground assertion rejects that late mutation. All 291 focused
cases in 21 isolated processes and the full TS7.0.2 build pass, including 1,468
authored files, 2,399 retail scripts and 12 owned modules.

The unchanged real-map test again completes its pause/resume and zero-time
assertions, then reaches the existing 240-second case limit during concurrent
movement. Its first dispatch takes 17.79s; the bounded logged later dispatches
remain several seconds each. There is no logged authoritative fault, socket
timeout or heap exhaustion. This does not establish a meaningful speedup or
complete route acceptance. A separate unchanged-test CPU sample is the next
diagnostic, so the sustained cost can be measured before another optimization.

Exact sources, regressions, static reviews, build and failed real-map logs are
recorded in
`local-data/test-results/2026-10-21-reference-ground-strict-read/attempt1/verification.json`.

The separate 10ms CPU sample reproduces the same time limit. Its 249.95s of
sampled elapsed weight includes 133.83s beneath the Server's queued NPC movement
dispatch. Within that dispatch, Ground and Reference validation remain prominent;
InventoryOwnership has 40.90s of source-inclusive attribution and fixed component
name checks have 8.56s of self attribution. Source-inclusive totals overlap and
must not be added. These measurements cover multiple dispatches, including the
first route, and do not establish an individual frame cost or gameplay acceptance.
The exact unchanged test inputs reconstruct byte-identical plain/source-map
JavaScript; declaration mapping is reconstruction evidence, not a saved live
bundle or sampled instruction location. The raw profile, weighted summary and
disjoint native/outside-native partition are retained separately in
`local-data/test-results/2026-10-21-reference-ground-strict-read-profile/attempt1/verification.json`.

## Invocation-local ownership census witnesses

The full ownership census now stores private DATA witnesses and uses shared
reader/reviewer functions, replacing two escaping closures per entity. Every
original world-field read, descriptor comparison, provider boundary and closing
census check remains. Witnesses are appended with a captured native own-property
definition using a null-prototype descriptor, then visited by dense index. Public
Array hooks cannot receive the new records and rewrite their saved baseline.
No census or successful validation result is retained between invocations.

Two regressions extend the genuine census fixture to 21 cases: descriptor-only
changes during the real grid provider, and attempted baseline poisoning through
public Array observers. The pre-refactor engine passes all 21. An ignored
single-source overlay of the unsafe draft reproduces the privacy failure, with
20 passes and one failure in its push lane; that failure stops the combined case
before its iterator lane. The unsafe draft was never installed as tracked engine
source. The corrected refactor passes both observer lanes and exact-repair checks.

The broader run passes 212 cases across 15 files. Its long network file runs in
two complementary fresh processes, retaining every original test and assertion;
the earlier whole-file budget interruption is preserved separately. Two explicit
TS7 annotations have byte-identical emitted JavaScript, so the runtime evidence
is carried across those type-only fixes. The complete TS7.0.2 production build
passes for 1,468 authored files, 2,399 retail scripts and 12 owned modules.

The unchanged real-map test still reaches its 240-second case limit during
concurrent movement. Its first dispatch takes 17.78s versus the preceding 17.79s,
which establishes no meaningful speedup. Pause/resume and zero-time assertions
complete; no authoritative fault, socket timeout or heap exhaustion is logged.
Complete route acceptance remains pending. Further performance work must address
the active Editor path while retaining checks across callbacks and commit phases.
Source scheduler activation, public SCR RunTo and queued checkpoint support remain
gated.

Final source snapshots, the successful regressions and build, the unsafe-draft
discriminator, retained interrupted/typecheck attempts and actual-map timeout are
recorded in
`local-data/test-results/2026-10-21-ownership-census-witness-hoist/attempt1/verification.json`.

## Immutable indexes over captured planning data

Reference populations and Ground planning images now expose private-lifetime
views over their already captured immutable data. Ground builds indexes for
handles, loaded tiles and Find partitions without invoking another Source,
ART or offset provider. Selected actor resolution checks the original Manager
allocation lifetime. Registry apply and rollback each expire the old generation;
disposal revokes the parent before callback-capable cleanup.

These APIs read a captured snapshot. They do not certify the current mutable
ECS or authorize execution. Metadata-only Source records keep their unavailable
fields and cannot acquire an actor or execution grant. An unloaded Find
partition remains visible in the captured metadata, but both generic and indexed
queries require the original loaded-sector coverage.

NPC planning obtains its seed through these indexes, then disposes the temporary
views. Its full physical reviews before and after search, installation checks,
callback boundaries and rewind checks remain in place. This is a foundation for
the larger state-ownership work; it does not activate a live canonical world or
establish a movement speedup. The preceding real-map timeout remains the latest
movement acceptance result. Source scheduler activation, public SCR RunTo and
queued checkpoints remain gated.

The focused verification passes 157 cases across nine files: seven unchanged
Reference cases carried from their closed run, plus 150 cases in fresh isolated
processes. Ground's 46 cases run in three complementary groups at the same
memory limits. The complete production build passes; subsequent test-only
coverage and teardown corrections also pass the final TS7 test typecheck.
The earlier whole-file allocation failure and both intermediate test failures
are retained separately, with no failed results counted as acceptance.

Exact sources, tests, static reviews and verification evidence are recorded in
`local-data/test-results/2026-10-21-canonical-runtime/attempt1/verification.json`.
