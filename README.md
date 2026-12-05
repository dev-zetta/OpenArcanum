# OpenArcanum

An independent engine reimplementation of **Arcanum: Of Steamworks and Magick Obscura**, built with Electron, the AGate engine, Ember and PixiJS. Project-owned JavaScript has been migrated to **TypeScript 7** across the application, engine, converter, authored GUI, tooling and tests. Upstream libraries and generated compatibility files retain their JavaScript formats. Flow is no longer required.

**Work in progress. Active development resumed on October 11, 2026.** This repository continues the 2018 JavaScript rewrite of the original OpenArcanum / ArcanumAlive project, now migrated to TypeScript 7. It is a source-only publication; no complete playable release or end-to-end campaign compatibility is claimed.

The Shrouded Hills development route can be built from the supported original installation and run from the Linux x86_64 alpha AppImage. [First alpha setup](docs/ALPHA_SOURCE_IMPORT.md#clean-import-for-the-alpha-route) · [AppImage build and setup](docs/LINUX_ALPHA_PACKAGE.md)

## Current state

[Native player movement](docs/ORIGINAL_PC_NATIVE_MOVEMENT.md) now routes public
Walk/Run commands through the original shared animation goals in the declared
Source Native profile. Original-data checks cover real tile crossings,
retargeting, inventory-speed notifications, pause, moving checkpoints and
fresh-server walking continuation. Retail NPC dialogue can interrupt movement;
committed undo and a fault after physical cleanup restore the observed owners.
The full Invigorator lifetime now has a checkpoint-linked moving replay;
its natural expiry and reverse effects preserve the active running allocation.
[Combat running](docs/ORIGINAL_PC_RUNNING_FATIGUE.md) now uses the player's
original fatigue counter, resource setter and recovery timer. Original-data
checks cover rollback, moving recovery, completion and combat exit. Exhaustion,
movement lifecycle transitions and rendered visual qualification remain open.

[Original consumable spells](docs/ORIGINAL_INVIGORATOR_USE.md) now support
public Salve and Invigorator Use on the selected Source player as well as
William. Self use follows the original casting goals and authoritative PC
healing/effect services. Checkpoint tests cover consumption, rollback, pause,
NoStack, the full timed buff and reverse visual cleanup. Broader targeting,
combat cancellation and effect cleanup on death remain in development.
The [native item-spell batch path](docs/ORIGINAL_SPELL_BATCHES.md) also retains
multiple goals, joins executing and committed frames, and preserves the
original NoStack behavior for pending runs.

[Original player combat commands](docs/ORIGINAL_PLAYER_COMBAT.md) now connect
unarmed Attack/Cancel to the original scheduler in the declared Source Native
profile. Real-data socket checks cover damage, XP, cancellation and Save/Load;
rendered controls use authoritative vitals and action phases. Broader actors,
equipment, critical effects and campaign coverage remain in development.

[Ammunition foundations](docs/AMMUNITION.md) add original quantity/cache and
consumption semantics, a server script API, four byte-backed creation templates
and public artwork replicas. A real original-data scene now passes owner-private
inventory and public Save/Load for a held stack in the same server and a fresh
process, preserving its saved quantity and immutable creation history. Observer
checks confirm that held identities and private inventory updates stay private.
Copied NPC inventories also pass retirement, reactivation and fresh-server
restoration, including saved ammunition quantities and positions across sector
boundaries. The supported original-data server also passes real bow ammunition
consumption, transfers between existing PC/NPC piles, private notification order
and rollback on native faults or shutdown. Native-debited stacks also pass
public Save/Load and continued native execution after a fresh-server load.
Inventory changes now mark a supported generic NPC Run for a speed refresh
without moving its current deadline. Prepared but unused native actions are
discarded before shutdown releases their world resources. Separate native PC/NPC
motion profiles, broader speed modifiers, new-stack insertion and ranged attacks
remain in development; playable ranged combat is not enabled yet.

The [original ranged combat core](docs/ORIGINAL_RANGED_COMBAT.md) now includes
the original attack request and state tables, animation selection, release,
projectile collision and impact ordering. One real Source archer now requests
Attack18 through the authoritative shared scheduler, using his existing bow,
native speed/training and carrying weight. Its scheduled target, continuation,
posture and range checks now run against the actual player and ordered world
geometry. At 60 tiles the real bow range of 10 correctly selects the approach
branch and enters original Goal79 through the same attack slot and event.
Twenty-two scheduler primitives now commit individually; path planning is the
next unbound operation. The full original-data server passes discard, committed
undo, unsupported-path rollback, active-save refusal and teardown checks.
A separate read-only scene verifies this archer's effective Dexterity and
initial Speed as 11. Original approach/path and movement-timing kernels are
implemented, with Source movement integration still in progress. Original bow
clips, arrow flight and the projectile prototype are converted in a separate
private dataset. Combat activation, animation playback, release, projectiles,
damage and saved attacks remain unfinished; playable original ranged combat is
not enabled yet.

[Campaign scripting foundations](docs/ORIGINAL_CAMPAIGN_SCRIPTING.md) now add
source-bound skill advancement, Lukan's reviewed social profile, native dialogue
money and item gifts, source-ID XP, a saved Fate bank and editable script loops.
These share authoritative transactions and preserve edited TS during reimport.
Lukan's reviewed departure path now passes the original-world checks below;
broader encounter branches remain unfinished.

[NPC equipment maintenance](docs/ORIGINAL_NPC_EQUIPMENT.md) now connects a
genuine Source equipment owner to the native selector, chronological NPC flags,
transactional inventory and same/fresh-world restore bindings. Equipment
maintenance for Lukan's item 8152 preserves native hook order and rolls back faults; separately
admitted Keys keep their existing permissions. A modern dirty-equipment tick
is wired, with explicit refusals for unsupported effects, ART changes and
weapon paths. The actor eligibility gate uses native `SPELL_FLAGS`, preserving
Base flags. The bounded actual Source scenario passes wear, rollback,
same/fresh restore, Heartbeat permission, real native Key transfer and final
fresh post-Key Load, with its original census and protected saves unchanged.
The earlier interpreter delivery recorded 36 incremental focused cases plus
one final Source case; all 37 were not rerun on one final snapshot. That delivery's
build and type-check evidence remains historical. After the current local cuts,
the equipment-only SDK case passes in 169.667 seconds on normal JIT with
production heartbeat and 20-second command deadlines. This scoped result does
not accept recurring agendas, general performance, rendering or Wine parity.
The preceding owned/numeric baseline passed 239 focused tests, the TS7 build and
type-check; complete ordinary-NPC agendas remain unfinished.

[Ordinary NPC recurring agendas](docs/ORIGINAL_NPC_AGENDAS.md) now have an
opt-in Source roster composition for real Heartbeat 19, native equipment,
standpoints and retained Queue/Route/Motion owners. Schema 61 / rules v83 stores
its deadlines, permissions and physical map cache; protocol 19 is unchanged.
Native callbacks retain their private identity checks and all semantic/provider
reviews. Check-only Input reviews avoid unused witness allocations, while Raw
and Lookup avoid reclassifying captured immutable non-Proxy identities. A narrow
callback-free Ground pairing path retains the actual metadata call, independent
error/fallback closes and the final provider plus fresh physical close. Frozen
per-guard counters expose its use; opt-in Host timing reports exclusive
preparation cost. Neither diagnostic grants authority or establishes a speedup.

[Native NPC pickup](docs/ORIGINAL_NPC_PICKUP.md) now passes a complete bounded
goal15→8→61→16 path for the original Food10083 item. Source174 uses real stock-to-PC
transfer, Drop and public player movement to leave a reachable adjacent item.
The NPC follows its real native path, crosses the tile, transfers the item through
the existing inventory owner, finishes Standing and releases the whole goal stack.
The following equipment sweep accepts the held item. Actual effect and final-ART
late faults both roll back before an honest retry; an unrelated zero-allocation
item contributor is refused. That historical case uses a triggered constructor.
For the opt-in declared Source Agenda profile, the bounded loose-item Host path
uses native A8F90 selection, the read-only NULL-output66510 eligibility probe and
one same-draft4356C0 request. Actual inventory/effect owners still admit only the
supported ordinary, unchanged-tier path; container and combat pickup remain
unsupported. [Current qualification and checkpoint compatibility](docs/ORIGINAL_NPC_PICKUP_INSERTION.md#latest-bounded-loose-item-host-activation)
separate Source267's direct constructor, Source270's seeded producer and installed-loader
parity, and Source271's later full pickup continuation through normal Server frames
without an overlay. That selected scenario completes movement, transfer, Standing,
cleanup and the actual recurring equipment sweep in12 frames/600 accepted real-ms.
Explicit component PC/drop setup and one original seed remain preconditions;
normal-from-boot behavior, unseeded coverage and responsive gameplay remain unproven.

Source174 passes in **155.954 seconds**, with 141 successful boundaries
(128 approach, 13 effect/finish/cleanup), all 1,264 monitored inputs unchanged,
peak aggregate RSS 1,040,846,848 bytes and no watchdog stop. Final Standing uses
the real ART rate of 6 FPS, giving a native interval of 166 ms, and clears render
flag147 bit27. Its private copy changes only the modern player spawn; original
NPC/PRO/MOB/SEC/script bytes and protected saves stay exact. It accepts no broader
campaign, UI, renderer, Wine or performance parity.

Source178 also passes direct same-location goal15→16. A genuine goal7/5 movement
prelude first centers the NPC on the real dropped item and drains Core after
slot/event release; it never permits an occupied player spawn or edits an NPC
pose. The prelude takes 140 boundaries, then pickup takes 19 (6 approach, 13 tail),
with no goal8/61 during that pickup. The same effect/final-ART rollback, contributor
refusal, cleanup and sweep checks pass in 157.872 seconds, with 1,264 stable inputs,
peak aggregate RSS 1,056,530,432 bytes and no watchdog stop. Its separate test
prelude ceiling 160 covers 128 movement/continuation plus 32 cleanup boundaries;
production callback, clock and memory limits are unchanged.

The strict engine typecheck, test typecheck and **56 focused cases** pass on cohort168: two effect
permit, six item-candidate and 48 transfer cases. Two separate cohort170 cases
verify the actual inactive World debit4 owner and pure goal61 row9 order/faults.
Source174 did not select 00433270, so it is not a live debit4 witness. These
selected cohorts overlap earlier checks and are not a full repository suite.

Earlier pickup foundations remain historical evidence: 250 focused cases and
build12; Source158 constructor/restore with retained/fresh public Save/Load in
72.785 seconds; Source165's approach-prefix and three visibility/mover fault
probes in 81.277 seconds; and the 70-case cohort164. Source158 did not pump the
later pickup callbacks, and Source165 did not complete a tile crossing or effect.
Historical build13 passed the required TS7 checks and every build stage in 95.288 seconds
for 1,573 authored source/declaration files, 2,399 retail scripts and 12 owned
modules, with all 4,075 inputs unchanged. It is not a build of the new pickup cut.

Source176 separately passes public Save at the published goal16 control point
after transfer, with the item held and native flag0x80 set. An injected retained
Load failure rolls back exactly before the public retry; a fresh world then
loads the same five saved reference slots, resolves the current target allocation
and finishes Standing/cleanup without another transfer. The final-ART fault/retry
and following equipment sweep also pass. This two-boot case closes in 191.364
seconds, with all 1,264 inputs unchanged, peak aggregate RSS 1,052,049,408 bytes
and no watchdog stop. Post-stop/event-loop/GC heaps are 48,447,720 and 47,962,504
bytes, both below the unchanged 128 MiB guard.

Schema **61**, rules **v83** and protocol **19** remain unchanged; the Source
content identity includes the new goal16, Standing and debit4 behavior.
A further **83 regression cases** pass in fresh processes against runtime168
with cohort176 tests: Queue/priority21, Route29, Motion19, one permit and 13 pure
control cases. These overlap the earlier sets, including the pure cost170 case;
they must not be summed into a repository-wide total. Production **build14 passes**
all required TS7 checks and build stages in **88.364 seconds**: TypeScript 7.0.2,
1,574 authored source/declaration files, 2,399 retail and 12 owned script modules,
with all 4,076 monitored sources unchanged. The first attempt stopped after
44.771 seconds on sandbox/process-permission “spawnSync tsc EPERM”; the unchanged
retry used the required process permissions with the same memory caps. This is
not a source-code repair or a performance comparison.
The Host still needs a read-only native66510 selection probe and same-draft
constructor composition. Initially held targets, temporary
clear-NoBlock handling, broader hooks and encumbrance transitions remain bounded
owner work; see [insertion scope](docs/ORIGINAL_NPC_PICKUP_INSERTION.md).

The separately pinned **A2/B2/C2 original-world functional chain passes** on
its earlier build10 cohort: fault rollback,
idle public Save/Load, natural Lukan dialogue/rewards/reply229, both henchmen's
native walking and tile crossing, retained and fresh active Load, resumed
movement, original heartbeat removal, rewind and both clients' final poses.
Each process has a closed passing receipt, unchanged inputs and no memory-guard
trigger. All 27,415 staged files and eight protected saves remain exact.

These functional tests use extended 90-second transport/command waits; observed
pause acknowledgements still take tens of seconds. **Responsiveness remains
unfinished.** Three separate processes also do not resolve the earlier
single-process teardown failure. The [agenda documentation](docs/ORIGINAL_NPC_AGENDAS.md)
records the exact scope and historical failures.
The noncombat slice refuses hostile, skill, party and positive-pickup effects;
the fixed integration-test seed does not change production RNG policy.
Complete ordinary-NPC autonomy remains unfinished. The
[loose-item pickup kernel](docs/ORIGINAL_NPC_PICKUP.md) preserves original numeric
selection and cleanup. World-owned pickup state, synchronous priority interruption
and real target-reference capture now join the bounded Source174 pipeline.
Autonomous Host selection and its remaining target/hook/encumbrance domains
remain unfinished.

[Original whole-item actions](docs/ORIGINAL_ORDINARY_ITEMS.md) now connect
reviewed Food, Generic and Written items to native Pickup, Drop and individual
Container Take/Put. Drop preserves original hook order, uses the current parent
for removal and runs full pile placement and decay. Explicit server capabilities
and current presentation leases govern the controls; stale pooled objects no
longer crash interaction lookup. Source Food10077 now passes pile-held, ground
and PC-held checkpoint restoration in the same and three fresh servers, with
continued transfers and movement. Its genuine host-birth setup is separate
from natural campaign acquisition.
Validation passes 215 focused Node cases, twelve rendered UI cases (127
assertions), the TS7 production build and the native Gold input/Drop/Pickup check.

[Original item-spell foundations](docs/ORIGINAL_ITEM_SPELLS.md) now preserve all
223 source slots, correct the technology record offset and retain the original
component-loading stops. A world-owned resource service now supplies scripts,
combat, saved state and client vitals, including selected original PC/NPC
profiles. The selected owned real-time Healing Salve path now composes source
definitions, queued casting, consumption, Heal 20, paired artwork, cancellation
and pending-run checkpoints. The native Electron scenario now passes all 20
checks: buy a genuine Salve from Gaylin, take NPC damage, retreat, use it through
the ordinary UI and heal from 4 HP to 24 HP. Its paired healing artwork remains
visible through screenshot capture and expires naturally. Background combat
status reads no longer block movement. Full source-NPC casting and general
spell execution remain unfinished.

The preceding TS7 production build passed, including 2,399 retail and 12 owned
script modules. The opt-in source-overlay kernel keeps current words, frames and paired
cleanup in the same reversible transaction as lights and rendering. It now has
strict private images and prepared registry/Resource-generation restore
bindings. The optional client snapshot path renders each authoritative lane's
current frame, including selected source PC87/NPC100 geometry on the same ART.
The server now composes these services behind an explicit source-world
declaration, saves their private words, and offers the selected NPC as a private
item target without requiring authored combat. Original mapinfo/SEC lighting
schemes now supply separate hourly indoor/outdoor ambient colors; the client
preserves sorted floor order while composing both environments. Retail casting,
broader active-overlay restoration and original raster parity remain unfinished. The default transient renderer
retains its existing path.
See [current verification](docs/ORIGINAL_ITEM_SPELLS.md#current-verification)
for the exact scope and retained evidence. That item-spell delivery used
**schema 54 / rules v75** and protocol **18**; current checkpoints require
**schema 61 / rules v83** and protocol **19**.

[Original actor scripting](docs/ORIGINAL_ACTOR_SCRIPTING.md) adds transactional
reputation checks, saved NPC day/night standpoints and nearby actor queries in
native Find order. Original quest and Fate script operations now share the
campaign transaction. The opt-in selected-Lukan scripted departure is verified
below; heartbeat and death behavior and the complete encounter remain unfinished.
Explicit source NPC resource profiles now preserve Lukan's and his henchmen's
original health/fatigue, including same-server and fresh-server save restoration.
An experimental NPC Walk/Run motor now uses Lukan's actual inventory, effective
stats and palette1 ART. Its adjacent Run segment passes the real server check,
including physical crossings, lights and public poses. Its unbound adjacent-step
checkpoint profile preserves independently validated placement and centered idle
motion; that narrower profile requires both selected actors at centered Stand.
The opt-in queued Run profile now has a separate complete continuation image,
with its current validation scope described [below](#current-shared-animation-checkpoints). A genuine partial Gold drop followed by pickup/merge
now preserves the selected NPC's item bindings, carrying and subsequent Run. The
pickup keeps the registry and Resource generation unchanged; same-server and
fresh-server idle checkpoints retain the result. The weighted pathfinding core
now preserves native route costs and tie ordering. A separate planner reader
derives Lukan's fire resistance from his current native equipment slots and
reserves those inputs through the movement transaction. Native NPC turning now
uses the same authoritative motion and lighting transaction: ordinary callbacks
turn one octant and cleanup turns directly to the requested direction. Turning
preserves a completed Walk/Run segment's frame and offset. Idle turns require
verified original Standing artwork. The ordinary queued movement core now has
tests for goal transitions, cleanup and slot reuse. A separate terrain reader
uses original sector block masks and native tile/facade rules. Broader NPC
movement and heartbeat admission remain unfinished; the selected Lukan Script
RunTo host is reviewed below.

[Controlled-player movement](docs/ORIGINAL_PLAYER_MOVEMENT.md) now offers an
experimental Walk/Run profile for the selected original PC16086 and verified
Source7 suppliers. Protocol 17 advertises its supported modes; a client-session
preference supplies intent once per Move, while genuine current carrying,
source FT and empty Spell/Critter flags determine the actual gait. Original
ART words, frames, logical crossings and offsets commit together. Generators
and retained AI remain active through genuine same-allocation registry bindings.

The trusted `--source-pc-walk` option now also uses native Walk for world-object
Use approaches, then finishes at centered Stand before the existing action.
Idle inspection, inventory transfers and dialogue/merchant commands retain their
existing service permissions. Item Use/casting, character/combat mutations
and travel remain unavailable. Default player routes
keep their existing 1000 ms-per-tile behavior and supported interactions/checkpoints.
The v7 profile now permits modern Save/Load while paused at centered Stand, with
no route, retained offset or pending motion work. Its strict motion/AID image
restores the same world owners through a new Resource generation and the existing
atomic checkpoint coordinator. Moving checkpoints and original save-file
compatibility remain unsupported. Focused restore tests and full TS7 build63 pass;
the actual Source same/fresh-host checkpoint case and all 28 native UI gates
pass, including real Save/Load and a new Door interaction after Load. The earlier
v6 timing below is not a v7 performance measurement.

The actual Source7 interaction case now passes Door approach/open/close, private
container Inspect and Sogg approach/Talk with clean owner/observer state. Completed
focused invocations report 124 cases across eight files, kept separate from the
preceding Run total. The completed HUD/lighting build55 also passed. The bounded Portal close fix
retains full occupancy guards and the unchanged 1,000-instruction draft budget.
That earlier full headless scenario took 436.47 seconds. The
earlier native Door pilot passed all 23 checks after an ordinary resize to
1600×900. That resized result and the two 1280×900 HUD-occlusion failures remain
preserved separately.

**Hide panels / Show panels** now folds the right action stack without closing
private interactions, changing targets or submitting game commands. Pause remains
available; conversation, trade and recovery pages stay visible, and a new start
resets the preference. The four new HUD cases plus 17 selected regressions pass
264 assertions across three fresh UI processes. This is 21 selected cases,
not a new full 166-case run. The completed v3 default 1280×900 native Door pilot passed
all 23 checks using real Hide/Show input without a resize or camera pan: paused
Walk, the same Use command's centered action, retained selection and two near UI
toggles. That HUD check establishes no performance gain, native container/Talk
or Wine parity.

The preceding v6 movement profile protects initial object/component identities while
keeping positions, inventory, flags and other gameplay state writable. It performs
fresh complete Reference/Light reviews without caching approval. One equivalent
two-frame Source7 diagnostic improves from the preceding 926 / 912 ms to
861 / 831 ms (about 7% / 9%); responsiveness is still unfinished. Focused lifecycle,
guard, ownership and Light checks passed, and its full TS7 build62 compiled all 2,399
retail / 12 owned scripts. Its default 1280×900 native Door/Hide/Show
check passed all 23 gates with clean shutdown and unchanged inputs. Earlier slower
trials remain preserved. See the [implementation and measured scope](docs/ORIGINAL_PLAYER_MOVEMENT.md#fresh-phase-validation-and-measured-responsiveness).

The completed Run baseline passed 183 focused Node cases, all 162 UI cases across
four fresh processes, TS7 production build50 and all 21 native Run checks.
Separate actual Source7 owner/observer Walk and Run routes verify original ART
motion, Pause and same-command centered Stand; the actual NPC birth witness is
idle Walk, and unchanged FT belongs to the selected ordinary branch. The native
Run check uses the real visible selector and loaded Run atlas, preserves inputs
and shuts down cleanly. Its first invisible-control failure remains preserved.
Earlier desktop Walk acceptance and fixed-roster profiling retain their separate
historical scopes. These bounded results establish no general navigation,
realtime-performance or Wine parity. Verified modules are retained per session,
so script edits require rebuilding and a new session.

[The created-character expedition](docs/CREATED_EXPEDITION.md) now uses real
skill purchases for melee and Dodge instead of fixed player combat values.
Unspent creation points remain available for skills. An optional staged local
world combines creation, two-map travel, gear, combat and the relic quest with
the four imported potions, using the accepted character's racial aptitude and
technology purchases. Launch it with `npm run start:potion-expedition` after
staging the private suppliers as documented. Original shopping and broader
campaign integration remain unfinished.

This integration passed 323 focused tests, the TS7 production build and native
creation/expedition plus potion/storage checks. See the [verification details](docs/CREATED_EXPEDITION.md#verification)
for tested scope, retained platform diagnostics and local evidence.

[Original Food potions](docs/POTIONS.md) now connect the four reviewed source
prototypes and imported30282 Use program to real pickup, held/container transfer,
drop, stat16/item power, resource healing, animated EyeCandy120 and saved type25
decay. The actual AuthorityServer/socket pilot passed all eight checks, including
self/other Use, approach, unconscious-target wake-up, mixed owned gear, privacy
and same/fresh checkpoint restoration. A separate server pilot confirms the
effect of purchased technical ranks on the lesser HP potion (10094): 1 technology
point restores 9 HP, 9 points consume it for 0 HP, and 10 points consume it with
threshold FX 47 even on a neutral NPC. General spell/effect interference remains unfinished.
FX core/resource/integration and owned
default-GPU pixel checks have passed. The actual-source Electron pilot passed
37 native UI intentions, actual ARMORY Put/Take, ordinary unarmed wounds, two source-potion uses,
paired FX pixels and held-item checkpoint restore. Its one-point wounds clamp
at maximum; the server pilot covers larger deficits and all four uses. The
preceding potion delivery passed its TS7 production build, 428 focused tests
across 32 files and the Bates regression, with clean application logs and server teardown. The
save format for that delivery was **schema 47 / rules v65**, protocol **14**. See the
[source and verification scope](docs/POTIONS.md).

[Scripted health recovery](docs/HEALTH_RECOVERY.md) connects named TypeScript
HP/fatigue APIs and SCR operations75/76/107/108 to the world-owned resource
ledger. Nested reads see staged changes; faults roll back resources with the
script. The Combat workshop has a free owned recovery station at **[2,7]** for
the combat → recovery → checkpoint/rewind loop. The earlier resource-only
recovery delivery passed 240 focused tests across 16 files, TS7 checking and
all production build stages, including 2,399 converted and 12 owned scripts.
The native combat run used 67 mouse inputs, healed actual combat wounds,
rewound them and repeated recovery without changing RNG or duplicating the
saved use count. See [scope and verification](docs/HEALTH_RECOVERY.md).

[Character skill advancement](docs/CHARACTER_SKILLS.md) now supports explicit
module profiles for all sixteen invested ranks. Each purchase spends one
Character Point, adds four base skill levels and checks the governing attribute.
Melee and Dodge purchases feed actual combat; original campaign checks share
the same current basic point counts while retaining packed training bits.
Ranks and raw technology points stay private and restore through the ordered
progression history. The Combat workshop supplies the playable profile.
The preceding skill delivery passed 325 focused tests across 19 files, all 142 Ember UI cases,
the full TS7 production build, and real Electron Combat/Bates checks. The combat
run used native mouse input for purchases, tech-counter save/load and rewind,
the five-point Melee/Dodge build, victory and deterministic checkpoint replay.
The other fourteen active skill actions, training benefits, spell purchases and
full technological item interference remain unfinished.

[Scenery town-map notes](docs/ORIGINAL_TOWNMAP_NOTES.md) now connect the original
MarksTownmap detail operation to private saved character state and the map pane.
Notes capture a fresh description, use source-backed Interface icons, deduplicate
with the original hit geometry and survive checkpoint restore without revealing
extra terrain. The inventory workshop includes an authored marker for this path.
This increment passes **282 targeted tests**, the full TS7 production build and
native workshop/Bates checks with no application errors or failed requests.
The native area-discovery/UI handler and original binary note-save compatibility
remain outside this profile.

[Object Examine](docs/OBJECT_EXAMINE.md) now connects pointer hover to private
source-backed descriptions and authoritative Examine scripts. It preserves
successful veto effects, rejects stale checkpoint requests and keeps missing
fields explicit. Hover selections expire with their actual allocation or when
the object becomes hidden, held or leaves the map; delayed replies cannot
restore those descriptions. The complete original detail windows and action-point
requirement previews remain unfinished. An optional [noncritter detail profile](docs/ORIGINAL_SELECTED_DETAILS.md)
adds source-selected Interface icons, lock/status text and unclamped native HP
for Portals, Containers and Scenery. It requires explicit paired text/art
catalogs, keeps incomplete detail prefixes visible, and does not enable the full
queued refresh host. That detail delivery passed the TS7 build and **732 targeted tests across 39 files**.
Its completed native workshop and installed Bates reports contain no
application errors or failed requests; the workshop's interrupted parent
supervisor is recorded separately in the
[verification scope](docs/ORIGINAL_SELECTED_DETAILS.md#verification).

Live object references now retain mutable current
IDs separately from source bytes, with source-backed temporary IDs and a saved
world-global cache. That reference delivery used schema47/rules-v65; current
checkpoint requirements are listed above.

The [source-backed object-order service](docs/ORIGINAL_SOURCE_GROUND_ORDER.md)
now connects loaded and Find lists to server movement, item transfers, generated
NPCs and checkpoint restoration. Pickup retains an item's actual pose while it
is held. Original follower queries consume complete maintained buckets without
rebuilding order from tile dictionaries. Their acquired queries filter Off and
Destroyed before execution resolution and release resources after faults.
Owned tests cover all 18 types;
admission remains limited to proven source profiles and loaded sectors. Full
native queued refresh, sector acquisition and allocation retirement remain
unfinished.

[Saved-reference recovery](docs/ORIGINAL_RUNTIME_REFERENCES.md) now queries the
maintained loaded lists, using genuine source TEMP_IDs and separate warmup and
positional lookup lifetimes. It preserves raw cache aliases through checkpoints
and keeps metadata-only objects nonexecutable. Missing sector acquisition
remains explicit. The optional ordered presentation transport now separates
its lifetime from script reloads, preserving intermediate travel contexts.
The live server still requires the complete refresh host before enabling it.

[Original roof occlusion](docs/ORIGINAL_ROOF_OCCLUSION.md) now separates roof
FILL from edge FADE using the original executable and selected SEC suppliers.
It preserves source roof words, joins the loaded geometry, uses raw ground
coverage and reproduces the supported accelerated clipping calculation.
Per-map presentation survives cached travel; retiring the world releases it.
The opt-in remains private local data, with an editable importer and owned tests
in this source repository. Native queue chronology, software/stipple modes and
complete renderer parity remain unfinished.
The TS7 build, 524 selected Node cases, 136 UI cases and owned roof/wall/Wading
pixel checks pass. The ordinary Bates edge walk restores all 72 roof pieces,
then hides them again on return; stairs and checkpoint restore also pass. See
the [verification scope](docs/ORIGINAL_ROOF_OCCLUSION.md#verification).

[Original wall occlusion](docs/ORIGINAL_WALL_OCCLUSION.md) now has a private
source-table importer, a world-owned selection kernel and transient client wall
fading. The horizontal constant-alpha profile handles mirrored and trimmed art,
viewport clipping and existing lighting. It preserves source flags, collision,
artwork ownership and checkpoint state. Native queued refresh, remaining blend
modes and full renderer parity remain unfinished.
The original-data Bates walk/stair/save/load witness and five paired wall
captures pass without application errors. The final TS7 build, 136-case UI suite
and owned wall/Wading WebGL fixtures pass; the selected Node result is 241 cases,
including 26 current client cases and 215 retained passing regressions. See the
[verification details](docs/ORIGINAL_WALL_OCCLUSION.md#native-evidence-and-verification).

[Source-backed map jumps](docs/ORIGINAL_JUMP_POINTS.md) now read complete
MapList/JMP suppliers alongside authored exits. The authority keeps the first
matching source record, reserves its jump before arrival scripts, and transfers
the existing party after those callbacks. Loaded geometry remains a separate
admission check. The owned travel and creation worlds include cross-map and
current-map examples. This delivery passed **710 selected Node tests**, the
complete **136-test UI suite / 1,188 assertions**, and the strict TS7 production
build for **1,000 authored files** and **2,410 script modules**. A visible owned
Electron run verifies both jump forms, checkpoint rewind, destination terrain
and private townmap discovery without application errors. See the
[verification scope](docs/ORIGINAL_JUMP_POINTS.md#native-evidence-and-verification).

[Teleport and exit arrivals](docs/ORIGINAL_RELOCATION_STATE.md) now refresh
destination terrain and character town-map discovery with party placement.
Later transaction faults rewind these effects together; no-op teleports and
checkpoint restores preserve their existing saved state. The owned travel
workshop includes editable wet/dry waystones. Loading a checkpoint immediately
expires old town-map replies and refetches after the restored scene is ready.

The preceding relocation delivery passed **666 selected Node tests**, the complete
**136-test UI suite**, and the strict TS7 production build for **994 authored
files**, **2,399 retail scripts** and **eleven owned scripts**. A visible owned
Electron run verifies wet/dry waystones, checkpoint rewind and map travel, with
private discovery and clean teardown. Its recorded software-rendering profile
and verification limits are described in the
[relocation report](docs/ORIGINAL_RELOCATION_STATE.md#runtime-verification).

[Town-map exploration](docs/ORIGINAL_TOWNMAPS.md) now records each character's
discovered cells and displays their original bitmap artwork in a Townmap pane.
Discovery runs on the authority after completed movement; owner-only reads and
checkpoint restoration preserve character privacy and rewind explored cells.
The local Bates map uses townmap 38 with 72 source bitmap tiles. Undiscovered
cells and missing source images remain blank. The source-pinned importer keeps
edited imports intact and publishes changed inputs as separate candidates.

That townmap delivery passed **398 focused Node tests**, the complete **134-test UI
suite**, and the full TS7 production build for **985 authored files**, all
**2,399 retail scripts** and **nine owned scripts**. A visible Electron run
verifies native mouse input, original bitmap decoding, movement discovery and
checkpoint rewind, plus doors, containers and pause/resume, without application
errors or failed asset requests. It uses an explicit SwiftShader graphics
profile; hardware rendering and Wine pixel parity remain unverified. The full
native queued position-refresh path remains unfinished. See the
[townmap verification scope](docs/ORIGINAL_TOWNMAPS.md#current-private-source-result-and-verification-boundary).

[Native position notifications](docs/ORIGINAL_POSITION_NOTIFICATIONS.md) now have
a separate queue kernel with original clock ordering, reference recovery,
pending-node recapture and removal rules. Player/NPC movement shares an explicit
mode 1/2 script coordinator, ready for mode-2 callbacks at unchanged positions.
Full original-world queued refresh still needs its live service binding,
synchronous sector acquisition and bootstrap closure; source-only metadata does
not become executable through this kernel.
Atomic queue batches now stage map-event removal and replacement requests with
the candidate script clock and one rollback boundary. The terrain service and
private checkpoint cover all native object types;
public critter projection remains constrained, with hidden inventory identities
kept off the wire.

[Dynamic object lights](docs/ORIGINAL_OBJECT_LIGHTS.md) now bind all eighteen
object families through one genuine population transaction, including runtime
births and inventory transfer. Source-backed fields and explicit owned five-slot
policy remain distinct. The batch preserves native capture/remove/drop and
equal-LOCATION offset behavior, shares canonical render field 0x147, and restores saved
newborns through the exact allocation candidate. The client verifies source,
metadata and atlas hashes and preserves ordered bright/Dark masks and source
palette colors, including literal Tile0. Opted-in worlds require complete active
owner/SEC coverage and supported constant ambient environments. Selected capped
verification passes **1,013 tests across 51 files**, including six actual-server
birth, pickup/drop, rewind/replay and fresh-restore cases. The production TS7
build passes for **1,110 authored files and 2,410 scripts**. Owned SwiftShader
pixel and actual ClientEngine/socket checks pass; Bates gameplay also passes
with the default driver and five explicit scheduling switches. The
[private final receipt](local-data/test-results/2026-10-18-light-population/verification-attempt1.json)
records their exact scope. Ordinary Bates retains its legacy static-light path
without a complete opted-in population catalog. Full queued refresh, native
buffered-pixel parity, Wine gameplay and hardware performance remain unverified.

The preceding notification delivery's TS7 production build passed for **970 authored files**, all **2,399 retail
scripts** and **nine owned scripts**. **197 focused tests across 14 files** and
the original-data gameplay smoke pass without application errors. Test-world
cleanup now releases retained graphs under the existing memory limits. See the
[verification scope](docs/ORIGINAL_POSITION_NOTIFICATIONS.md#runtime-verification).

[Position terrain and Wading](docs/ORIGINAL_POSITION_TERRAIN.md) now refresh on
authoritative PC and NPC arrivals, before exits and tile scripts. Wet/dry state
survives checkpoints and reaches clients even when an actor is stationary.
Generated-NPC rewinds reset omitted future copies to their creation state.
Imported source flags remain intact. The local Bates map now uses all nine
original SECs and their tile-name table for terrain queries.

Ordinary non-Flat critter artwork now shifts down 15 units and renders its lower
band at the original alpha 92; WaterWalking bypasses the effect. Owned WebGL
stage-pixel checks cover frame changes, trimmed artwork, mirroring, camera zoom
and dry restoration. Flat artwork, other blend modes, shadows and the complete
native queued position refresh remain unfinished. Unsupported artwork profiles
retain their baseline rendering and expose a bounded diagnostic.

Current checkpoints require **schema 61 / rules v83**, and clients use
**protocol 19**. Older development saves are intentionally incompatible.

The declared Lukan scene queues native priority-2 turning goal `0x35`
(decimal 53) while Float400 publishes immediately through the real Font229
renderer. Authoritative callbacks rotate one octant at a time without changing
LOCATION. The preceding schema56 SourceTurn check covers active/completed turn
Save/Load and genuine item-birth/common-clock rollback. The earlier pre-final `source-clock3`
check exercised public Salve alongside an enrolled turn; three runtime files have
changed since that run, so it remains historical evidence. The earlier schema55
native-input scenario passed: actual canvas
movement forces three turn octants, a visible bubble expires at a frozen paused
pose, and an independent final target Sprite draws after Resume without speech
replay. PC item approaches remain unsupported. Source now routes admitted
spells, actor turns and NPC runs through its common animation scheduler.
The earlier GPU result remains historical. See [floating speech](docs/ORIGINAL_DIALOGUE_AND_PARTY.md#scr-floating-speech-boundary)
and the [bounded milestone receipt](local-data/test-results/2026-10-21-queued-actor-turns/attempt1/verification.json).
Software-renderer responsiveness is not an original-game timing or performance
result; the preceding displayed-bubble receipt remains historical.

The dedicated Source turn query reads live HP/fatigue and checks actor flags
with fresh binding, raw Source, Resource and Off guards. It computes no carrying weight or movement speed and grants no movement
permission; full movement validation remains unchanged. The matching local
two-turn profile dropped from 22.82 to 7.40 seconds with identical authoritative
state and clock results. This bounded workload is not a general gameplay or
renderer performance result. The [turn-query verification receipt](local-data/test-results/2026-10-23-npc-turn-query/verification.json)
records 56 focused tests, two original-map integration checks and the production
build.

### Current shared animation checkpoints

The [common animation scheduler](docs/ORIGINAL_ANIMATION_SCHEDULER.md) owns one
216-cell pool, native MAIN/PENDING ordering, an exclusive in-flight event and
retained physical scratch. The [schema 57 NPC Run checkpoint delivery](docs/ORIGINAL_NPC_RUN_CHECKPOINTS.md)
added full committed Queue, process and Motion images; current saves use
**schema 61 / rules v83** for the declared movement registry, while
protocol **19** is unchanged. Its distinct Core continuation API preserves a
pumping image; the original idle-only snapshot API still refuses one. Restore
joins actual Source generations and remints private runtime keys, then resumes
an old pump before accepting another clock. Controlled-PC motion must remain
paused, centered and idle; pending owner work still refuses.

That schema 57 delivery passed **351 focused cases in 23 files**, plus one actual
original-map socket case: **352 cases across 24 files**, with no failed or skipped
cases. The focused batch includes five genuine Source-generation retained-process
checks, including in-flight control, external cleanup and an inactive post-free
tail. The socket case passes active midgait Save/Load in the same server and a
fresh server, physical route completion, late restore undo and retry, and a
completed-save fresh Load without replay. See the
[checkpoint evidence](docs/ORIGINAL_NPC_RUN_CHECKPOINTS.md#verification-status).
Its full production build2 passed all TS7 checks and engine/UI, desktop,
converter and GUI stages, compiling 12 owned and 2,399 private scripts. Build1's
sandbox `EPERM` stopped its final script-build stage; it remains a diagnostic,
not a full-build pass. Earlier diagnostic passes are not added to the test total;
no new GPU/native UI, original-save compatibility or performance acceptance
follows.

The [preceding shared-animation receipt](local-data/test-results/2026-10-23-shared-animation-live/attempt1/verification.json)
and [review archive](local-data/test-results/2026-10-23-shared-animation-live/attempt1/review-archive/index-final.json)
remain historical evidence for schema56/rules78: 200 focused cases across 14
files and three original-map cases (203 overall), plus production build3. Those
checks covered turn Save/Load, birth/clock rollback, Salve beside a two-tile Run,
and a complete six-tile Run with event conservation. The six-tile case checked
same/fresh idle saves before Run binding and the then-required bound-Run save
refusal. It did not prove the new continuation restore path. The
[native cap assessment](local-data/research/2026-10-23-shared-animation-cap/assessment-attempt1/review.json)
retains its clock-domain scope.

The earlier selected-profile SCR74 delivery remains separately verified.
Run remains opt-in. The [`selected-source-lukan-scripted-run-v1` profile](docs/ORIGINAL_NPC_QUEUED_MOVEMENT.md#opt-in-source-scr74-host)
binds a finite Script RunTo host for the genuine selected Lukan allocation. It
keeps native signed operand packing, opaque `3` and ignored normal admission results
in the same actual script transaction. Its natural public dialogue229 route
passed the full 24-tile destination, late rollback/retry and completed same/fresh
Save/Load without replay. The scheduled-SCR probe and final focused regressions
also passed: **372 cases across 28 files**. Its full production build2 passed
TypeScript 7.0.2 checks for **1,507 authored source/declaration files**, all engine/UI,
desktop, converter and GUI stages, and 12 owned plus 2,399 private scripts. The
[scripted-run receipt](local-data/test-results/2026-10-23-source-scripted-run/attempt1/verification.json)
records the exact scope and source lineage. The older clock-only
profile and default worlds keep that host absent. Same-epoch registry registration
still requires `process === null`; it is distinct from the new restore protocol. Full registry changes combined
with new Actor or normal Casting work in one draft remain unsupported. The
earlier displayed-bubble/GPU receipt is not renewed by these headless checks.

The [declared Source movement factory](docs/ORIGINAL_NPC_QUEUED_MOVEMENT.md#complete-declared-source-movement-factory)
uses the complete initial motion declaration instead of selecting one NPC. The
paired opt-in profiles `npcMotion: {profile: 'source-critter-motion-v1'}` and
`npcRun: {profile: 'source-critter-scripted-movement-v1'}` construct genuine
per-actor Motion, Planner, Route, Queue and Pump owners. Each allocation retains
its checked Human or Half-Ogre artwork and palette. All queues share one
216-cell scheduler and one weighted-search budget; the aggregate finalizer
commits their actual touched rows through one physical Ground/Light/Pool frame.

Run admission, flag and fatigue checks use a purpose-specific genuine Input
query; encumbrance and Motion retain full carrying/speed inputs. Physical Lookup
records the DATA and prototype dependencies it actually reaches, while strict
Raw retains its broader contract. Every fresh descriptor, complete registry,
pose, ordered membership and lifetime check remains. Original allocation leases
join one weak Manager cohort; a member token change revokes it, and unrelated
staged allocations do not. No validation result or Source approval is cached.

For an adjacent target, Route reuses the exact native dispatcher gates and greedy
prefix through genuine guarded queries. A terminal result touches no weighted
budget or search clock. Portal permission defers before Unlock, and further work
keeps the full atomic fallback. The distinct read-only Route query checks fresh
global physical completeness and selected facts around reached providers;
legacy global-order queries retain their contract. Callback-free segments share
only identical adjacent proof boundaries. Static lifetime and exception reviews,
handle-member checks, finalizer replay and cleanup remain mandatory. Count-only
Map recording omits an unused public projection while retaining complete ordered
private Map capture and every fresh assertion.

The [native root-priority reader](docs/ORIGINAL_NPC_QUEUED_MOVEMENT.md#native-root-priority)
joins each admitted actor's genuine Queue, Reference and common cell. Pure reads
leave scheduler, budget and clock state unchanged; the first real operation can
promote that same draft. This remains a finite declared-cohort service.

Current evidence records **381 unique targeted passes**, adding seven numeric
selector and eight genuine World/Queue cases. The latest refresh covers 61
cases; other evidence retains its recorded snapshot provenance. Test check27
and full build11 pass; see the [bounded verification scope](docs/ORIGINAL_NPC_QUEUED_MOVEMENT.md#current-verification).
Source35 repeats the complete original-map Human/Half-Ogre cohort scenario in
234.443 seconds with all 722 monitored inputs unchanged. Five committed priority
drafts cover all three declared actors without changing Queue/Core/RNG/clock
state. Active/completed Save/Load, fresh keys, atomic roster refusals, late undo
and retry, both routes and both sockets pass. The first gait advance takes
18.367 seconds and Pause 19.081 seconds with an ACK. Source34's earlier
236.818-second pass (713 unchanged inputs; 19.132-second gait advance and
19.867-second Pause ACK) and Source31's 237.744-second pass/20.058-second Pause
ACK remain historical evidence. Advances still take seconds: this accepts one
bounded cohort scenario, with no general performance, real-time, broader NPC
autonomy or GPU acceptance.

The schema 58 movement delivery introduced the complete sorted roster in
`originalNpcMovement`, with one budget image, each actor's Motion/Queue
continuation and the actual external interrupt call order. Current schema 61
retains that image alongside Source equipment, recurring agendas and strict
retained pickup-target IDs. Legacy singular APIs remain sole-owner wrappers and
refuse a multi-actor world. Trusted SCR74 modules resolve each declared actor
through its retained factory; default and clock-only worlds keep that host
absent. The [movement contract](docs/ORIGINAL_NPC_RUN_CHECKPOINTS.md#declared-movement-registry)
retains Source-generation quarantine, exact roster joins and fresh restore keys.
The opt-in event 10 / Heartbeat 19 composition remains under full Source
validation; general NPC movement and same-actor Motion/turn arbitration remain unfinished. Each actor still has one
retained movement payload, even though the common pool has 216 physical cells.

[Live object references](docs/ORIGINAL_RUNTIME_REFERENCES.md) now distinguish
original source instances, startup objects and later births in one server
registry. Checkpoints preserve its handle pool and modern object identities;
finalized transactions install reference state after ownership and lifecycle
metadata. Completing the native queued position-refresh handler remains in
progress.

That reference-registry delivery passed **794 targeted tests across 38 files**, the TS7 production
build and the installed Bates scene check. See the [verification scope](docs/ORIGINAL_RUNTIME_REFERENCES.md#verification).

The [full position-refresh coordinator](docs/ORIGINAL_POSITION_REFRESH.md) now
preserves native callback order, captured coordinates, entry render-state
writeback and partial commits. Shared numeric render storage, ordered private
roof/wall/camera events and transactional Examine scripts provide further host
services. The live queued handler remains in progress; source-null IDs require
a genuine runtime initializer before capture.
This increment passes **576 targeted tests across 27 files**, the complete TS7
build and the Bates gameplay smoke with clean application logs and teardown.
See the [current verification scope](docs/ORIGINAL_POSITION_REFRESH.md#verification).

[Object terrain checkpoints](docs/ORIGINAL_OBJECT_TERRAIN.md) now preserve
instance Wading for all 18 native object types, including inventory and born
objects. Rewind authenticates retained future allocations and keeps subsequent
saves loadable in a fresh world. Hidden object rows remain private; the public
terrain projection still covers only the published characters.

The terrain delivery's TS7 production build passed for **964 authored files**, all
**2,399 retail scripts** and **nine owned scripts**. Its complete consolidated test
coverage had **3,747 passing tests across 283 files**, with no failures or skips.
Owned WebGL pixel checks and the original-data Bates game smoke pass without
application errors. See the [verification scope](docs/ORIGINAL_POSITION_TERRAIN.md#runtime-verification)
and private receipt at
`local-data/test-results/2026-10-17-position-terrain/run3/verification.json`.

[Follower NewSector scripts](docs/ORIGINAL_FOLLOWER_SECTOR_SCRIPTS.md) now follow
tile and sector Use in one ordered arrival coordinator. Direct followers run
in their captured party order, using each current physical attachment and exact
allocation. Later callback faults preserve earlier commits and completed travel;
teleports cancel stale paths and pending interactions. Ordinary Generator NPCs
skip the callback; unsupported trap metadata reports an explicit fault.
The preceding delivery used schema 35 / rules v50 and protocol 12. Full queued
position refresh and sector sound/light/UI work continue.

That delivery's TS7 production build passed for **946 authored files**, all **2,399 retail
scripts** and **nine owned scripts**. All **3,678 Node tests across 275 files**
passed with no failures or skips, including 23 new cases. Native loader evidence
also confirms that converted script flags use the correct SCR offset 48.
See that delivery's [verification scope](docs/ORIGINAL_FOLLOWER_SECTOR_SCRIPTS.md#runtime-verification);
that delivery added no rendered or Wine gameplay acceptance.
The private receipt rechecks **25,900 inputs** at
`local-data/test-results/2026-10-17-follower-sector-scripts/run2/verification.json`.

[Original sector scripts](docs/ORIGINAL_SECTOR_SCRIPTS.md) now execute on
authoritative controlled-PC sector crossings, after tile Use. Counter/flag
changes and script replacement/removal persist through subsequent visits and
checkpoints, following the recovered native three-word writeback rule. Header
overrides and shared effects commit or roll back together.

The preceding sector-script delivery passed the complete TS7 production build for **944 authored
files**, all **2,399 retail/nine owned scripts**, and **3,655 Node tests across
274 files**, with no failures or skips, including 32 new cases. Its real-data
headless startup verifies twelve sector headers, 100 tile headers, schema 35
initialization, healthy ownership and clean teardown in **10.73 seconds** at
**469,964 KiB peak RSS**. All twelve sector script numbers in this selected
region are zero; owned integration worlds demonstrate executable sector behavior.
The receipt rechecks **30,240 inputs**:
`local-data/test-results/2026-10-17-sector-scripts/run1/verification.json`.
See the [verification scope](docs/ORIGINAL_SECTOR_SCRIPTS.md#runtime-verification).
This adds no new rendered or Wine campaign acceptance.

[Original tile scripts](docs/ORIGINAL_TILE_SCRIPTS.md) now run on authoritative
PC and NPC movement. Raw SEC headers retain their original flags, byte counters
and source spans. Execution uses a null attachee, the moving critter as triggerer
and the original Use action. Recovered native behavior discards changes to the
copied local header while retaining shared script effects and marking the tile
modified. Repeated entry, faults and private presentation use normal script
transactions. Their modification markers share the current checkpoint format
with sector overrides; older development saves reject. Complete queued position
refresh remains in progress.

The preceding tile-script delivery passed the complete TS7 production build for **941 authored
files**, all **2,399 retail/nine owned scripts**, and **3,623 Node tests across
272 files**, with no failures or skips. The real-data headless startup checks
**100 tile headers and twelve sector headers** against their original SEC
bytes, healthy ownership, schema 34 initialization and clean teardown. It takes
**11.13 seconds** at **471,320 KiB peak RSS**; test-file peak RSS is
**471,404 KiB** under the existing diagnostic limits. The receipt rechecks
**30,168 inputs**:
`local-data/test-results/2026-10-17-tile-scripts/run1/verification.json`.
The startup runs no game ticks, tile handlers, network or renderer; movement
and script behavior are exercised separately with owned test worlds. See the
[verification scope](docs/ORIGINAL_TILE_SCRIPTS.md#runtime-verification).

The [original object pool](docs/ORIGINAL_OBJECT_POOL.md) now implements recovered
handle generations, free-slot reuse, requested handles and detached snapshots.
An initial server registry connects that kernel and the permanent-ID cache to
admitted source records and selected entity allocations. It uses separate pools
per map and an explicit modern seed; it does not replay the original game's
complete allocation history. Source-only lookups return metadata without
creating entities or granting gameplay access. Disposed registries and reused
pooled entities cannot revive earlier bindings.

The [source-reference baseline](docs/ORIGINAL_REFERENCES.md) stays separate from
mutable inventory. Startup checks parent, inventory and cached references against
the original bytes; current inventory changes remain authoritative transactions.
Queued position refresh, complete prototype registration and native bootstrap
remain in progress.

The preceding runtime-reference delivery passed the full TS7 production build for **934 authored files**,
all **2,399 retail/nine owned scripts**, test typechecking and **678 focused
tests** across 41 sequential file processes, including 23 new pool and registry
cases. Peak test RSS is **317,820 KiB** under the existing diagnostic limits.
Real-data headless startup registers **10,875 virtual allocations**: 685 required
prototypes, 7,417 mobiles and 2,773 selected statics. It checks **10,474 source
references**, **3,189 selected entities**, **7,001 source-only targets**, actual
GUID/prototype lookups and healthy ownership. Retained registries expire after
the real server stops. Startup takes **9.48 seconds** at **482,572 KiB peak RSS**
under the unchanged 512 MiB heap / 8 MiB semi-space / 1 GiB data caps.
Receipt:
`local-data/test-results/2026-10-17-runtime-references/run2/verification.json`.
The previous full-suite/rendered results below remain historical. This headless
check runs no game ticks, network session or renderer and establishes no new
Wine gameplay acceptance.

An isolated original-game trace now completes the verified
`Arcanum1-024-fixed` post-load pass: **7,423 runtime objects** and **8,850 scanner
lock returns**, with exact handle/ID pairing and descending allocation slots.
All **7,417 base source objects** match, including their prototype IDs and raw
identity bytes. The actual saved MDY byte-exactly identifies the remaining six
as one PC and its five reciprocal inventory items, including its Gold cache.
All six have different handles, pool slots and data pointers from the earlier
captured pass; the target visits them in reverse MDY record order.
The [reference notes](docs/ORIGINAL_REFERENCES.md) also document a reproduced
mixed-mode GDB stepping failure and its tested debugger setting. Allocation
history, queued position refresh, full bootstrap and campaign acceptance remain
pending.

Original dialogue now shares global flags and four attachment counters with the same authoritative script transaction. Native IN/NI conditions search the current PC and direct followers, or the NPC and its eligible nearby substitute. The full unchanged 280-row Lukan dialogue compiles. Full gift/drop orchestration is implemented and tested with owned worlds; admitting Lukan and his heartbeat, dynamic junk piles and decay to the original world remains in progress. See [dialogue item work](docs/SCRIPT_ITEM_TRANSFERS.md#original-dialogue-items).

Declared [Container modules](docs/ORIGINAL_JUNK_PILES.md) now join world loading,
script creation, checkpoints, AI registry validation and separate public client
replicas. Use **Pile builder** in the owned inventory workshop to create a
source-backed empty pile, rewind its creation and replay the same retained
instance. `ctx.game.createContainer` is editable TypeScript; retail dialogue
gifts, native ordered ground queries, collapse and decay remain in progress.

The [shared ground-order kernel](docs/ORIGINAL_GROUND_QUERIES.md) now implements
native signed arithmetic, Wall/Portal and Flat/UnderAll insertion, and loaded
query snapshots. Follower Near uses it, including corrected overflow behavior.
The [owned ground-order profile](docs/OWNED_GROUND_ORDER.md) connects explicit
loaded and Find memberships to authoritative pickup, drop, destruction and
checkpoints. Two workshop stones can share a tile; picking up and redropping
the first changes their order from A→B to B→A. Saved lists preserve that
history through rewind and a fresh host. Retail bootstrap, ordered Near
admission and original pile/drop/decay behavior remain in progress.

The [original mobile save-overlay layer](docs/ORIGINAL_MOBILE_OVERLAYS.md)
now applies supplied field differences, deletions and dynamic objects before
regional conversion. It preserves original bytes separately from effective
state and tracks deleted/recreated GUIDs with allocation epochs. A separate
version 3 source profile verifies every raw supplier and converted object
before server startup admits the world and its final ownership baseline.
Empty and omitted files have distinct content identities. Native VFS selection,
reference restoration, bootstrap order and Wine gameplay comparison remain
in progress.

The preceding overlay-state delivery passes the TS7 production build for **918 authored files**, all **2,399
retail/nine owned script modules**, and test typechecking. **208 related tests**
pass across seventeen sequential processes, including eight real authority
startup cases and forty-three new cases overall, including two 10,000-update
regressions. Tests retain the **512 MiB heap, 8 MiB semi-space and 1 GiB data
limits**; peak test RSS is **309,312 KiB**.
Ghidra and unchanged source-byte checks also confirm the DAT1 footer's
overlapping GUID/tag layout and the conditional aggregate-retention predicate.
Actual source-state checks apply all forty ShopMap writes and append the
oracle save's six dynamic objects to its 7,417-record base. The final receipt
rechecks **13,604 inputs**:
`local-data/test-results/2026-10-17-mobile-overlay-state/run1/verification.json`.

The preceding ground-ledger delivery passes the TS7 production build for **901 authored files**,
all **2,399 retail/nine owned script modules**, and **3,426 Node tests** across
256 files, with zero failures or skips. Tests run sequentially in separate
bounded processes; unchanged results retain their source and dependency proof.
The rendered workshop passes real mouse input, two-item order changes,
checkpoint rewind/restoration and observer privacy in **148 seconds**, with
zero application errors or failed requests and a stopped host. Verification
rechecks **24,939** implementation/runtime inputs and the retained evidence.
Receipt: `local-data/test-results/2026-10-17-ground-ledger/run2/verification.json`.
The test-file peak is **397,132 KiB RSS**; the native workshop peaks at
**284,704 KiB RSS**. Native retail bootstrap and Wine gameplay parity remain
separate work.

The optional [ground source census](docs/ORIGINAL_GROUND_SOURCES.md) now preserves
complete SEC/editor-MOB/PRO identities, source ordinals and projected paths.
Authority startup verifies the actual bytes, complete discovered MOB inventory
and hydrated objects, including held, Off and Destroyed instances.
The separate [native aggregate profile](docs/ORIGINAL_GROUND_SOURCES.md) converts
the installed stream directly and binds its complete record inventory through
the same authority admission checks. It retains original record spans and types,
including Food instances backed by a Generic prototype; verified storage-slot
inheritance supplies their defaults without adding Generic components.
The [native mobile-stream reader](docs/ORIGINAL_GROUND_QUERIES.md#native-bootstrap-and-the-mobile-aggregate)
decodes all **7,417** installed mobile records. A complete comparison finds
**7,399** editor MOBs in the unpacked archive, with only **3,014** identical
paired records. Each import profile therefore uses its own source records.

The preceding installed-data candidate passes headless authority startup across all
**twelve sectors** with **3,189 original objects**, the retained controlled
character and **193 runtime prototypes**. It mints the native source proof and
loads a valid ownership baseline with **93 owners and 303 listed items**.
The converted candidate retains its **192 prototypes**, **756 checked ART
sources**, complete aggregate census and reviewed unlisted-Weapon declaration.
Source-bound ownership metadata supplies the baseline without enabling new
merchant, recipe or ground-transfer operations. Atlases, rendered pixels,
gameplay ticks and Wine parity remain separate verification steps for this
candidate.

Native proof materialization now freezes its privately parsed graph directly,
avoiding a duplicate whole-world clone. The installed-data startup completes
under the unchanged 512 MiB old-generation/1 GiB data caps in **37.31 seconds**,
with **488,456 KiB peak RSS**, unchanged inputs and clean teardown.

The preceding native-world delivery passes the TS7 production build for **893 authored files**, all
**2,399 retail/nine owned scripts** and **305 related tests** across 26 separate
sequential processes, with zero failures or skips. Verification rechecks all
**37,451** frozen implementation, runtime and source inputs. The test run keeps
the same diagnostic caps and peaks at **275,560 KiB RSS**; the capped combined
attempt remains preserved. Receipt:
`local-data/test-results/2026-10-17-native-world/run3/verification.json`.
The full Node suite, native rendering and Wine gameplay were not rerun for this
delivery. Its source-only startup does not establish the native bootstrap
history required to enable ordered ground queries.

The preceding native conversion delivery passes the TS7 production build for **891 authored files**, all
**2,399 retail/nine owned scripts** and **240 related tests**, with no failures
or skips. All **29,848** frozen implementation, runtime and source inputs match
after verification. The installed-data pilot completes with project-local
scratch and the unchanged 512 MiB old-generation/1 GiB data caps, using a
smaller young-generation reservation and releasing persisted audit copies.
Receipt: `local-data/test-results/2026-10-17-native-ground/run1/verification.json`.
The full Node suite and native/Wine sessions were not rerun for this delivery.

The preceding editor census step passes the TS7 production build for **884 authored files** and all
**2,399 retail/nine owned scripts**, plus **173 related tests**. Verification
rechecked **24,926** implementation, runtime and selected source inputs,
including both original/oracle aggregates and the complete unpacked archive;
receipt: `local-data/test-results/2026-10-17-ground-census/run2/verification.json`.
The full Node suite and native/Wine sessions were not rerun for this step.

The preceding Container integration passed strict TS7 checks for **871 authored files**,
all **2,399 retail scripts and nine owned scripts**, **3,271 Node tests** and
**133 focused cases**. The full workshop passes real mouse input, Container
creation, observer privacy and checkpoint rewind/replay in 136 seconds, with
zero application errors or failed requests and a stopped host. Its new pile
contributes 1,689 source-matched scene pixels in six colors. All **24,901**
pinned inputs match after verification; see the [receipt and scope](docs/ORIGINAL_JUNK_PILES.md#verification).

The previously verified [junk-pile foundation](docs/ORIGINAL_JUNK_PILES.md) adds strict original
Container source intake, one atomic item/Container prototype initialization,
private retained ownership, mixed births and exact save/rewind restoration.
Client staging allocates only public rendering components.
The foundation passes the TS7 production build for **855 authored files**,
all **3,210 Node tests** and **128 focused cases**. The rendered inventory
workshop passes with zero application errors or failed requests and a stopped
host. All **24,937** frozen implementation, runtime, script and selected source
inputs remain unchanged after verification. This workshop regression does not
yet demonstrate a dynamic original junk pile.

The previously verified v45 original-world delivery passes the TS7 production build for **846 authored
files**, all **3,150 Node tests** and **136 focused cases**. The original-world
shop walkthrough and rendered inventory workshop pass with zero application
errors or failed requests and clean server shutdown. Native inventory conditions
follow the wine's real holder before and after Buy/Sell. The tests also cover
same-draft item/Gold creation and exact registry rollback, fixing a Barter
failure exposed by the native run. All 2,399 converted retail scripts and eight
owned modules compile. This verifies the supported slice; original retail gifts,
the full campaign and Wine parity remain unfinished.

The preceding [scripted item transfers](docs/SCRIPT_ITEM_TRANSFERS.md) pass the TS7
production build for **839 authored files**, all **3,076 Node tests** and 66
focused cases. Original action41 and readable `game.transferItemNamed` use native
first-NAME selection and the shared inventory transaction. Fixed-Key metadata
joins PC grid, weight, identification and checkpoint services; a mandatory
post-Insert21 check proves the actual recipient has no KeyRing. The original shop
walkthrough and rendered inventory workshop pass with zero application errors or
failed requests and stopped hosts. The original world initializes all six
captured Keys; retail dialogue gift execution remains a separate milestone.
All 2,399 converted retail scripts and eight owned modules compile.

The preceding [script and portal delivery](docs/ORIGINAL_PORTAL_ACTIONS.md) retains
native instance headers through dynamic script-slot changes, transactional
rollback, rewind and fresh loading. The source Portal adapter connects PC/NPC
actions and Near permission to one candidate, with scoped party keys and
source-backed fixed key data. The real loader's Visual wrapper metadata is proved
without substituting prototype ART for instance ART. Retail DLG gifts, KeyRing
consumption, broader animation, combat AP and full campaign coverage remain in progress.

The declared Native NPC profile now opens, crosses and automatically closes an
original shop door through the shared animation scheduler. Intermediate frames,
collision state and mid-animation saves are retained. The bounded original-world
replay and client frame test pass; native interruption, Window execution, sound
playback and broader campaign coverage remain ahead. See
[Native Door animation and persistence](docs/ORIGINAL_PORTAL_ACTIONS.md#native-door-animation-and-persistence-2026-11-07).

The earlier campaign/merchant delivery used protocol 12, checkpoint schema 33
and calendar-social-campaign-merchant-items-containers-ground-v47 rules.
Generated NPCs now join saved party, reaction and flag ledgers additively;
AI scheduling reads that shared flag state. [Original campaign state](docs/ORIGINAL_CAMPAIGN.md)
now adds transactional story, quests, rumors, areas, training and quest XP, with
strict source admission and saved reward receipts. The full unchanged Gaylin
dialogue compiles all 191 rows. Training, healing and story service trees run through required transactional host capabilities. Source Barter replies hand off to a private merchant session after the original Gold sweep, identification, inventory checks and arrangement. Buy and Sell use separate one-use server offers for reviewed whole Food, Generic and Written items, with actual Gold, source pricing, native inventory hooks and transactional settlement. Equipment trading, stack splitting and arbitrary campaign trade remain unfinished. Saved, source-approved item identification and explicit NPC Gold-recipient enrollment are implemented.
The current original-data witness follows Gaylin's unchanged Talk/Barter route,
buys the retained wine for an independently calculated 24 Gold, then sells that
same object for 5. The PC retains 381 Gold, the merchant 1,162 and stock 27 items.
Exact allocation, native inventory checks, privacy, replay, full checkpoint
rewind and separate-process fresh restoration pass. The native 42-prototype
buyer list is byte-backed, including 12 exact shared recipe references and 30
source-only records. Positive native quotes may be clamped to 0 by merchant
cash; such a sale transfers and identifies the item without Gold/reaction hooks.
The latest Electron witness starts from a labelled outdoor checkpoint, opens
the original shop door through the real client, walks into the interior and
uncovers its roof. Original Talk/Barter, buying for 24 Gold and selling for 5,
private TCP owner/observer
checks and ordinary UI Save/Load pass with normal AI ticks. Gaylin's complete
source sprite and three actual scene colors match before and after load; the
same NPC instance remains visible. Fixes preserve the speaker selector after
same-map reload and prevent an older public command from invalidating a pending
Talk before its fresh reply. See [ordinary shop entry](docs/ORIGINAL_SHOP_ENTRY.md).
The historical shop-entry build covered 819 authored files, 2,399 original scripts
and eight owned modules, with all 69 related dialogue/travel/restore tests passing.
The preceding merchant-sale baseline passed 2,897 Node tests, 130 rendered
Electron cases / 1,149 assertions and the native inventory workshop. Those full
suites were not rerun for those earlier client fixes. That native run recorded no
application errors or failed requests and a stopped child host, using renderer
evaluation (`nativeInput:false`). A walk from the original spawn, general
scripted-door parity and Wine parity remain unfinished. See
[selling and current verification](docs/DEVELOPMENT.md#original-merchant-selling)
and [source semantics](docs/ORIGINAL_MERCHANT_SALE.md).
The historical protocol10/rules-v40 purchase receipt passed 2,843 Node tests,
126 rendered cases and the native inventory workshop; its original evidence
remains preserved separately.
The historical protocol9/rules-v39 baseline passed natural NPC birth, distant
AI callbacks, retained restoration, strict TS7 builds and regression checks.
Original Gold recreation now retains source terrain identity and native Wading
flags through restore/replay. Bounded sector terrain loading and the native
inventory-repair kernel support merchant integration. That historical baseline passed all 2,802 Node
tests, the strict TS7 production build and 122 rendered Electron tests. A fresh
source world reopened Gaylin's shop, retained its lease through six idle NPC callbacks,
and dispatched the saved restock against 47 independent original RNG draws; see
[merchant integration and verification boundaries](docs/ORIGINAL_MERCHANT_OPEN.md).
Native generator/Sogg and rendered UI acceptance are recorded separately below. Arbitrary campaign trading and Wine parity remain unfinished; the selected Gaylin interior is covered by the newer shop-entry witness.

The current Electron, Ember and PixiJS toolchain can run the bundled [inventory workshop](examples/inventory-workshop/README.md) without retail assets. Launch it with `npm run start:workshop`. The owned room includes an animated character, a stationary guide, a separate patroller, five crates and three doors, including an editable scripted door.

Inspect the first crate to take or return its token. The second holds a standalone key for the locked door and third crate. Take the key, use the door and retrieve the **Workshop keepsake**. Put the key away and both locks require it again. Take All moves the entire supported set atomically; an unsupported item rejects the whole batch.

Pick up the **Workshop pebble** at `(4, 7)` through its artwork or the Ground items panel. A second stone at `(5, 7)` uses the same artwork; the panel identifies each separately. Drop both on a clear tile and use pickup/redrop to change their insertion order, then save and reload. Talk to the **Workshop guide** at `(9, 8)`, accept **A closer look**, and show the first carried pebble. Completion preserves it and grants **2,100 XP**, reaching **level 2** and granting one more Character Point.

The actor starts with five points. In **Character**, increase any of the eight base attributes for one point per increment, up to 20. Spend the five starting points, finish the quest and spend its new point. Attributes, journal and progression survive checkpoints. The folded derived preview shows the neutral profile's calculated values, and carrying capacity is enforced for this profile. [Skill-rank purchases](docs/CHARACTER_SKILLS.md) require an explicit module profile, supplied by the Combat workshop. Retail combat coverage, movement speed, spell/technological-discipline purchases, training benefits and stacks remain unfinished.

The new armory at `(2, 3)` holds a sword, a two-handed axe, leather armor and a shield. Take them, then equip, replace or unequip from **Your inventory**. **Draw weapons** changes the character's Stand/Walk appearance. The server computes armor class and the original low-Strength weapon penalty; low Strength permits equipping. Loadouts and stance survive checkpoints. See [equipment](docs/EQUIPMENT.md) for the authored profile and remaining retail rules.

The separate [Combat workshop](examples/combat-workshop/README.md) runs with `npm run start:combat`. Equip the armory gear, draw a weapon, approach the opponent and attack from the Combat panel. The server resolves hits, Dodge, HP/fatigue, critical chances, recovery and once-only encounter XP; the hybrid AI pursues and strikes through the same service. Pause and checkpoints preserve pending attacks and RNG. Original formulas are combined with an explicitly owned critical-outcome profile; see [combat coverage and gaps](docs/COMBAT.md).

The [Travel workshop](examples/travel-workshop/README.md) runs with `npm run start:travel`. It connects camp and expedition in the same server/client session, retaining real actor/item instances, equipment, quests, combat consequences, timers and each map's AI. Return with the guardian's relic, move it into camp storage or drop it on either map, and restore a checkpoint across maps. Original Scenery Use scripts can stage verified numeric-map teleports, and independently authored MapList/JMP suppliers add source-backed jump tiles. Current checkpoints require schema 61 / rules v83; see [travel coverage and remaining work](docs/TRAVEL.md) and [jump-point scope](docs/ORIGINAL_JUMP_POINTS.md).

The [Character creation workshop](examples/creation-workshop/README.md) runs with `npm run start:creation`. Choose among the original eight races and twelve legal race/gender combinations, name your character, select an owned portrait and allocate up to five starting points. The server validates the build and supplies previews, then uses the accepted character for the same quest, equipment, combat and map-travel loop. Racial/gender effects, reachable attribute caps, name, portrait and purchases survive world checkpoints; six owned body families render the chosen physical identity. Backgrounds, broader starting money/items, spell/technological-discipline purchases, training benefits and original presets remain unfinished. Skill ranks require the [explicit skill profile](docs/CHARACTER_SKILLS.md). See [creation rules and executable evidence](docs/CHARACTER_CREATION.md).

With compatible locally converted data, **Start local map** launches a private headless server and connects the desktop client to **Bates Mansion Lev 2**. The server validates click-to-walk commands against its own converted geometry and advances the controlled actor independently of rendering. Clicking a supported door makes the actor approach and toggle it; server snapshots update its collision and original open/closed artwork. **Save checkpoint** and **Load checkpoint** retain the actor's position and managed door states in one local slot. Supported containers can be approached and inspected using recovered original ownership; contents are sent privately to the controlling player. Floors, collision and objects align; recovered roofs hide above the indoor player, and static lighting uses original masks and ground-sampled character/prop colors while keeping fire effects bright. This small checkpoint is under active development; the original campaign remains unfinished.

Original Sogg can now accompany the player through Shrouded Hills temple stairs.
Waiting or dismissed followers remain on their current map, including after a
fresh server/client load. Transfers preserve instance and inventory identity,
use safe connected arrivals, and roll back together on faults. Protocol 14 and
schema 47 / rules v65 include the complete managed NPC world partition; see
[travel and its remaining limits](docs/TRAVEL.md).

Original SCR files now import into editable, named TypeScript functions through the [scripting SDK and workflow](docs/SCRIPTING.md). The local archive's 2,399 scripts compile with TS7; runtime support remains a bounded kernel. A verified Bates guard heartbeat runs on the server, and a separate owned scripted door exercises veto/default behavior, saved state, idle scheduling and dynamically loaded client messages. Retail-derived TS and symbol catalogs remain private local data.

[Original inventory and barter work](docs/BARTER.md) now includes native icon
footprints, source insertion order and saved Gold grid positions independently
of inventory list indices. Reviewed merchant facts preserve Gaylin's effects
and require a real generator-copy lineage; the hidden seed remains hidden.
An opt-in [`rules/OriginalStartup.json` binding](docs/ORIGINAL_INITIALIZATION.md)
now creates the reviewed Human male/background 0 character's real 400 Gold and
carried suit before fixed ownership is captured. Source-checked templates and
raw ART metadata supply grid/weight facts; only the PC Gold cache is managed.
The immutable schema25 startup marker prevents regrant on load. This path
rejects `Creation.json`; full creation inventory, other backgrounds/tool grants
and Wine purchase parity remain ahead.

Generated copies join the saved social ledgers without replacing source actors
or Sogg. Their reaction memory and NPC flags restore through the same candidate
world registry as their ownership and scripts. Native AI saves its schedule and
reads the live shared flags; inventory maintenance uses the same staged writer.
Prepared copied-dialogue target registration is implemented. Gaylin's full
191-row dialogue uses required transactional training, quest, healing and story
capabilities. Barter hands off to the private merchant session and its reviewed purchase offers.
The [original trade-reaction kernel](docs/ORIGINAL_TRADE_REACTION.md) preserves
source thresholds and arithmetic; ordinary PC buys and sales now use it after
native Gold settlement. Cash-clamped sales of 0 skip both payment and reaction.

An explicit [`rules/OriginalMerchantInventory.json`
binding](docs/ORIGINAL_MERCHANT_OPEN.md) now checks all 28 stock items and seven
copied NPC items against native bytes, complete runtime documents and original
inventory ART. The real authority-world check preserves the locked stock,
1,143-Gold source pile, PC funds and existing ownership; source content stays
private. Named source items now retain native grid, identification and lifecycle
state. Source-profile shop admission, private browse/Close and saved type22
restock dispatch and bounded whole-item buys and sales are implemented. Interior merchant visibility and
Wine/native merchant gameplay parity remain unfinished.

The optional [inventory recipe binding](docs/ORIGINAL_STOCK_REFRESH.md) loads the
46-entry Herbalist recipe, all 39 original item prototypes and decoded ART
footprints. Real authority checks cover shared Gold/item commits, fixed-item
destruction, same/fresh checkpoint restoration and exact-instance rewind/replay.
Native drops preserve overlapping items. Ordinary held transfer now preserves
location and offsets through native removal, hooks and insertion in one script
transaction. Source-backed stock insertion uses the Container's 960-cell ART
grid and accepts real Gold without a critter cache. The source-5 generator now
connects ordered reset, original RNG rolls, item/Gold creation and stock
insertion in one authoritative transaction. Its real-data witness matches all
47 independent draws, preserves private stock and replays exactly after rewind.
Native Food, Generic, Written and Gold replicas receive public Base/Visual
templates and audience-specific ground state; private inventory identities and
poses are withheld. Saved type22 restock events now dispatch through the exact
source census, reviewed native vicinity geometry and an explicit server-owned
interest policy. A real Linux Electron check verifies all four
item types against original ART pixels, checkpoint offsets, hidden/destroyed
states, observer privacy and sprite cleanup. The new private shop panel displays
ordered stock, merchant Gold, PC Gold and prices only for server-offered items,
then closes to the world. A separate private PC list supplies Sell controls,
including offers of 0. Both actions send opaque tokens rather than client prices.
Native funds preflight precedes goods; ordinary whole-item buying retains the
captured offer price through hooks and settlement, with fresh worth used for
reaction. Same-draft Haggle/reaction changes affect the next offers. Faults roll back the draft;
a legitimate transfer veto retains permitted hook effects without payment.
An uncertain reply clears private offers without retrying. A snapshot failure
after commit retires the lease and reports the completed purchase, so the client
refreshes inventory and talks again. Broader goods, nonempty native BuyObject
scripts and Wine gameplay parity remain unfinished.

Source opt-ins now bind the [module calendar](docs/ORIGINAL_GENERATORS.md#saved-module-calendar)
to the original 1885/3 p.m. origin and the single saved game clock. Schema 46 /
rules v64 retain its native day/millisecond pair atomically with world and item state.
The expanded private map separately binds installed VFS metadata and archive-editor
MOB provenance; 13 reviewed recipe owners preserve their original stock/flags
without executing recipes or granting transfers. [Archive/loose overlays](docs/INVENTORY_RECOVERY.md#current-source-admission-and-overlays)
share deterministic discovery and load behavior. A [bounded native NPC AI path](docs/ORIGINAL_GENERATORS.md#bounded-native-npc-ai)
now stages real heartbeat/flag/RNG/deadline changes and resets retained future
copies on rewind. Strict source/world guards reject unsupported physical changes.
The earlier source headless witness passed natural birth, distant recurrence,
pause and retained same/fresh-host restoration. The separate earlier near-route
witness is partial; [verification scope](docs/ORIGINAL_GENERATORS.md#current-verification-scope)
records its harness failure. The reviewed opt-in now passes native pause,
restoration and privacy checks; arbitrary trading, interior merchant visibility
and Wine/native merchant gameplay parity remain unfinished.

The [original dialogue and party foundations](docs/ORIGINAL_DIALOGUE_AND_PARTY.md)
now support a bounded [live Sogg conversation](docs/DIALOGUE_QUESTS.md#original-sogg-conversation)
with privately imported source SCR 1644, override 2102 and original DLG/MES text.
The source PC starts at Charisma 8; after Sogg refuses, an ordinary Character
Point purchase raises it to 9 and enables the original recruitment reply.
Wait, Unwait, dismissal and rejoining update authoritative membership, reaction
memory and the same NPC's source Follow behavior. Owner-only replies and Close
commit through the script transaction; idle wait expiry uses the saved clock.
An actual-source headless witness covers recruitment, walking and same/fresh-host
restoration with accelerated approaches and time. Native Linux acceptance also
passes, including rendered source walking and private dialogue. The complete
1,655-test regression suite, 116 UI cases and production build pass; focused
follow-up tests cover mixed-owner sessions and expired Close capabilities.
Checkpoint restoration now places the player and opted-in NPCs atomically,
preserving sector membership even when both restore across the same boundary
and allowing validated nonblocking corpses; see [placement and transfer groundwork](docs/TRAVEL.md#atomic-placement-and-follower-transfer-groundwork).
Original [Follow, Spread Out and Stay Close](docs/ORIGINAL_FOLLOWERS.md) now use
explicit source scheduling and recovered Walk/Run frame motion. Pending goals,
paths, frame deadlines and sub-tile offsets survive schema47/rules v65 checkpoints.
Broader barter, the NPC sheet, follower combat, legitimate wine acquisition and its full
playable dialogue route remain unfinished. Bounded scripted item destruction
now has a verified [lifecycle implementation](docs/ITEM_LIFECYCLE.md).

The [original-region pipeline](docs/ORIGINAL_REGIONS.md) stages real Shrouded
Hills and Panarii temple sectors from original PRP/SEC/MOB/PRO records, retaining
ownership and script attachments. The private live-Sogg candidate adds the
actual adjacent sector so the source NPC has a legal first movement step.
Exact source artwork replaces legacy path guesses, and inventory-only loading
retains held items outside loaded terrain. The preceding region delivery checks
the original temple Use-script round trip and same/fresh-host ownership restore.
Complete campaign simulation remains unfinished; generated retail content stays private.

The first [hybrid NPC AI slice](docs/AI.md) uses Utility selection and small
behavior trees for the owned patroller's return-to-post, patrol and waits.
The server owns its movement, collision, cancellation and saved task progress.
Protocol 14 and checkpoint schema 47 / rules v65 include opted-in NPC state.
The same pre-owned patroller now accepts private owner-only Follow, Wait and
Patrol orders, with saved order/spacing behavior. Companion validation passes automated and native Linux checks.
The bounded original Sogg recruitment and source-motion slice uses AI state v6; full follower
behavior, retail combat and original AI fidelity remain ahead.
[AI research](docs/AI_RESEARCH.md) explains the choice.

With the reviewed private waypoint catalog installed, the two original Bates
guards now patrol their recovered routes, including blocked waypoint tiles
with a three-tile arrival radius. Their original heartbeat still controls
permission and house-purchase removal. See [original patrols](docs/AI.md#reviewed-original-waypoint-patrols).
Full original agendas, faction hostility and retail combat coverage remain unfinished.

The separate [Perception workshop](examples/perception-workshop/README.md) adds
owned tile line of sight, wall/closed-door occlusion and remembered-position
investigation after sight is lost. Run `npm run start:perception` without retail
assets. The sentinel can search and return without reading an unseen player's
new position. Automated tests and native Linux checks pass; original
Perception, stealth and hostility remain unfinished.

The sentinel now accepts owner-only Follow/Wait/Patrol orders and can open
supported ordinary doors when its authored AI packet permits it. Unlock and
Use hooks execute with NPC identities and transactional rollback. Current
checkpoints use schema 61 / rules v83. The preceding NPC door delivery passed
automated and native Linux checks; see [NPC door traversal](docs/AI.md#npc-door-traversal).

| Area | Present in the source | Work remaining |
| --- | --- | --- |
| Application and rendering | Nine Bates Mansion sectors, 386 map entities and a controlled actor; source-backed roof FILL/FADE, static mask lighting and opted-in horizontal wall fading | Remaining roof/wall modes, native buffered lighting/shadows, other maps and full visual fidelity. |
| User interface | Character, inventory, dialogue, map and other window code | Connect and test each interface against complete gameplay behavior. |
| Assets | Conversion code, loaders and a reproducible owned workshop with generated artwork | Restore a documented, complete conversion pipeline and validate its output against original game data. |
| Gameplay | Server-owned movement, pause/resume, door use, private inventory transfers, matching-key access, authored ground pickup/drop, the owned guide quest and bounded original Sogg dialogue/recruitment, persistent journal and social state, atomic XP/level rewards, eight base-attribute purchases and neutral derived previews; opt-in patrol/return AI, private owned-companion orders, same-instance Sogg Follow/Wait, owned perception/investigation, mundane melee, eight-race character creation and checkpoints for supported states | Original movement costs, complete lock rules, full original NPC AI, nested follower travel and unconscious transfer, remaining combat systems, complete original dialogue/quests/script coverage, backgrounds/presets and broader starting inventory, spell/technological-discipline purchases and training benefits, derived gameplay effects, equipment/stack/weight rules and complete campaign persistence. |
| Networking and tools | Versioned loopback commands/snapshots, actor ownership, replay rejection, read-only observers, an Electron-owned headless child and atomic local checkpoint storage | Multiple controlled players, campaign co-op, public hosting, complete lifecycle/platform validation and authoring workflows. |

Real Gold now uses inventory objects, cached character references and saved
quantities/births inside authoritative script transactions. The
[owned currency workshop](examples/economy-workshop/README.md), launched with
`npm run start:economy`, exercises grants, transfers, full-pile spending and
checkpoint restoration. [Barter pricing and settlement](docs/BARTER.md) have
source-backed kernels and a reviewed native inventory-grid service. The live
default-PC startup and private merchant opening, closing and bounded whole-item
purchases and sales are implemented; broader original dialogue and trading remain unfinished. Current checkpoints require
schema 61 / rules v83. [Original generator integration](docs/ORIGINAL_GENERATORS.md)
includes a strict source opt-in, authoritative eight-object birth transactions,
retained save/rewind identities and protocol 14 client replicas. The reviewed
private opt-in passed bounded headless and native acceptance in the preceding
generated-social delivery (schema 25 / rules v31).
Installed VFS metadata now has explicit provenance; unsupported native branches
must fault rather than simulate a completed merchant.

[Native Gold ground transfers](docs/GOLD_GROUND.md) now have authoritative
partial/whole-drop and merge services, source junk-pile grids, saved decay and
private client controls. The selected editor-map module authenticates actual
startup placements under an explicit modern policy; retail-map Drop, Pickup,
merge, junk-pile interactions, and same/fresh-server checkpoint restoration pass.
The native Electron amount/Drop/Ground Pickup loop also passes with the actual
coin sprite and private quantities. Mixed-pile maintenance now removes a lone
survivor, invokes the pile's Destroy script and runs the full native redrop path,
including reinsertion into a pile whose Destroy script vetoes removal. Source
checks, script effects, spatial changes and timers share the outer transaction.
The campaign delivery's strict production build checks **735 authored TS7 files**,
**2,399 original scripts** and **eight owned modules**. Its real-source headless
check passes quest XP, rollback, seven invalid-checkpoint cases, same/fresh-host
restore and an owned idle timer on the original world. All 343 runtime inputs
and 18,390 fixture files remain unchanged. This check uses the trusted campaign
facade and an owned diagnostic callback; it does not establish a playable retail
quest route or Wine parity. All **2,288 Node tests** pass in the campaign delivery.
All **118 rendered UI cases / 1,017 assertions** pass with no application or request errors.
The earlier headless receipt matches **341 source inputs**, preserves all 18,380
private fixture files and verifies the real 400 Gold/carried-suit startup, natural
birth, distant recurrence, pause and retained same/fresh-host restoration.

The earlier native acceptance passed **95 inputs**, **829 observer snapshots**, four
restores and exact moving/waiting/dismissed AI/calendar/social restoration, with no
application, asset-request or privacy errors and a stopped child host. All 166
observed commands resolve; load acknowledgements take **1.63–1.68 seconds**.
Linear metadata preflights preserve guards and improve the separately profiled
source restore from about 10.6 to 1.7 seconds without changing client timeouts.
The exact source atlas attaches, and the roof correctly hides the NPC from the
outdoor player. A visible interior frame awaits ordinary entry; arbitrary campaign
merchant services and original Wine parity remain unfinished. These
earlier receipts do not certify the new trading path.

## Direction

The latest [portal/script work](docs/ORIGINAL_PORTAL_ACTIONS.md) adds editable
`changeScript`/original opcode99, lazy source-backed event slots and native
nested-call header behavior, including rollback and same/fresh checkpoint
restoration. Opening/closing and permission now run through shared source
player/NPC actions, with same-draft party/inventory and fixed-key source guards. The latest [scripted item gifts](docs/SCRIPT_ITEM_TRANSFERS.md) add original opcode41
and readable `game.transferItemNamed`, with native first-NAME selection, shared
inventory transactions and opt-in fixed-Key lifecycle metadata. That scripted-gift
delivery used rules v45 and protocol11/schema31; KeyRing consumption and broader gift
routes remain unfinished.

The renewed design is an **MMORPG-oriented, server-authoritative engine**. The first singleplayer foundation starts a local server and connects the normal client through a versioned protocol. Co-op and dedicated hosting will extend that same boundary. Private campaign co-op comes first; persistent community worlds and higher populations follow measured results. Windows, Linux and macOS clients, supported headless hosting and versioned mod APIs are targets.

Read the [game pitch](docs/GAME_PITCH.md) and [feature roadmap](docs/FEATURE_ROADMAP.md) for the roleplaying promise, 47 feature families, current gaps and acceptance milestones. The local server controls one actor's movement and narrow door and inventory interactions. Take, Take All and Put require fresh private inspection, supported whole Generic/standalone Key behavior and explicitly known actor ownership. [Key-authorized doors and containers](docs/KEYS.md) check actual possession before approach and on arrival; container inspection and each transfer check again. Access preserves the key and lock flag. Key access requires an explicit authored support declaration because the historical converter discarded original script references. Original Bates locks and unknown actor inventory remain intact.

[Scripted item destruction](docs/ITEM_LIFECYCLE.md) adds transactional Destroy/RemoveItem hooks, stable saved tombstones and an owned workshop recycler. Source wine is verified through a bounded kernel witness; its normal acquisition/dialogue route remains unfinished.

[Original barter foundations](docs/BARTER.md) now implement verified pricing,
ordered whole-item transfers, draft-scoped gold settlement and reviewed native
grid insertion. Real Gold allocation, persistence and the bounded default-PC
[startup binding](docs/ORIGINAL_INITIALIZATION.md) are implemented. Broader
creation profiles and private merchant sessions remain under development.

Current schema 66 / rules v92 / protocol 24 checkpoints store position, managed door poses, verified ownership, supported ground placement, authored quest status and consistent character progression, including inventory gaps and a key-opened door after the key is put away. They also include opted-in NPC poses/tasks, script state, RNG, logical timers, the original social party/reaction/flag ledger, an immutable opt-in `originalStartup` marker, the module calendar and the original campaign ledger. The declared speech profile also persists active/completed goal53 frames, canonical rotation and the common animation ledger and physical scratch bank; PC movement must still be centered and idle. The selected opt-in NPC Run profile retains its full continuation image, including active native process and private offset. The declared movement factory stores every actor's Motion/Queue continuation in `originalNpcMovement`, with one shared budget image and actual external cleanup call order; exact roster and Source-generation joins authorize restore. The earlier selected-profile same/fresh Source validation is recorded in [NPC Run checkpoints](docs/ORIGINAL_NPC_RUN_CHECKPOINTS.md). The opt-in `originalNpcAgenda` image adds recurring deadlines, Heartbeat permissions and the physical F3 map cache; its A2/B2/C2 functional checkpoint chain passes under the extended test timeouts described above; production responsiveness remains unfinished. Older schemas and rule versions reject; development-save migrations are not maintained. A fixed reachable-key chain constrains which locked-container contents can move. Complete character statistics, original NPC/campaign simulation and broader calendar agendas still need persistence. A fresh host starts at the development spawn until **Load checkpoint** is selected. The four fixed [original Food potions](docs/POTIONS.md) now use source30282 and saved type25 decay. Lock picking, keyrings, party key sharing, remaining stack families, broader campaign item-script admission and general decay integration remain unfinished. [Ground pickup and dropping](docs/GROUND_ITEMS.md) support declared whole Generic items, including two independently ordered workshop stones; the token, keepsake and key keep their prior rules. [Dialogue and quests](docs/DIALOGUE_QUESTS.md) cover the owned guide and bounded original Sogg slice. [Progression](docs/PROGRESSION.md) uses reviewed XP thresholds and level-up point awards. [Attribute purchases](docs/ATTRIBUTES.md) support declared character profiles; backgrounds, remaining equipment effects, spell/technological-discipline purchases and training benefits, remaining script operations, full rewards and co-op conversation remain ahead. Modern door actions use committed poses; the declared Native NPC profile retains its opening, auto-close and closing frames in Native checkpoint image8. Broader animation, playable co-op and complete campaign saves remain ahead.

The owned neutral-human character now has [server-enforced carrying capacity](docs/WEIGHT.md). An empty Strength-8 actor can carry the 4,000-stone Workshop ballast; taking another stone rejects atomically. A Strength purchase raises capacity to 4,500. Private inventory shows weight and encumbrance; Take, Take All and Pickup enforce the limit, and checkpoints validate it against the saved build. Original encumbrance speed/fatigue effects remain ahead.

**Pause** and **Resume** control the local server, preserving movement midway
through a tile and freezing world artwork while keeping the interface responsive.
A paused session can save or load its checkpoint under the supported profile
conditions. The bound Run continuation profile permits active selected-NPC routes
with centered idle PC motion; see [NPC Run checkpoints](docs/ORIGINAL_NPC_RUN_CHECKPOINTS.md). Pause is
a transient host policy; it is not stored in the checkpoint, and future multiplayer pause rules
remain separate work.

The [reference-game oracle](docs/ORACLE.md) runs a separate local copy of the supplied original under Wine, captures evidence, compares matched screenshots and analyzes executable copies with Ghidra. It also documents conversion of a locally supplied manual into searchable HTML and Markdown. Tools, original content and generated evidence stay in ignored local storage.

## Game data

**The original game's assets are not included.** The bundled workshop needs no original game data. Running original content requires your own copy of Arcanum and locally converted data. This repository does not yet provide a complete, validated process that turns an installation of the original game into a playable OpenArcanum installation.

The `asset-db` directory retains authored TypeScript client GUI definitions; proprietary game archives, converted artwork, music, maps and other retail data are excluded from this source-only repository. The source license does not grant rights to the original game or its assets.

Put compatible converted data in **`local-data/`**, which is ignored by Git, or set `OPENARCANUM_DATA_PATH`. The current scene requires `archives/Bates Mansion Lev 2.zip`, `archives/Prototypes.zip`, `archives/Gfx.zip`, `archives/Gfx-tiles.zip`, GUI images/metadata, MES tables and `16086.json`. Original DAT files cannot be used directly. See [local data and scene controls](docs/DEVELOPMENT.md#local-data-and-optional-integrations) for details.

Historical converted maps lost roof cells and light artwork IDs. A [local recovery helper](docs/DEVELOPMENT.md#recover-roofs-and-static-light-metadata) restores those records from original extracted SEC files without changing the source archives. Recovered data remains private under `local-data/`.

The old converter also omitted container inventory lists and item parents.
[Inventory recovery notes](docs/INVENTORY_RECOVERY.md) document validated original
MOB ownership records, the local recovery tool, private inspection and the narrow
owned transfer/save scenario. General original equipment and complete inventory
rules remain unfinished; the bounded [Source equipment role](docs/ORIGINAL_NPC_EQUIPMENT.md)
has separate permissions and pending integration verification.

[Private item names](docs/ITEM_DISPLAY.md) resolve permitted system descriptions
with identification-aware fallback. The owned token displays as **Workshop token**;
module-specific names, key names and complete examination remain unfinished.

## Repository layout

| Path | Purpose |
| --- | --- |
| `app/` | Ember application, components, templates and UI integration. |
| `ember-electron/` | Electron main/preload, local resource protocols and startup checks. |
| `@openarcanum/agate/` | Local AGate engine package: rendering, entities, resources and supporting systems. |
| `@openarcanum/asset-converter/` | Partial MES/dialogue-message, spell-metadata and rule-table conversion tools. |
| `@openarcanum/asset-db/scripts/` | Authored TypeScript client GUI definitions; builds into ignored `compiled-scripts/`. |
| `docs/` | Pitch, feature roadmap, reference workflow, development notes and history. |
| `scripts/oracle/` | Source-only local Wine/Ghidra bootstrap, reference harness and manual conversion. |
| `examples/inventory-workshop/` | Owned map, objects, generated artwork and deterministic module generator. |
| `examples/perception-workshop/` | Isolated owned wall/door vision and last-seen investigation scenario. |

The [ART reader, atlas importer and presentation work](docs/ART_IMPORT.md) adds palette-preserving binary decoding, bounded PNG export, declared palette selection, named eye-candy paths and metadata-driven presentation callbacks. Bulk asset migration and full effect/combat behavior remain unfinished.

[Original Critter artwork identities](docs/CRITTER_ARTWORK.md) now support ID-based imports and a guarded repair for 37 male Elf prototype descriptors. Requested art fields remain separate from normalized render fields; gameplay race, modder overrides and the original female Elf fallback are preserved.

[Opaque ART trailer preservation](docs/ART_TRAILERS.md) adds an explicit import option matching the original loader's declared-frame boundary. Extra bytes stay separately preserved and hashed; strict decoding remains the default.

[Original Monster artwork imports](docs/MONSTER_ARTWORK.md) now decode the separate species/armor fields and use private source-name and missing-art tables. The 184-prototype audit separates valid source identities from missing palettes and legacy elemental atlas gaps.

[Elemental artwork recovery](docs/ELEMENTAL_ARTWORK.md) supplies the missing canonical atlases, repairs four AirElemental weapon descriptors and explicitly reproduces the original palette-zero fallback. Sixteen prototype variants are checked through inherited Stand/Walk presentation.

The [original format/header audit](docs/ORIGINAL_FORMATS.md) documents all 40 supplied enums, object and artwork layouts, prototype identities, multiplayer declarations and confirmed converter/runtime gaps.

See [DEVELOPMENT](docs/DEVELOPMENT.md) for development instructions, [HISTORY](docs/HISTORY.md) for the project timeline, [CHANGELOG](CHANGELOG.md) for changes, and [AUTHORS](AUTHORS.md) for credits.

## Development

Use `npm run local -- <command>` for disk-backed scratch instead of the host's
RAM-backed `/tmp`, for example `npm run local -- npm run build` or
`npm run local -- npm test`. The ignored `local-tmp/` folder is separate from
Ember's build `tmp/`; see [temporary-file setup](docs/DEVELOPMENT.md#disk-backed-temporary-files).

Use **Node.js 24.11 or newer in the Node 24 LTS line** and npm 11 or newer. The root lockfile covers the application, AGate and converter npm workspaces; separate installs inside the packages are unnecessary.

```sh
npm ci
npm run typecheck   # strict production checks plus separate fixture checks
npm run build       # check types; build engine, UI, host, converter and GUI
npm start           # rebuild and open Electron
npm run start:workshop # rebuild and run the owned inventory example; no retail assets
npm run start:perception # rebuild and run the isolated owned perception scene
# Or, after building:
npm run start:built

npm test            # engine, converter and local protocol regression tests
npm run test:ui     # QUnit UI tests inside Electron; builds development UI
npm run build       # restore production UI after UI tests
npm run smoke       # hidden Electron startup check; needs a graphical display
npm run smoke:renderer # synthetic atlas/shader pixel checks in Electron/WebGL
npm run smoke:game -- --show # scene, movement, doors, checkpoint save/load, containers and native input
npm run smoke:game -- --show --game-lifecycle # also check session/reload lifecycle
npm run smoke:workshop -- --show --game-lifecycle # owned module, private item inspection and native input
# Or run every validation step in the right order:
npm run check
```

The current stack is TypeScript 7.0.2, Electron 44.7, Ember/Ember CLI 7.3, PixiJS 8.22 and Vite 8.3. Babel remains on version 7 to satisfy the Ember build plugins. The [TypeScript migration notes](docs/DEVELOPMENT.md#typescript) describe strict production checking, deliberately malformed test fixtures, generated runtime output and upstream exceptions. Exact versions are pinned in [package.json](package.json) and [package-lock.json](package-lock.json).

The authority bundle also runs directly in Node without Electron or a display:

```sh
node @openarcanum/agate/dist/authority.cjs --data-path ./local-data \
  --map-id 'Bates Mansion Lev 2' --port 0
```

This development host always binds to `127.0.0.1`; port `0` selects a free port. See [local authority commands and protocol](docs/DEVELOPMENT.md#local-authority-checkpoint) for private session credentials, headless checks and current limitations.

A fresh source checkout can launch the workshop with `npm run start:workshop`; its checkpoint lives in ignored `local-data/saves/inventory-workshop.json`. Normal `npm start` selects the original-content scene and shows its data requirements when assets are missing. Set `OPENARCANUM_DATA_PATH` or edit `config.json` for that scene. Runtime paths resolve against the project directory, and the included GUI scripts use their own configured path. Finding the expected files does not establish that their contents are valid or that the campaign is playable.

See [DEVELOPMENT](docs/DEVELOPMENT.md) for setup, tests, known gameplay gaps and Electron compatibility mode, and [DEPENDENCIES](docs/DEPENDENCIES.md) for the upgrade decisions and remaining upstream advisories. The optional historical YouTube integration reads environment credentials; see `.env.example`.

The [first alpha plan](docs/FIRST_ALPHA.md) tracks current campaign progress and the gates for a reproducible, responsive single-player release.

## History and archival links

The project began with an Object Pascal / DirectDraw prototype in late 2008, followed by C++ / Qt / Lua / OpenGL work in 2009. Development resumed in 2017; the JavaScript rewrite was publicly described in January 2018. The [author's retrospective](https://forums.arcanumclub.org/topic/11952-the-openarcanum-continues-after-5-year-break/) documents the earlier stages and related ArcanumAlive projects.

### Articles and development posts

| Date | Article |
| --- | --- |
| 2010-10-14 | [A few interesting things — Free Gamer](https://freegamer.blogspot.com/2010/10/few-interesting-things.html?m=0): independent coverage of ArcanumAlive / OpenArcanum and its Linux port. |
| 2011-05-14 | [Arcanum Co-Op, Engine Conversions, and more! — GOG](https://www.gog.com/forum/arcanum_of_steamworks_and_magick_obscura/arcanum_co_op_engine_conversions_and_more/page1): contemporary community overview. |
| 2017-07-14 | [The OpenArcanum continues after 5 year break — Arcanum Club](https://forums.arcanumclub.org/topic/11952-the-openarcanum-continues-after-5-year-break/): author retrospective and return to development. |
| 2018-01-29 | [OpenArcanum Project - This year! — Terra-Arcanum](https://terra-arcanum.com/forums/threads/openarcanum-project-this-year.23213/): JavaScript rewrite announcement, updated February 4. |
| 2018-11-21 | [OpenArcanum - A new UI on the way — Arcanum Club](https://forums.arcanumclub.org/topic/12031-openarcanum-a-new-ui-on-the-way/): second UI iteration. |

### Historical demos

| Date / date basis | Video |
| --- | --- |
| 2009-06-12, title | [ArcanumAlive Preview - 12.6.2009](https://www.youtube.com/watch?v=40OmKwXGO28) |
| July 2009, author timeline | [MultiArcanum - Preview video 1](https://www.youtube.com/watch?v=HTpTD2GOHUM) — related multiplayer campaign work. |
| 2009-11-29, title | [OpenArcanum - Preview 29.11.2009](https://www.youtube.com/watch?v=Vw9Pwz13QjA) |
| August 2012, author timeline | [Arcanum Multiplayer - Testing new features of MatchMaker2](https://www.youtube.com/watch?v=p_jJqyIzcUA) — related multiplayer tooling. |
| 2018-02-02, YouTube metadata | [OpenArcanum - Web UI tech preview](https://www.youtube.com/watch?v=JR0XN1dRaoU) |
| 2018-11-14, YouTube metadata | [OpenArcanum - UI v2 Preview](https://www.youtube.com/watch?v=y4hRS9s3w1Q) |

The early video links and titles come from the author's retrospective; their upload dates were not independently verified. The 2018 titles, dates and ArcanumAlive uploader name were verified through indexed YouTube metadata. Playback was not checked during the October 2026 documentation review.

### Archival fundraising and websites

The following pages are historical references, not a current fundraising announcement:

- [FundRazr: OpenArcanum - A steampunk RPG game revival](https://fundrazr.com/campaigns/21KG59), credited to Libor Gabriel Max, with a [February 12, 2018 development update](https://fundrazr.com/stories/aDCXb8).
- [Gabriel Max's OpenArcanum Patreon page](https://www.patreon.com/gabriel_max/about), historically linked as [patreon.com/libor_max](https://www.patreon.com/libor_max).
- An Indiegogo campaign was linked in the [January 2018 announcement](https://terra-arcanum.com/forums/threads/openarcanum-project-this-year.23213/); its full destination has not been recovered.
- [ArcanumAlive website](http://arcanum.game-alive.com/), [original development forum](http://arcanum.game-alive.com/forums/viewforum.php?f=19), [Facebook page](https://www.facebook.com/ArcanumAlive/) and related [restoration of Sierra's Arcanum website](http://arcanum1.game-alive.com/).

Some historical pages may require a browser challenge or be inaccessible. Old feature targets and delivery estimates describe their time of publication.

## License and credits

Project-authored source is available under the **GNU General Public License, version 3 or any later version** (`GPL-3.0-or-later`); see [LICENSE](LICENSE). Third-party components retain their own licenses and notices; see [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md).

OpenArcanum was created by Gabriel Max, historically posting as Crypton within ArcanumAlive. Additional contributors and upstream acknowledgments are listed in [AUTHORS](AUTHORS.md). *Arcanum: Of Steamworks and Magick Obscura* and its original content belong to their respective owners.
