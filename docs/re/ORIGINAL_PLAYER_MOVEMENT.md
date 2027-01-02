# Original controlled-player movement

The selected PC16086 implementation has an explicit experimental Server
Walk/Run driver using original ART deltas and ordinary-critter speed rules.
Current v9 validates actual native unit crossings, including source-clip
sideways drift, and replans from a genuine completed center when the old planned
tile no longer matches. It preserves the original goal and pending Use ownership.
The earlier v7 paused, centered-idle checkpoint delivery passed its direct,
composed and actual Source same/fresh-host cases. The default 1280×900 native pilot also
passes all 28 gates, including paused Save/Load and a fresh Door interaction. The preceding
v6 two-frame Source7 diagnostic measured 861 / 831 ms, so responsiveness remains
unfinished; that is historical evidence, not a v7 measurement.
The completed v3
owner/observer Door/container/Sogg
case, production build54 and native Door pilots keep their earlier scope. The completed v2 Run baseline passed separate owner/observer Walk
and Run routes, all 21 native Run gates, all 162 UI cases across four fresh
processes and production build50. Those results retain their exact earlier scope.
Default player routes keep their existing 1000 ms-per-tile movement,
interactions and checkpoints. Loading motion content alone does not select the
experimental mode.

## State and transactions

`AuthorityOriginalPcMotion` owns the accepted logical location, native screen
offset, gait, accepted Run request, frame, absolute frame deadline and adjacent
segment target.
`AuthorityOriginalCurrentAid` owns the live native ART word. Imported Visuals,
Base offsets, canonical prototypes and original source files stay unchanged.

The input reader verifies the actual player allocation and its world-specific
Resources, Social, Campaign and Progression owners. Effective Dexterity, the
extraordinary-Dexterity bonus and native speed clamps drive frame cadence.
The initial profile supports the ordinary conscious Human body, empty current
Spell/Critter flags and the reviewed source effect64 branch. Unsupported
status/equipment/body cases refuse rather than becoming neutral defaults.

Walk and Run clips are independently parsed from the original ART suppliers.
The authority checks every direction, frame delta, center, Meta/Stage document
and declared file hash through the actual captured AssetLoader. Loaded content
alone does not authorize movement. Walk remains the default requested gait.

One genuine ScriptEngine draft stages one motion operation. The common commit
installs physical occupancy and the private offset before the ground/light
update, then installs the ART word. Each individual frame retains the genuine
published reference generation and consumes one exact private overlay prefix;
it avoids rebuilding source seeds and the allocation universe. Fresh complete
ordered membership, lineage, allocation and all-owner pose/render guards remain
fresh in each transaction phase, under the explicit phase ordering below. General
and mixed operations retain their existing full path. Derived-state undo
precedes physical rewind. A preparation or reversible application failure
leaves the previous accepted frame, location, word and deadline intact.

Logical crossing and native center arrival are separate events. Every actual
unit crossing checks current loaded terrain, registered blockers, diagonal
corners, AI reservations and unsupported travel cells before physical commit.
Original East/West motion can cross one coordinate first; real odd-direction
clips can also drift sideways over long straight continuations. The retained
`4305D0`/`4B9420` ASM does not impose the former planned-tile rectangle or
silently reset straight offsets.

At a genuine completed center, an unexpected actual tile triggers normal
PathFind to the same original final goal. The replacement immutable cursor and
Motion continuation commit together, retaining command ID, Run request,
pending Use, target lease, epochs and start time. A missing route interrupts at
the accepted offset. Straight continuation retains frame phase, deadline and
overshoot; an actual turn keeps the native reset behavior. Only final completion
centers and returns to Stand. No clip edits, forced recentering or teleport are
used.

### Original engine invalidation and spatial indexing audit

The local `Arcanum.exe` has SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Existing private Ghidra exports of that exact executable corroborate the
recovered C at the addresses below. These are observations about the original
algorithm, not permissions to skip the authoritative transaction checks here.

| Original operation                        | Verified shortcut                                                                                                                                                              | Relevant identity or flag                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `45F820` encumbrance update               | Recompute carried weight after an inventory mutation, then return if the encumbrance _tier_ has not changed. A tier change updates effect `0x9e` and notifies animation speed. | Critter inventory count/list fields in `Obj.h`; weight walks that critter's inventory, not the loaded map.                            |
| `436F30` and `4305D0` animation update    | Set `AnimRunInfo.flags` bit `0x80` when speed changes. A movement update recalculates ART frame interval and effective speed only while that bit is set, then clears it.       | `0x80` is an animation-slot dirty bit, separate from critter flags. `42EE90` reads effective Speed when invoked.                      |
| `4407C0` object lookup                    | For a loaded location, read `sector->objects.heads[tile_id]` and filter with `OBJ_TM_*` type mask and object flags. Rectangular queries use bounded sectors and tiles.         | The type mask narrows query results; `OF_INVENTORY` excludes carried objects in the unloaded-sector fallback.                         |
| `4DD320`, `4F7250`, `4DF310` moving light | Update the light's sector list entry (or just its offset), mark the light modified and invalidate the union of its previous and new screen rectangles.                         | `LF_MODIFIED` is the light's own `0x80` bit; `SectorLightList.modified` tracks sector persistence. Neither is the animation-slot bit. |

The original also checks encumbrance when admitting a Run goal (`anim.c`,
`13339` in the recovered source), so the dirty animation flag is not a global
promise that carrying state never needs another read. Other speed writers in
the recovered engine include stats, effects, items and critter changes.

Our separate native NPC movement continuation already consumes the slot
`0x80` speed refresh (`OriginalAttackMoveUpdate.ts`); the selected PC Walk
driver does not yet have equivalent event-driven input invalidation. Its
input reader rechecks source stats, Resources, Campaign, Progression,
Social and current carrying through repeated transaction phases. At audit
time, Light also performed complete fresh Reference/owner population reviews
during ordinary Walk drafts. Versioned offset, word-only and same-sector
crossing paths now use localized checks under their stated guards.
The full-review policy catches uncoordinated actor, registry and component changes but
has work proportional to the loaded population, unlike the original's
tile/sector queries and local dirty updates.

Next implementation boundary: make the world/registry, actor binding,
inventory/carrying, stat/effect, and light-owner mutation paths publish
monotonic revisions with reversible draft-local changes. A Walk draft can
reuse its validated population/input facts across phases only if the
relevant revisions and allocation incarnations still match; pending writes
must be read from the draft, and restore/rebind must invalidate the cache.
Keep full audits on composition, import, save/load and unversioned external
mutation boundaries. An `InventoryOwnership.lifecycleRevision` already exists,
but does not by itself cover every direct source component or metadata edit.
Test late mutation, removal/reinsertion with the same ID, restore, and rollback
before removing any fresh full review. Spatially indexed live Light updates
can then operate on changed owners and affected tiles/rectangles.

The last Electron route measured 1,403 ms p95 for native Walk, with all 202
active ticks above 50 ms. Across ten controlled headless ticks, motion input
reads sampled about 0.76 seconds after the carrying optimization, while
generator/AI and Light population reviews sampled about 1.9 and 1.8 seconds.
The dirty speed bit alone therefore cannot account for the remaining gap;
the repeated whole-population work and multi-draft ticks need separate
measurement after versioned invalidation is implemented. The subsequent
word-only and same-sector Walk paths use the existing roster/allocation
revisions and localized Light/Ground updates. Their bounded Electron results
are recorded in [first alpha](../FIRST_ALPHA.md#versioned-same-sector-walk-crossings).
This source audit alone makes no runtime or performance claim.

## Run intent and admission

Protocol 17 adds optional `movementModes:["walk","run"]` to snapshots only for
the supported experimental host. Its absence retains the default Walk-only
client behavior. The Movement selector stores a client-session preference for
subsequent moves. Each Move may carry one optional boolean `runRequested`, with
absence meaning false; nonbooleans refuse before consuming the command ID.
Default hosts reject explicit Run-request fields. There is no mid-route gait
toggle RPC, inferred Ctrl key state or invented native `always_run` setting.

The accepted route captures user intent once. The private motion owner admits
Run only with the genuine current carrying profile, native encumbrance below 4
and positive current source FT under the selected conscious/empty-flag branch.
`InventoryOwnership` supplies complete retained or genuine candidate inventory
weight; its current Strength-derived capacity is checked against the same
primary-stat/Resource prefix. The native signed32 encumbrance table classifies
those facts. Missing carrying support, foreign owners, unsupported flags or
uncoordinated input-generation changes refuse. At encumbrance 4 or above the accepted
request is cleared and the gait is Walk. An unconscious or depleted actor is
outside this selected moving profile; exhaustion/life transitions are not
implemented by an animation-only fallback.

Run uses native CURRENT_AID selector 6 and its independently parsed original ART.
The actual Source7 Human speed 8 case has 50 ms frames; body, effective speed and
gait determine cadence rather than a universal Run multiplier. Private accepted
request, gait/frame/deadline and source word stay in the same transaction.
Straight continuation consumes that private state rather than repeating the
client's request. Normal finish or interruption retires the accepted request.
The public authoritative pose determines rendering; a UI preference never does.

Current empty Critter flags prove CombatModeActive is absent, so the reached
native periodic-fatigue block does not run in this narrow branch. The actual
route's unchanged FT is evidence for that case. It does not mean all original
Run is free, nor establish a per-frame or per-tile fatigue charge. Counter
initialization, lifetime and reached-call cadence, flagged/combat writers,
concealment and exhaustion transitions remain unfinished. The native AP check
is not treated as a realtime fatigue charge.

## World and client integration

The explicit `pcMotion` profile composes a genuine motion owner only after
verified clip loading. Initial integration uses Editor source occupancy. It
does not claim native insertion/list history. Spell admission reads the actual
paired motion owner's AID and offset; caller callbacks and public rendering
poses cannot supply those facts.

The client accepts an optional player `sourcePose` with `movement:null`. It
draws the exact announced direction, frame and native offset, without tile
interpolation or local frame advancement. A standing pose can retain an
interrupted offset while remaining idle. Active Walk/Run poses remain moving
while paused and keep mutation, inspection, merchant and combat guards active.
Inventory recovery still needs its exact accepted command ID; a pose alone
cannot invent a retry ticket.

The bounded Server driver consumes elapsed time in one genuine Script tick,
with the existing 250 ms clamp and 8x game-clock scale. At most eight further
zero-elapsed ticks repay due frames, for a maximum of nine per outer pump.
Absolute deadlines retain any remaining debt. Pause freezes the game clock
and its deadlines; Resume does not rebase native phase onto wall time. Routes
are bounded to 128 points; continuation or drift replanning occurs only at a
genuine completed center. Each actual partial tile crossing runs terrain, discovery and position
callbacks once before the next frame.

Collision retains the conservative planned-segment reservation check and also
checks the actual destination and corners. The host's captured travel/AI
obstacle observation runs inside a Motion/Source review envelope and is
rechecked before common apply; the callback grants no movement authority.
This is an explicit host collision policy, not recovered native list order or
general collision parity. Original jump tiles and map activation remain refused
before physical placement.

The authored long-clip regression fails the old rectangle guard and passes the
corrected owner through 32 segments. All 18 motion-owner and 35 composed
SourceWorld cases pass, including reservation/corner refusal and rollback;
composed host checks cover same-goal route replacement and retained Use lease.
The production build passes. A real original-data run subsequently completed
the long Door approach and opened the entrance after 127 normal frames, then
reached and paid for Apprentice Heal. It hit its 1,205-second test deadline
before the post-payment AI and retained/fresh SaveLoad checks completed.
Those lifecycle checks and interactive performance remain open; this partial
run is not a full integration pass.

Normal generator ticks now run in this profile, including birth preparation,
allocation and registration, as well as retained NPC AI. Ordinary source NPC AI
and script/calendar/decay processing keep their existing paths. The explicit
`same-allocation-registry-rebind:generator-births-enabled` policy is included in
content identity and announced at startup; native disabled flags are unchanged.

A genuine runtime registration may replace the registry between completed motion
drafts while retaining the selected actor allocations, leases and reference
identities in the same Resource epoch. Source registration is prepared after the
Light candidate has captured its current pose. Its generation, Inputs and Motion
bindings install immediately after References and before links/Light; the
Backend/AID and Pool bindings follow that derived prefix. They retain the exact
accepted motion state, logical tile, offset, frame, absolute deadline, live word
and overlay continuations without reseeding clocks or semantic generations.

Pending motion/read/word work, a foreign or replaced selected allocation, and
uncoordinated Resource-generation changes still refuse. On undo, source reads remain
quarantined until the actual outer registry/reference rewind and completion tail.
This is genuine runtime registry composition under Editor occupancy, not recovered
native insertion history or general allocation-changing script admission.

The trusted developer opt-in is `--source-pc-walk`. It passes the fixed
`selected-source-pc16086-private-walk-v1` profile through the desktop host's
private IPC. Renderer and socket intentions cannot enable it. The Server
copies and freezes the exact policy tuple and includes the selected bounded
policy in content identity. It requires the genuine Editor source capsule and
complete selected motion suppliers; unrelated modules refuse it. The separate
`--source-npc-agenda` flag requires that selected PC profile and privately
forwards the fixed Source Motion/Run/Agenda policies. Neither flag changes
default startup; the [training entry command](../AI.md#experimental-desktop-entry)
selects both explicitly.

The v7 intention scope includes plain Move/Run, world-object Use approaches,
Pause/Resume and idle read-only panes. Existing moving BUSY rules remain, with
Townmap still readable while moving. Idle Use/Examine/container Inspect,
Take/Put/Take All, ground Pickup/Drop, Talk/replies/Close and merchant Buy/Sell/Close
are admitted only through their existing target, revision, inventory and private
capability checks; an allowlisted command does not grant an unsupported object
or retail operation. Attribute purchases/equipment changes, companion orders,
combat mutations, held-item Use/casting and travel remain unavailable in this
profile. Source Save/Load is restricted to the centered-idle boundary below;
moving or retained-offset state is never omitted or reconstructed on Load.

## Centered idle checkpoints

The v7 Source profile uses modern checkpoint **schema 51 / rules v70**, with
protocol **17** unchanged. This is the engine's versioned JSON format, not an
importer for original Arcanum save files. The Server requires Pause and no
accepted movement/approach route. The genuine Motion owner independently
requires centered Stand: no gait, frame deadline, target, awaiting-center state,
accepted Run request, completed-segment marker, pending transaction or retained
screen offset. A paused active frame or interrupted offset still refuses.

The strict combined image stores Motion content identity, source/map identity,
revision and logical location alongside the genuine standing CurrentAid word
and revision. Direction comes from CurrentAid. Own-DATA parsing rejects extra
fields, getters and malformed tuples; the trusted outer actor location must
match the motion image. JSON contains no owner, lease, handle or command grant.
No route, frame debt or stale client command is restored.

Load retains the same genuine Motion, Inputs and current-word owners. The
existing coordinator stages placement, Resources, Scripts and References. The
new Source generation, Inputs and Motion bindings install after References and
before derived Ground/Light; Backend/AID, Pool and empty Runs/Casting restoration
follow that prefix in the same common commit. Saved motion revision and standing
direction are restored rather than reseeded. Ordinary queries stay reserved
during preparation, installation and undo, while derived offset reads admit only
the exact genuine phase. After a late failure, outer Script/Resource/reference,
registration and placement rewind must finish before the Source completion tail
releases those reservations. A retry uses fresh prepared receipts.

Focused evidence is kept per invocation: SourceWorld passes 34 cases (including
the two separately repeated composed success and late-undo/retry cases); Inputs
passes 16 with one existing GC-dependent skip; default SourceWorld passes 17 with
one skip; Walk passes 14 with one skip; Run passes seven; and the four direct
Motion image/admission cases pass. The direct Resource case proves the selected
zero-damage Source profile's upstream rejection of invented damage and positive
prepared-candidate admission. It does not execute Motion's dead/unconscious or
zero-FT rejection branch. These are focused invocations, not a full Node or UI run.

Full TS7 production build63 passes in 64.69 seconds with peak RSS 1,724,640 KiB,
including all 2,399 retail and 12 owned scripts. The focused test typecheck passes
in 1.33 seconds with peak RSS 921,460 KiB. No new performance measurement follows
from this checkpoint change.

One actual Source7 owner/observer case passes in 131.14 seconds with peak RSS
759,900 KiB, using ordinary public commands and bounded manual host elapsed-time
pumps. It completes a real Run and Door approach/open, pauses and saves centered
at [84196,90235] with standing AID 671092736. It then closes the Door and moves one
tile before Load restores the saved pose, open Door, script clock and two private
inventory rows. The same-server Resource and Script epochs become 2. A fresh
server loads the same bytes, then completes a new Run to [84195,90236]. Moving
and unpaused Save refuse, the observer cannot Save, stale pre-Load epoch requests
refuse, saved bytes and the complete Source census stay unchanged, runtime and
transport fault lists are empty, and both hosts stop cleanly.

This proves inventory persistence, not an ownership mutation. The first Source
diagnostic created a Save before an unsupported Gold-drop step stopped that
scenario; that preserved failure supplies no Load or Gold-drop acceptance.
The native default 1280×900 pilot passes all 28 gates in 131.435 seconds, using
18 real UI inputs without resizing, camera panning or a GPU override. Its five
checkpoint gates verify paused centered Save, a bounded schema-51 file, settled
Save/Load completion, the exact new Script epoch and restored pose/Door, then a
fresh native source-Door click after Load. Save command15 and Load command22 keep
the saved timestamp; the recovered Door Use is command29. Root inspected the
original paused-Walk PNG, captured before Save; it is not a post-Load screenshot.

All 5,742 sealed runtime inputs remain unchanged, alongside the complete 27,131
Source files / 358,196,440 bytes, 4,799 script suppliers and eight protected
checkpoint/receipt files. Application errors, failed requests, server diagnostic
faults and runtime-log faults are empty; ordinary loading diagnostics remain.
The server exits 0, the owned group is gone, and no cleanup signals are needed.
Game main/renderer have an actual 562,036,736-byte V8 heap limit under the
512 MiB old-space / 8 MiB semi-space launch settings. Game main/renderer/server
have DATA 1.5 GiB and core 0; the server's explicit 512 MiB heap argument is
verified, while its actual V8/semi-space remains unmeasured. This makes no cap
claim for the outer setup helpers.

Native receipt, report, baseline and pre-Save PNG:
`local-data/test-results/2026-10-20-source-idle-checkpoint/native-attempt1/`.
Fresh-host restoration is covered by the separate headless case, not this
native pilot. No moving checkpoint, native container/Talk, full UI/Node run,
original save compatibility, travel, responsive cadence or Wine parity is added.

## Walk interaction approaches

The fingerprinted v3 policy adds `use-approach-walk`. A world-object Use keeps
one accepted command ID, target kind and final goal. Each route cursor has an
immutable path; only genuine center drift can replace it through the same
Motion commit. The actual target allocation lease, Manager/map and script/map
epochs remain unchanged. Use always
requests Walk; the client-session Run preference still applies only to plain
Move, with no new Use gait field or inferred native keyboard policy.

Every committed physical crossing retains its ordinary terrain/discovery/script
callbacks. Partial crossings and intermediate segment centers never execute the
pending action. At the final approach tile's center, the genuine motion/AID commit
finishes and releases as Stand/frame0/zero offset before a separate action transaction can
run. The retained target/context is rechecked and the existing Door, container,
ground, scripted Use or conversation service applies once. Idle ticks cannot
replay it. A stale target or action refusal reports the same Use ID interrupted;
already committed movement is not undone. Frame-commit faults retain the existing
physical/private-word rollback contract. Normal script vetoes keep their permitted
effects; a late reversible action fault rolls back its own transaction. A committed
publication failure becomes a sticky world fault, reports `USE_COMMITTED`/world
failure and stops rather than falsely acknowledging success or replaying effects.

Original Talk has two distinct distance rules. An already-valid PC at Chebyshev
distance below5 keeps its immediate unmarked path1. An initially distant Talk
captures Near range1: planning considers only its3x3 endpoint neighborhood and
never executes hypothetical portal/Unlock probes. Actual marked arrival uses
inclusive Chebyshev distance<=1 plus the native target-floor/first-typed-Wall
predicate, with current pose and target rechecked after a reached permission hook.
This is neither cardinal-only reach nor full LOS/combined occupancy. Missing or
unsupported geometry refuses explicitly. Current source admission remains Editor
occupancy without a claim of recovered native insertion history. See
[social approach detail](ORIGINAL_SOCIAL.md#original-talk-approach) for primary refs.

## Source Portal close occupancy

The completed actual Source7 diagnostic reached the near-door close and returned
`SCRIPT_FAULT`: `Script instruction budget exceeded (engine:original-portal-goal:0)`.
The close-only occupancy capture had called the draft's `objectIsOff` for every
same-map Pc/Npc/Scenery/Container/Portal before filtering by the Portal tile and
Destroyed/Inventory/NoBlock flags. A large source roster therefore exhausted the
default 1,000-instruction Script draft budget; this was a failed action, not a
permitted close or healthy gameplay acceptance. The budget remains unchanged.

The correction captures the same complete ordered registry and eligible occupancy
rows. It still guards each captured entity's registry membership, map, flags object
and values, location object and coordinates. Only a nonignored object on the actual
Portal tile incurs a draft Off read and its selected Off-state fence. An active
blocker still refuses the close; an off-tile row moving into the tile, changed flags
or a changed registry invalidates the prepared transaction. This narrows charged
reads without dropping the entrant guards. Three genuine 1,200-object regressions
pass: a successful close under the default budget, an on-tile blocker, and a late
entrant with rollback/retry. The complete Portal invocation passes all 16 cases.
Default player routes separately retain their existing 1000 ms-per-tile behavior.

## Action panels and validation cost

The right action stack now has a native keyboard-accessible Hide panels / Show
panels button. Hiding removes the stack's hit box while retaining its mounted
controls, selection, details and scroll position. It does not Close, refresh,
retry, save, pause or change movement intent. World/private updates still reach
the mounted views. The existing private conversation/trade Close guards and
unconscious/dead recovery state force panels visible, including an unconfirmed
merchant Close. Pause remains independently reachable. Creation has no disclosure,
map loading disables it, Townmap keeps its higher input layer, and a new game start
resets the preference. This changes local presentation only.

Focused UI verification passes 21 exact selected cases / 264 assertions in 5.727
seconds across three fresh processes (4 new HUD cases, then 8 and 9 existing
regressions). Runtime/request lists are empty, sessions stop and sealed inputs
remain unchanged. The normal 154-test discovery guard is unchanged: each official
subset report stays false solely for its 4/8/9 count, while the focused observer
checks actual selected IDs and assertions. The source inventory has 166 cases;
this is no full 166 execution claim. Earlier UI9's 162-case result remains
historical. Receipt: `local-data/test-results/2026-10-20-hud-collapse/ui-focused-attempt1/receipt.json`.

The preceding `assertCurrentPopulation()` change retains the same fresh complete
ordered membership/lineage and current-cache review as `snapshot()`, while Light
avoids allocating the detached rows it immediately discards. Ordinary snapshot
callers still receive their complete immutable DTO. All source-frame receipt
phases keep their existing fresh roster, revision, allocation, pose and render
guards; there is no cached approval or reduced roster coverage. That earlier
reference, source-frame and Light-population invocation reported 77 cases:
76 pass and one existing explicit-GC-dependent case skips because GC exposure is
absent. It takes 11.29 seconds with peak RSS 349,224 KiB. The new void-review case
also passed alone; that repeated case is not added to the 77. No isolated speedup
was established for that output-elision change. Expensive validation remains a major gap.

The earlier full production build55 passed in 63.78 seconds with peak RSS 2,284,564 KiB,
checking 1,360 authored source/declaration files and compiling 2,399 retail / 12
owned scripts. It includes the functional HUD and void-review changes. The later
native Hide/Show diagnostic CTS is loaded directly by main, rather than emitted
by that build; its separate focused TS7 check passes in 0.12 seconds with peak
RSS 87,064 KiB. The desktop compiler excludes that smoke CTS, so the full build is
not presented as its type proof.

The completed v3 default-size native-attempt5 result below is separate from the
earlier resized native-attempt3 baseline. Neither establishes v5 native acceptance;
no native container/Talk or Wine acceptance is added by the focused UI tests.

## Fresh phase validation and measured responsiveness

### Earlier v6 allocation structure and complete Light reviews

The selected Source host explicitly protects the admitted initial Entity and
canonical Prototype identity slots, component links, token lists and naming
inputs. Known entity/component proxies retain genuine private acquisition and
terminal lifetime checks. Retirement revokes those identities before observers,
finishes cleanup after observer faults, and never returns protected objects to
the mutable pool. Removing and reinserting the same canonical Prototype cannot
revive its retired private allocation.

Gameplay fields remain writable: positions, offsets, inventory, flags, vitals and
script state are not frozen. The map field remains writable own data with a fixed
descriptor. Inventory and party transactions preserve writable descriptor flags
during apply and rollback. Recipe/container prototypes installed by the separate
birth Manager are explicitly excluded from protection and retain the full mutable
validation path. Door receipts are recaptured after protection; initial door/spawn
behavior keeps its existing initialization order.

Ordinary Source Light reads now share the complete population-review path with
frame transactions. Every reached read freshly validates current world, owners,
Universe/cache membership, Reference bindings, dynamic lineage and private
lifetime/revision fences. The weak recipe contains expected identities, never a
successful approval. Partial population installation refuses; complete installation
and rollback recover their exact prior population. Generic and owned-empty worlds
retain their existing validation path. No general atomicity guarantee against
arbitrary callbacks, protocol change or Source checkpoint support was added by
that allocation-structure increment.

Focused checks cover protected structure, resolver/registry drift, expired
allocations, pooling, writable descriptor rollback, complete Light reads and
partial population recovery. The final Light-population invocation passes 22/22;
the guard/context invocation passes 73 cases with one existing explicit-GC skip.
Other lifecycle/ownership invocations overlap these scopes and are not summed.
The checkpoint-party fixture now supplies the required phased Resource and combat
rollback participants; its four placement/late-fault cases and focused TS7 check
pass. The original stale-fixture failure is preserved. This fixture repair
did not enable Source-motion checkpoints at that revision.
Full production build62 passes in 65.17 seconds, peak RSS 1,703,428 KiB, with
TypeScript 7.0.2 checking 1,362 authored source/declaration files and compiling
2,399 retail / 12 owned scripts.

The closed profile7 comparison preserves profile4's accepted poses, command,
route and two-frame observations, with empty runtime/transport fault lists and
unchanged Source, script and protected checkpoint inputs.

| Observed phase                             | Earlier v5 (ms) | Measured v6 (ms) | Reduction |
| ------------------------------------------ | --------------: | ---------------: | --------: |
| Public Use planning and first publications |       1,159.076 |        1,060.698 |     8.49% |
| First frame advance and publications       |         925.602 |          860.523 |     7.03% |
| Second frame advance and publications      |         912.117 |          831.292 |     8.86% |
| Trusted route interruption commit          |         618.655 |          560.889 |     9.34% |

These single-run diagnostics do not establish a statistical benchmark or realtime
cadence: roughly 0.85 seconds remains far above the selected 58 ms ART interval.
The first protected-structure trial regressed to 1,551 / 1,571 ms and was rejected;
the accepted implementation removes repeated full naming/structure work from
identity-only readers and batches complete ordinary Light population reviews.
Its original failure evidence remains separate from the accepted final profile.

Native-attempt7 passes all 23 Door/Hide/Show gates in 115.618 seconds,
using eight actual inputs and the unchanged default 1280×900 window. Pause holds
the genuine Walk pose; Resume completes the same Door Use once at centered Stand.
Idle checks show no action replay; Show restores the retained controls and two near
Use commands close/reopen the Door. The original paused PNG was inspected.
All 5,837 sealed runtime inputs, 27,131 Source files, 4,799 script suppliers and
eight protected checkpoint/receipt files remain unchanged during the run.
Application/request/server fault lists are empty and the owned application/server
shut down cleanly without cleanup signals. Game main/renderer retain measured
512 MiB old-space / 8 MiB semi-space settings and a 562,036,736-byte V8 limit;
main/renderer/server have DATA 1.5 GiB and core 0. The server's explicit 512 MiB
heap argument is verified; its actual V8/semi-space remains unmeasured.

Receipt, report, baseline and original PNG:
`local-data/test-results/2026-10-20-pc-approaches/native-attempt7/`.
This bounded check adds no full UI, native container/Talk, Save/Load, travel,
combat, general navigation or Wine parity acceptance. Earlier native6 and the
broader v3 routes below remain evidence for their recorded revisions.

### Earlier v5 phase reviews

The fingerprinted v5 Source profile keeps an opaque, weak recipe of the complete
active executable roster. It stores expected allocation identities, not a successful
validation result. Each reached phase checks the current Light owner guards,
freshly reviews the complete Universe and current-ID cache, then checks the
Reference bindings' captured component property names,
identities and aliases. Dynamic allocations retain both original selected lineage
reads; a bounded immediate readback checks the captured actor, Base and component
invariants. The final lifetime, ordered-registry, private state and numeric epoch
fences remain. Generic snapshot, handle and mixed-world paths are unchanged.

Light preparation performs one final complete review after canonical-render
preparation and pose/offset callbacks, before installing its candidate token.
Earlier preparation work is detached metadata or a discardable render reservation;
a failed final review releases that reservation. Overlay preflight/application and
common preflight/application/publication still review independently. This changes
the phase's callback and earliest-refusal order. It does not promise an atomic
whole-world snapshot against arbitrary getters, Proxy traps or cross-actor mutation,
and it adds no approval cache, protocol field or checkpoint support.

The final nine-file invocation reports 142 cases: 141 pass and one existing
explicit-GC-dependent case skips, in 32.23 seconds with peak RSS 503,084 KiB.
The new cases cover real inherited map ownership, forged/partial/stale recipes,
late component and ordered-registry drift, dynamic-host disposal, own-method
shadows, fresh transaction phases and failed preparation cleanup/retry.
Repeated named runs are not added to that count. Full production build58 passes
in 63.90 seconds with peak RSS 1,975,480 KiB, checking 1,360 authored
source/declaration files and compiling 2,399 retail / 12 owned scripts. Build56's
sandbox compiler-spawn EPERM remains preserved separately from successful build57
and the current build58.

One equivalent Source7 Door diagnostic uses the same real owner/observer Use,
first two ART frames and trusted retained-offset interruption as profile2.
Its accepted pose, word, clock and command observations are identical. The closed
profile4 run has empty runtime/transport lists, clean teardown and unchanged
27,131 source files, 4,799 declared script suppliers and eight protected
checkpoint/receipt files. Actual game collection retains old-space 512 MiB,
semi-space 8 MiB, DATA 1.5 GiB and core 0.

| Observed phase                             | Before (ms) |   v5 (ms) | Reduction |
| ------------------------------------------ | ----------: | --------: | --------: |
| Public Use planning and first publications |   1,360.333 | 1,159.076 |    14.79% |
| First frame advance and publications       |   1,200.087 |   925.602 |    22.87% |
| Second frame advance and publications      |   1,177.655 |   912.117 |    22.55% |
| Trusted route interruption commit          |     904.522 |   618.655 |    31.60% |

These are two single-run diagnostics, not a statistical benchmark, full-route
rerun or realtime performance acceptance. Roughly 0.9 seconds per frame remains
far above the selected 58 ms ART cadence. The earlier v4 descriptor-graph trial
was healthy but slower and was rejected; its [record](../local-data/test-results/2026-10-20-source-frame-phase-batch/trial1-rejected.json)
remains separate. The closed [v5 diagnostic](../local-tmp/profiles/source-pc-door-approach-attempt4/profile-run.json)
contains the measured phases. The completed v3 native5 check below remains
historical evidence; the following native6 result verifies this revision.

### Earlier v5 native Door check

Native-attempt6 passes all 23 gates with exit 0 in 119.051 seconds including the
supervisor. It uses the unchanged default 1280×900 content area inside the actual
2048×1152 work area at scale 1, without resize, camera pan or a GPU override.
Eight real native inputs include Hide panels, the actual source Door sprite,
Pause, Resume, Show panels and two near Use toggles. Pause holds Walk frame 9
at [84191,90236], offset [-1,0] and the selected 58 ms cadence. Resume naturally
finishes the same Use command 6 at [84196,90235], centered Stand and zero offset,
then opens the Door once. Idle checks show no replay; Show restores the retained
Door controls, and near commands 11 and 12 close and reopen it. Root viewed the
original 1280×900 paused PNG.

The exact profiled build58 and then-reviewed sources join that native baseline.
All 5,822 sealed inputs, 27,131 staged source files, 4,799 script suppliers and eight
protected checkpoint/receipt files remain unchanged. Application, failed-request,
runtime-log and server-diagnostic fault lists are empty. The authority exits and
closes with code 0; the owned process group is gone without cleanup signals.

Actual game main and renderer PIDs retain their measured 562,036,736-byte V8 heap
limit and selected old-space 512 MiB / semi-space 8 MiB settings. Game main,
renderer and server retain DATA 1.5 GiB and core 0. The server's explicit old-space
512 MiB argument is proved; its actual V8 heap and semi-space remain unmeasured.
This is the bounded native Door/Hide/Show check, not a new full UI run, native
container/Talk, general navigation, realtime cadence or Wine parity result.
Receipt, report, baseline and original paused PNG remain under
`local-data/test-results/2026-10-20-pc-approaches/native-attempt6/`.

## Verification boundary

Completed v3 invocations report 124 cases across eight files: composed 30, pure
Talk-approach 5, conversation service 27, publication boundary 8, original Portal 16,
follower Near 15, immediate Talk range 5 and selected default-network 18. The network
invocation selects eight top-level cases and includes ten nested cases in its
18-case summary. These suites include older cases and overlap the preceding Run
scope; 124 is an invocation total, not a count of new or distinct coverage.

The actual Source7 owner/observer case passes from the unchanged spawn: a seven-point
Door Use path, Pause/Resume, centered action once and two immediate close/open
toggles; a nine-point container approach followed by private Inspect of two items
and observer `FORBIDDEN`; and a 15-point Sogg approach ending at Chebyshev distance 1
followed by a separate private Talk ACK with two choices. It performs 75 simulation
advances over 31 planned points / 28 segments to 146,000 game milliseconds, retains
the source/script/protected-Save inputs, and ends with clean runtime/transport lists
and teardown. This single case takes 436.47 seconds with peak RSS 695,756 KiB.
Expensive current validation remains a major responsiveness gap; these results do
not establish playable wall-time cadence or original performance parity.

Earlier attempts remain preserved: the sandbox loopback-listen refusal, the
close-budget fault above, and healthy-progress timeouts at the former 420-second
case limit. Attempt5 reached Sogg index 12 of 14 at about 419.77 seconds. Accepted
attempt6 changes only that case timeout to 600 seconds and the outer limit to
630 seconds; route, instruction, memory and action gates remain unchanged.

TS7 production build54 passes in 63.85 seconds with 1,360 authored source/declaration
files and 2,399 retail / 12 owned scripts; peak build RSS is 1,973,576 KiB. Current
source/test typechecks also pass. Build51's `spawnSync node_modules/.bin/tsc EPERM`
failure remains a separate sandbox diagnostic: build52 allowed the required compiler
execution without a product-code correction and passed in 63.77 seconds with peak
RSS 2,224,984 KiB. Build53 added only smoke diagnostics and passed in 63.83 seconds
with peak RSS 1,943,500 KiB. Build54 adds the bounded ordinary-window resize to the
smoke; gameplay sources remain unchanged after the accepted actual case. A complete
build alone is not evidence of native Door acceptance.

### Earlier resized native Door pilot

Native-attempt3 passes all 23 gates with exit 0 in 132.435 seconds including the
supervisor; the native child takes 125.78 seconds with peak RSS 639,620 KiB. The
smoke uses the ordinary BrowserWindow API before Start, requesting at most 1600×900
content pixels and clamping to the actual matching display's work area. Actual
outer/content/renderer and PNG geometry all join at 1600×900 inside the 2048×1152
work area, scale factor 1. The existing 25-point Pixi Sprite plus DOM-canvas hit
gate remains unchanged; there is no actor/camera/clock or DOM-value injection.

Real mouse input hits the source Door at [1141,441] and accepts the same seven-point
route as the headless case. Use command 5 remains accepted while Pause freezes
[84191,90236], offset [-1,0], direction 1 and Walk frame 9 (58 ms per frame,
36 ms elapsed). The loaded atlas/texture/frame and native screen offset stay
coherent while the Door remains closed. Resume naturally finishes that same
command at the final approach tile [84196,90235], zero offset and Stand, then opens
the Door. Idle ticks do not replay it. Two genuine near Use-button clicks close
and reopen it with new command IDs. Root viewed the original 1600×900 paused PNG
and confirmed the Walk player, closed Door and Resume/using-door UI. This is a
bounded native Door witness, not native container Inspect or Sogg/Talk acceptance.

Main and renderer measurements join their actual PIDs to a 562,036,736-byte V8 heap
limit with selected 512 MiB old space / 8 MiB semi-space. The game main, renderer and server retain
1.5 GiB DATA and core 0. The server has its explicit 512 MiB old-space argument
and observed OS limits; its actual V8 limit and semi-space remain unmeasured.
The full 27,131-file source census, 4,799 script suppliers and eight protected
public Save/receipt files remain unchanged. Renderer errors, failed requests,
server/publication and runtime fault lists are empty, with clean authority
exit/close and the owned process group gone without cleanup signals.

Both earlier native attempts remain failed: visible UI, Stand, caps, source
integrity and shutdown pass, but only Start is sent because the 1280×900 right HUD
blocks every sampled Door point. The second diagnostic confirms all 25 points
are in screen, opaque and select the actual Pixi Door. Its [x,y,width,height]
bounds [963,394,35,94] lie inside the HUD's [944,64,320,612] rectangle. The accepted
pilot's ordinary resize resolves that historical witness's input; it did not
repair the default 1280×900 layout. The new disclosure above now has its own
successful default-size native result below. No full 166 UI run, original
raster/timing parity, Wine result or native container/Talk claim follows.

The native receipt, report, baseline and paused PNG are retained under
`local-data/test-results/2026-10-20-pc-approaches/native-attempt3/`; both failed
native input attempts and earlier actual/build diagnostics remain separate.

### Earlier default-size Hide/Show Door pilot

Native-attempt5 passes all 23 gates with exit 0 in 132.835 seconds including the
supervisor; the native child takes 126.08 seconds with peak RSS 543,220 KiB.
Actual outer/content/renderer and PNG dimensions stay at the ordinary default
1280×900, within the matching 2048×1152 work area at scale 1. There is no resize,
camera pan or actor/clock/DOM-value injection. Real native Hide panels removes
the right stack's hit box before the unchanged 25-point Pixi Door plus DOM-canvas
hit gate. The paused screenshot shows the original loaded Walk frame 9 and
offset [-1,0]. The same Use command 6 naturally finishes at [84196,90235], zero
offset and Stand, then opens the Door. Idle ticks do not replay it. Real Show
panels restores the retained selected-Door controls without changing physical,
pose or accepted-command state. Near Use commands 11 and 12 close and reopen it.
Eight actual native inputs include Hide and Show. Root viewed the original
1280×900 paused PNG.

All 5,753 pinned current inputs, the complete 27,131-file source census, 4,799
script suppliers and eight protected public Save/receipt files remain unchanged.
The actual main/renderer V8 and named game-role OS-limit proofs retain the scope
above; server V8/semi-space remains unmeasured. Application errors, failed
requests, runtime-log and server-diagnostic fault lists are empty. The authority
exits/closes cleanly and the owned process group is gone without cleanup signals.
This establishes the default-size Door/Hide/Show witness, not native container
Inspect, Sogg/Talk, general navigation or performance parity.

The intervening native-attempt4 is a preserved verifier-only prelaunch failure:
its inherited parser expected `max_rss_kib` without an exit field, while the real
complete build55 log ends `maxrss_kib=2284564 exit=0`. It started no Electron/game
process and produced no native log. Successor7 accepts the exact observed terminal
format and still rejects exit 1; this requires no product fix or repeated full
build. The failed receipt remains separate from the two real HUD-occlusion
failures and accepted resized native-attempt3.

Historical v3 receipt/report/baseline and original paused PNG:
`local-data/test-results/2026-10-20-pc-approaches/native-attempt5/`.

### Completed Run baseline

The completed v2 focused verification passed 183 Node cases across twelve files: five
encumbrance arithmetic, five genuine input/ownership, seven Run motion,
24 composed-world, eight client-intent, 13 existing Walk Inputs, 15 existing
Walk Motion, 18 default SourceWorld, 21 local-server, eleven source-pose,
52 AuthorityClient and four default-network cases. The two actual Source7
route scenarios below are separate from that total.

The 162 registered UI cases pass exactly once in UI9 across four fresh processes
(41/41/40/40) in 14.936 seconds. This is aggregate coverage, not a full
single-process pass. The existing 154-case discovery floor stays unchanged;
the receipt retains each subset's official floor rejection and independently
checks exact subset pass/zero runtime faults. The earlier UI failure and its
test-only DOM cleanup correction remain preserved.

The new protocol 17 transport rejects protocol 16 and malformed nonboolean Run
requests without consuming the actual route command ID.

Actual Source7 Walk7 passes one owner/observer scenario in 95.47 seconds, with
one genuine idle NPC birth (`activeRoute:false`) taking the registry from 3,420
to 3,428. Actual Run1 passes its separate one-case scenario in 63.41 seconds at
711,044 KiB peak RSS. From the unchanged spawn, command1 follows seven real
route points, selects genuine Run selector 6 and 50 ms cadence, and checks frame 1
against
the independent raw ART delta including any logical crossing. Pause accepts
frame 6 / offset [-2,-1]; paused pumps freeze the accepted clock and private
deadline.
Resume naturally completes that same command at [84196,90237] with centered
Stand/frame 0, zero offset and accepted request false on both sockets. Current
Spell/Critter flags remain empty and source FT 30 and its sequence remain unchanged.
All 27,131 staged files remain byte-identical with clean runtime/transport lists
and teardown. These are the normal host's manually driven elapsed pumps, not
realtime speed or native raster acceptance. The actual-world birth witness is
idle Walk; focused genuine fixtures separately cover active-motion registration.

Current production build50 passes TS7 7.0.2 for 1,356 authored source/declaration
files and compiles all 2,411 scripts (2,399 retail and twelve owned) in
63.77 seconds at 1,972,888 KiB peak RSS. Build49 also passed before the layout
correction and remains preserved as an earlier build, not the final native input.

The first native Run attempt failed in 58.117 seconds at the real Movement
select hit test, before any Run command. Its initial completed game UI had the
correct enabled DOM options, Stand atlas and source pose, but the new sibling
section followed the full-height canvas without interactive positioning and
inherited `pointer-events:none`. The preserved failure PNG shows no Movement
control. Application/request/server-fault lists, actual process caps, source
and protected-file hashes, and shutdown checks were clean; those checks do not
turn this failure into gameplay acceptance.

The control now shares the positioned, interactive Local game panel as a compact
Next move row. Its height is bounded before Inventory, with scrolling for
expanded text/errors. Movement capability can remain visible when a host
forbids Pause, without creating a Pause control. The existing selector case now
passes 18 assertions, including container/computed-pointer and capability checks,
without changing its test ID or the 162-case inventory. UI8 is retained as the
pre-correction aggregate; UI9 is the current one. The native helper keeps its
strict real-display hit test and genuine native select input.

Native Run attempt2 passes all 21 gates in 90.38 seconds with terminal exit 0.
The five native inputs are Start, select Run, click the real floor, Pause and
Resume. The selector records both the DOM value and client preference changing
from Walk to Run. Command 5 targets [84196,90235]. Pause holds the actual Run
atlas at [84193,90236], SouthEast frame 1, screen offset [17,9] and 50 ms frame
duration; repeated samples retain that exact pose, artwork and clock. Resume
naturally completes the same command 5 at centered Stand/frame 0 with zero offset,
while the subsequent-Move preference stays Run. The loaded frame/texture and
native offset projection match, and Root visually reviewed the 1280×900 PNG.
This selected desktop witness establishes neither original raster fidelity nor
realtime/Wine performance.

Application errors, failed requests, server faults and raw-log fault lists are
empty. The complete 27,131-file Source7 census, 4,799 declared script suppliers
and eight protected checkpoint/receipt files are unchanged. The application
and server exit normally, the process group is gone and no cleanup signal is
needed. Actual main/renderer V8 limits are each 562,036,736 bytes under the
requested 512 MiB old-space/8 MiB semi-space flags, joined to actual PIDs and
1.5 GiB DATA/core0 observations. The server retains its explicit heap512 fork
contract; server V8 total/semi-space remain unmeasured. Raw graphics/host log
output is retained separately from the empty application/server fault lists.

Current native evidence is under
`local-data/test-results/2026-10-20-pc-run/native-attempt2/`. The failed native1
report, receipt, raw log and screenshot remain under the preceding attempt1.
No backend fixture, manually pumped route or DOM-only test is substituted for
this actual native Run result.

### Earlier Walk verification

The preceding five focused suites pass 95 distinct cases: 23 composed content/world,
13 Inputs, 15 Motion, 18 default source-world and 26 NPC birth/AI cases. Genuine
active-Walk fixtures preserve the accepted state through registry publication,
reject mixed pending work and wrong ordering, and retain rollback quarantine
until the outer rewind. These fixtures use their stated owned/native-byte
suppliers; actual Source7 route and desktop evidence have separate scopes.
The earlier Source7 startup/build43 results established immutable content intake
with the writer disabled, as recorded in
[follower motion](ORIGINAL_FOLLOWERS.md#controlled-player-movement-boundary).

The actual Source7 owner/observer socket scenario now passes one case with no
skips. It starts from the unchanged source spawn, walks the real approach and
checks the first frame against the parsed original ART delta. It witnesses both
East-direction partial logical crossings before target-center completion,
Pause/Resume at frame5/offset[32,0], and a separate multi-segment public Move
that completes the same command on both sockets. It also checks a real blocked
destination and an explicitly trusted host interruption retaining the accepted
offset. The latter is a cancellation witness, not a fabricated dynamic obstacle.
Runtime error and transport-fault lists stay empty, with clean teardown.
The earlier route6 run passes in 85.28 seconds at 600,052 KiB peak RSS. It observes
one genuine NPC birth at game clock6000 while the PC is idle (`activeRoute:false`),
changing the registry from 3,420 to 3,428 entries while retaining motion state and
the live word. The subsequent public routes complete. This actual-world run does
not establish a birth during active Walk; the focused genuine fixtures cover
that phase independently.

The earlier fixed-roster route5 took 72.44 seconds at 674,020 KiB peak RSS. Under
that historical policy, a separate two-frame diagnostic measured 1,049 / 1,028 ms
after the session-loader change versus 1,195 / 1,214 ms before it, a mean reduction
of about 14%. The older retained-reference frame baseline was 1,695 / 1,679 ms.
These are historical single-run diagnostics, not current generator-enabled
performance measurements or a performance guarantee. Responsiveness remains
unfinished; snapshot reads are timed separately.

The [script loader](../SCRIPTING.md#loading-and-authority) now retains verified
modules for each session instead of rehashing loaded code on every resolution.
It compiles the exact verified bytes and refuses resumed execution after
teardown. Earlier verification passed all 20 loader, eight provenance and 31 unchanged
script-runtime cases. An allocation-reader experiment passed its correctness tests but made
these frame measurements slower, so its six source/test edits were restored to
the preceding accepted versions. Neither change weakens the fresh world guards.
The source geometry and modern occupancy policy do not establish full original
navigation or Wine timing parity.

The earlier native-attempt5 desktop check uses the generator-enabled Source7 game,
current display and
default GPU path. A real floor click accepts command5 through
[84191,90237] → [84191,90236] → [84191,90235]. Visible Pause holds original Walk
frame9/offset[-1,0] unchanged; Resume advances the same command to centered
Stand at its destination. The captured 1280×900 PNG was visually reviewed, and
the actual sprite/atlas frame, texture bounds and native offset projection were
checked against source metadata. The 84.715-second run passes all 20 checks, exits normally, leaves
application errors/failed requests/server fault lists empty and preserves all
27,131 staged files, 4,799 script suppliers and eight protected checkpoint/receipt files. Existing
graphics/CSP warnings and a host MIME-cache diagnostic remain in the raw log;
these are separate from the empty application/server fault lists.

The actual game main and renderer each report a 562,036,736-byte V8 limit under
the requested 512 MiB old-space/8 MiB semi-space flags, joined to their observed
PIDs and 1.5 GiB DATA/core0 OS limits. The server independently retains explicit
heap512 fork flags and numeric OS limits; its V8 total and semi-space were not
measured. Kernel environment text alone is not used to infer a V8 limit.
Its production build48 passes TS7 7.0.2 for 1,349 authored source/declaration
files and compiles 2,411 scripts, including all 2,399 retail modules; it completes
in 64.17 seconds. The prior native-attempt4/build47 result remains a historical
fixed-roster desktop baseline.

Those private Walk verification artifacts are under
`local-data/test-results/2026-10-20-pc-walk/native-attempt5/`; the earlier
fixed-roster native-attempt4 artifacts remain preserved. The prior two
failed desktop diagnostics are preserved: premature UI use caused the first
harness to cancel startup; the second incorrectly required kernel-visible
Electron NODE_OPTIONS. Neither is counted as native gameplay acceptance.

The preceding generator-registry failure and fixed-roster workaround remain
preserved historical diagnostics. That 26-case NPC birth/AI suite checks
ordinary generator tick/prepare in both profiles with independent fixtures,
including an eight-object copied graph and eight creation notifications. The
retained-only API remains separately tested for heartbeat, RNG, deadlines and
current-flag refusal; it is no longer the experimental Server policy.
Publication failures still stop the experimental world; general recovery of an
abandoned applied motion receipt is a separate unresolved teardown case.

Run policy uses four exact primary roots and 1,008 PE-matched bytes, supplemented
by the effective-encumbrance query/table and genuine carrying binding. The
per-route request replaces no host-global keyboard/configuration owner. Wider
fatigue-counter lifecycle/cadence and flagged branches remain unverified.

## Remaining work

- Broaden genuine registration composition beyond the reviewed same-allocation
  path, including mixed pending work and complete Resource-generation restore.
- Reduce remaining allocation/reference validation cost and broaden
  route/collision coverage beyond the selected headless and desktop witnesses.
- Broaden Run fatigue/exhaustion, concealment and speed/status/body cases,
  retaining genuine resource/scheduler ownership and native counter semantics.
- Broaden actual Source7 approached-object coverage and native acceptance beyond
  the Door witness; join held-item casting, original jump/teleport travel and incapacitation to prepared
  motion cancellation.
- Save and restore the complete route, frame phase, offset and input generation
  through the coordinated source-world restore transaction.
- Compare witnessed movement and timing with the Wine reference game.

The experimental profile keeps checkpoint and Resource-generation restore
unavailable until complete motion images and genuine restored bindings exist. A moving
image must retain the accepted route and command, logical tile, offset, gait,
frame, absolute deadline, center phase and input/content generation; it must
restore them through the common source transaction without restarting motion.
Neither owned clip tests nor successful source startup establish full original
navigation, campaign coverage or reference-game parity.

See [follower motion](ORIGINAL_FOLLOWERS.md) for the earlier independently
verified NPC implementation and the controlled-player speed research.
