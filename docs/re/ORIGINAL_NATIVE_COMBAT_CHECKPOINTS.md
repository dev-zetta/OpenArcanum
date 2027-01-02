# Original native combat checkpoint data

`OriginalNativeCombatCheckpoint.ts` defines the version 18 native combat image.
`snapshotAuthorityOriginalNativeCombat(world, native, projectileBirths)` captures
it from the actual paired Source owners at a committed transaction boundary.
`readOriginalNativeCombatCheckpoint(input)` validates and detaches an image.

This includes capture, projectile body restoration, native actor restoration
and coordinated attack/fidget/projectile/damage restoration through one scheduler,
native PC artwork/motion restoration and native damage overlay restoration for
active-combat save/load. The existing World restore parent now composes these
owners with its spell/backend bindings and one common scheduler. Public
checkpoints use schema73, Native18, protocol37 and rules128. The explicit native startup profile supports paused
attack, moving/retired projectile, fidget, damage, player-death and retained PC
action checkpoints with declared Source actors. The same owner also supports
[local-location movement](ORIGINAL_NATIVE_LOCAL_MOVEMENT.md), including active
turn53/walk5 and completed public save/load. Other unlisted native lanes and simultaneous NPC motion
remain refused. Older checkpoint schemas are incompatible.
A successful parse does not grant an
allocation, an executable reference, a scheduler key or a Source writer.

Native18 adds retained PC item-use/approach/Vault state and its exact physical
motion image to the same restoration generation. Numeric saved cells become
new common keys only inside the genuine World reservation; every retained
operand resolves through the actual candidate Reference allocation and Manager
lease. CurrentAid receives Vault provenance from that restored Motion/common
pair. A saved word or pose does not manufacture this binding. See
[active PC motion verification](ORIGINAL_VAULTING.md#active-approach-and-vault-saves-2026-11-12)
for the three original-data boundaries, public pause/resume, applied rollback
and remaining coverage. Ordinary public route movement still requires a
centered idle checkpoint. Historical sections below retain their original
version numbers and verification scope.

## Starting-clothing placement policy (Rules101)

The server rules identity now ends in
`source-locks-starting-clothing-native-placement-v101`. World schema70, Native
image12 and protocol26 are unchanged. Earlier rule identities are incompatible;
there is no old-save migration.

The actual accepted, unworn starting-clothing allocation now has a genuine
native Ownership placement record. Saved parent/grid, logical location, pixel
offset and placement flags are validated and restored through that existing
native item format. The startup allocation remains the original entity on a
fresh-server load; a matching prototype or copied source record cannot replace
its initializer-owned lineage. Immutable template fields and component identity
remain checked separately.

This permits the admitted clothing to be held, loose on the ground or inside a
genuine pile, including an older-save rewind that retires a future pile. The
loader authenticates the startup source independently from the NPC/item-birth
universe. Worn clothing, arbitrary Armor and stock sales remain outside this
policy. PC death/corpse saves retain their existing Native12 semantics; complete
corpse24 destruction is still unimplemented.

## Blood bodies, goal0 and decay timers (Native11)

`OriginalBloodCheckpoint.ts` defines a separate version 1 body image. It carries
the content identity, allocator and identity reservation floor, canonical birth
declarations, logical locations, pixel offsets, instance flags and current AIDs.
It contains no ECS components, callbacks, allocation tokens or scheduler keys.
The parser rejects accessors, proxies, sparse arrays, duplicate identities,
unexpected fields and values outside the bounded numeric/string domains.

`snapshotAuthorityBloodBodies` captures committed state from the genuine blood
owner. `stageAuthorityBloodBirthRestore` reconstructs missing Scenery through
the real Manager and the captured PRO/MES/ART catalog. Existing allocations must
match their complete immutable birth declaration. Logical tiles cannot change;
only the admitted native frame may vary within the original AID. Flags must
match the actual source and birth terrain, optionally adding `Destroyed`.
Destroyed tombstones remain declared bodies, separate from omitted future
allocations, whose lineage becomes inactive.

The prepared restore has separate metadata and physical participants. The
actual common registration must install before metadata, and metadata before
body writes. Physical undo restores the exact original descriptors before
metadata and registration rewind. A failed rewind retains the barrier until
genuine undo succeeds. Fresh births cannot reuse retired IDs, including after
a cold load or a later rewind. Terminal handles retain weak owner links and
detached DATA, allowing pooled worlds to be collected.

Reference-universe capture and light seeds now accept the blood owner's exact
restore lineage and registration candidate. Copied tokens, foreign worlds and
substitute registries cannot admit allocations. Publication releases the
temporary restore context. This covers the allocating and unchanged-registry
capture paths, reference restoration/retirement and immutable light-source
provenance; it does not synthesize current Ground or render state from a seed.

Native11/schema69 now save and restore blood with the public native checkpoint
profile. Each body has a separate payload with its immutable constructor DATA,
five historical notification operands, current goal0 continuation and every
actual two-day decay request. Active goals must own their exact common cell;
ended or destroyed goals have no live scheduler allocation. The complete body,
payload, Reference and scheduler censuses must agree. Missing, extra or changed
timers fail validation, including timers removed by an unrelated script.

Historical notification recovery uses the body's authenticated birth ID. It
never replaces saved operands with the Destroyed ObjectID sentinel or writes to
the live current-ID/cache state. Fresh loads join genuine blood allocations with
References, Ground, terrain, light/render state and the pending registry accepted
by AI. Scenery gains no NPC brain or behavior capability. Restore preparation,
installation and publication share the existing reversible World transaction.

Duplicate requests stay distinct. Due callbacks for one body share its pending
43CCA0 destruction tape: the next callback sees the pending Destroyed flag and
cannot repeat destruction hooks or light removal. The clock transaction also
joins the genuine overlay-word participant. Timers whose body was destroyed
earlier consume only their private request ledger, through the scheduler's exact
synchronous discarded-event capability; that capability cannot execute a normal
host event or be replayed by a copied event, foreign engine or later draft.

Full original-data checks cover retained and fresh active/ended restoration,
loading an earlier active blood state, animation while idle, pause, a fault after
the complete restore, the actual type24 destruction callback with duplicate
requests, and fresh restoration of the resulting destroyed tombstone. The decay
boundary uses an explicitly owned near-deadline checkpoint with coherent Script,
Resource, Calendar and AI clocks; it does not claim two days of played simulation.
The four retail blood frames remain driven by the actual admitted ART catalog.
Focused tests also exercise malformed payloads/queues, birth-ID recovery, AI
registry ownership, discarded-event authority and undo. These checks do not
certify client pixel parity or general campaign completion.

Native12 adds player-death restoration as described below. Several blood bodies
changing presentation in one clock transaction still reach the
explicit single-body composition boundary. The separate pre-birth generator
rewind now resumes after comparing flag names as native bit sets; see
[generator replay](ORIGINAL_GENERATORS.md#flag-comparison-and-replay-after-an-earlier-save).
Unsupported states are not accepted by dropping objects or events. Older schemas
and Native9/10/11 images are incompatible and are not migrated.

## PC death capture and restoration (Native12)

`OriginalPcDeathCheckpoint.ts` defines a separate version 1 death image.
`snapshotAuthorityOriginalPcDeath(world, native)` captures it from the actual
paired World, Native runtime, Resource damage coordinator, current-AID owner,
References, scheduler and Calendar. The image contains detached data only:
lethal HP damage and its sequence, the completed or vetoed Dying result,
current artwork and its revision, whether the death word has been bound,
whether Flat/NoBlock were applied, and the registered death31 payload.

The payload preserves the initial constructor DWORDs, all five sparse historical
notification writes, the initial deadline and the current numeric continuation.
The original initialized ART operand remains `0xffffffff`; the selected death
ART belongs to the runner's separate `frameAid`. An ended goal has no live common
cell even though its current artwork retains death provenance. The parser
rejects mismatched operands, invented stack words or notification bytes,
inconsistent body/goal state, accessors, proxies and unbounded input. Parsed
DATA cannot satisfy the private constructor's initialization check or install a
scheduler allocation, Resource death writer or current-AID binding.

The snapshot uses the Script clock. Resources retain the clock of their last
resource update and need not advance on an animation-only frame. Read-only
capture verifies the private Resource result and sequence directly, without
calling replaceable instance `snapshot` or `validateCurrent` methods.

`validateOriginalPcDeathDecayQueue` checks the one-day type24 request against
the actual Calendar at `dueMs - 86400000`, including the recorded death second.
Calendar game seconds and elapsed simulation seconds are distinct. The same
check now runs when a gameplay transaction finalizes. A Dying veto has no
default timer. The original `critter_flags2 & 0x40` branch may complete death
without scheduling decay; that absence stays explicit rather than becoming a
fabricated request. A future restore must still validate the actual actor flags.

Owned tests replay all four supported death animations from serialized images
at every native callback/control boundary and check exact final effects.
The original-data check in `2026-11-09-pc-death4644.json` loaded 3,420 entities,
reached a natural lethal NPC melee hit and captured 168 committed death images
through preselection, active animation, cleanup and the ended corpse. Capture
left Resources, Script state, References, Ground, lights, render state and motion
unchanged. Lethal-hit rollback/retry, Dying veto capture, rejection of missing or
duplicate timers and teardown passed with zero diagnostics. Replacing the
Resource instance's public observation methods did not affect private capture.
The run used a 512 MiB heap and peaked at about 643 MiB process RSS under the
existing full-scene data limit; it provides no GPU pixel comparison evidence.

Native12 embeds this image as required nullable `pcDeath`. It joins the complete
Reference and scheduler census, validates the current-AID revision and exclusive
PC animation provenance, and preserves in-flight continuations and physical
frame intervals. The first common allocation has serial zero; slot generations
remain positive. An ended corpse uses a fresh private artwork binding without
allocating a fictitious death scheduler slot.

Resource restoration is authorized by a private synchronous Server request
holding the actual World/Native/Resource/player tuple, parsed death image,
resource document, clock and character candidate. The defining World reader
authenticates that tuple and its bound damage coordinator before reading DATA.
Resources check the exact damage and health sequence, reconstruct the private
death result, and stage it with the canonical life projection in the existing
transaction. A load creates a new Resource epoch; transient lethal-writer
fingerprints are derived from that restored state. Naked dead Resource snapshots,
copied requests, foreign worlds and method shadows grant no restore permission.

The Source restore reservation connects the death payload to actual candidate
allocations and recaptures all five historical notification operands. Current-AID
and idle motion restoration consume that same reservation. A dead PC's shared
animation clock uses a read-only stationary check and its genuine completed
Dying result. Walking and other motion writers keep their conscious-only checks;
death no longer stops the production shared clock merely because the PC cannot
walk.

The physical corpse participant derives the player baseline from the genuine
controlled prototype and owns only the Flat/NoBlock delta. It preserves the
separate overlay store's HasOverlays/HasUnderlays flags and authenticates that
owner at capture and publication. Exact allocation, prototype, storage and body
flag checks remain in place. Undo restores the original flag order after the
overlay owner rewinds. Ground, artwork, lights, render state, collision flags and
player placement join the outer Source/Reference transaction.

Rewinding to a living checkpoint can leave later blood allocations in retained
history. Object-terrain persistence now obtains that omitted partition directly
from the genuine blood birth owner and exact restore lineage/registry. It omits
only those actual future births, retaining their canonical birth-terrain state
for rewind. Arbitrary IDs, copied tokens or an owner-shaped object cannot remove
objects from the terrain census. Reloading a later corpse reactivates the same
retained allocation, while allocator identity floors continue preventing reuse.

The real original-data checks include a cold active-death load followed by
production ticks (`2026-11-09-pc-corpse4666.json`), and a cold corpse load,
late-fault rollback, living-save rewind and exact blood reactivation
(`2026-11-09-pc-corpse4670.json`). They preserve the native, Resource, Script,
Reference, Ground and light images and complete teardown without diagnostics.
The complete natural-melee run (`2026-11-09-pc-corpse4674.json`) also verifies
active restore undo/retry, the full death animation, ended restore, living-save
rewind and retained corpse/blood reactivation. Full restore harnesses yield real
event-loop jobs between completed loads, matching separate user commands. A
back-to-back synchronous sequence exhausted the 512 MiB diagnostic heap; the
same sequence passes with those committed-boundary yields and unchanged caps.
These checks establish the selected headless Source profile, not general
NPC death, corpse inventory spill/destruction at type24 expiry or GPU pixel
parity. Public non-Native dead-state saves and unlisted native lanes remain
guarded. World schema 70 and Native image 12 reject older saves; protocol 26 is
unchanged.

## Door instance state and independent Portal cells (Native9)

`portals[]` contains one canonical record per source Door. Each record owns its
current AID, flag deltas, render clear mask and revision, plus a required
`cells[]` census. Each live cell retains a separate scheduler identity, numeric
continuation, initial copied DATA, notifications and goal contribution. Several
cells may share the Door identity, while their physical slots must be distinct.
Missing or duplicated payloads fail the complete scheduler census. A retired
Door has no cells and still requires its genuine Source Reference and lease.

Restore captures the actual Door allocation, recreates each payload against
fresh common keys, and recaptures all five notification operands. The retained
frame artwork remains each cell's initial operand; the Door's current AID is
shared mutable instance state. Neither word substitutes for the other. Older
Native8/world66 layouts are incompatible and are not migrated. See
[Door execution](ORIGINAL_PORTAL_ACTIONS.md) for UseObject38 and transaction
failure handling.

## Declared defender attacks (Native7)

The required `npcAttacks` census separates a declared defender's Attack18
payload from the original attacker's Payload/Native owner. Restoration joins
its exact slot, generation, allocation serial, Source enrollment, operands,
notification records and shared scheduler event. A parsed row grants no writer.
Old Native6 images are rejected; they are not relabelled or migrated.

The current original-data transaction replay commits an incoming projectile hit,
restores it through public save/load, executes target-alive callback429450, then
saves/restores its selected-event control continuation. Damage45 also retains
its actual PC or enrolled NPC actor. The same-frame Attack19 replacement and
running NPC damage overlay now survive public save/load with their genuine
actor/effect ownership. See [impact reactions](ORIGINAL_NPC_IMPACT_REACTION.md)
for the paused-host scope, apply/undo/retry evidence and remaining gameplay gaps.

## Defender ray and range execution

The declared defender now executes original continuation4294A0/4294F0 and range
admission429960. A callback-local World claim admits only the actual selected
Core event, actor/target References and committed physical poses. Editor traces
4ADE00 against maintained Ground loaded-list order, current offsets and original
geometry. It retains consumed row, generation, life, Spell and Portal checks
through the transaction. It grants no Native writer or path-search reservation.

Continuation consumes the actual blocker handle and ignores ray cost. Range
admission consumes both: selected weapon range (minimum1), original signed64
Chebyshev distance, ray cost below26 and a NULL/target blocker. A third-party
blocker still reaches the explicit426500 path-provider boundary. Source field1
is normalized from signed int32 to a DWORD before family2/12/13 animation reads;
the witnessed UniqueNpc defender passes get-up and concealed checks correctly.

A paused-host replay resumes the genuine Native7 defender callback from the
committed original-data hit. Both ray and range commit, apply/undo/retry and
survive public save/load with all13 observed state views equal. Successful range
produces the original control74000013. The replacement and its restore are now
verified as described below.

Strict TS7 passes. Native7, outer65, protocol23 and
script content stay unchanged. This adds no full-frame, outgoing weapon-hit,
client-pixel, performance or new Wine/Ghidra acceptance. The earlier incoming
hit remains HP55->47, fatigue50->48 and XP160->140.

## Defender attack replacement and active damage restoration

The defining World now executes423D10 path reset and44C8F0/44C840 goal
accounting for the retained defender frame. Control74000013 skips root cleanup,
clears the original path/control fields and replaces18 with19 in the same
allocation. The initialized registration DATA remains18; mutable execution
identity becomes19. References, notifications, other frame words and the
selected-event identity survive. The root yields and schedules the original
one-millisecond delay (eight native units).

Each defender allocation has a private active-goal ledger with guarded
subtraction and post-step reconciliation. The currently admitted frames inherit
native byte+70 flags0 and have no flag writer. Their count is reconstructed from
validated retained frames on restore; no new saved field is needed. Native7,
outer65, protocol23 and rulesv91 remain unchanged.

An original-data paused-host replay verifies replacement and original damage45
startup with apply/undo/retry. Four public checkpoints cover the replaced frame,
its scheduled event, the running damage effect and its scheduled76ms frame.
All13 observed state views agree after rollback and save/load. Damage definition8
owns the actual NPC foreground slot0, art word0xED680018 and effect identity.

This exposed two restore defects: Server checked saved effect ownership before
the genuine Native restore generation existed, and the publication fence
hardcoded the player as every damage effect's owner. Ownership is now checked
after candidate References and Native payloads join, and publication uses each
retained cell's actual actor. A saved effect/goal owner mismatch is rejected
without changing any of the13 observed views. Publication faults retain their
underlying cause for diagnostics.

The regression selection includes goal table/replacement/cleanup controls,
checkpoint identity validation, ordered world publication and the existing
Source authority checks. The replay keeps actual clocks and poses and uses
headless muted audio. It proves neither ordinary full-frame combat, a defender
weapon hit, client pixels, nor realtime performance. Defender body/weapon
writers and the remaining path/cleanup callbacks are still required. No new
Wine or Ghidra run was needed; existing primary exports were reused.

## Defender facing and frame48 persistence

The actual selected goal19 callback42C0F0 now executes through the defender's
separate ActorAnimation word owner and its captured eight-direction standing
ART. A callback-local World claim binds the exact draft, actor, selected Core
event and computed word. The writer accepts no caller-selected actor/AID or
Source provider, and reads/writes require the actual World claim before any
supplier access. It does not borrow the original archer's Native writer.

The original43EB30 path redraws even when the direction/AID is unchanged.
ActorAnimation therefore records a real word invalidation for this case; its
receipt reports that operation even when its final word equals the starting
word. The callback writes native frame+48 as animationAid, independently of
frame90/previousWord50, and Native7 preserves that optional operand.

The original-data witness closes the retained pump and uses the genuine
Server Source-frame method with5ms elapsed. Original clock2 accumulates0..4ms
and advances by40 native units on this quantum; Script/Calendar/Pool and the
standard generator, Combat and Utility AI service APIs use their actual clocks.
William Radcliffe already faces the attacker after impact, so this witnesses the equal-AID
case. The next unsupported42B9C0 attack-art selection leaves13 observed state
views unchanged, and public save/load retains the facing word/frame48 exactly.

The timer-disabled diagnostic host is explicitly frozen at the committed
boundary. A normal pause command would advance another frame into the remaining
unsupported callback. This is not normal gameplay or public gameplay-pause
acceptance. No saved clocks, poses or next-operation results are rewritten.
Changed-direction gameplay, attack-art/body/weapon execution, client pixels and
performance remain unverified. No schema/protocol/rules or script-format change
is needed: Native7/outer65/protocol23/rulesv91 and all script modules remain.

## Captured state

| Part                   | Preserved data                                                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native attacker        | Current AID, location, offset, critter/spell words and revision                                                                                                   |
| Native PC presentation | Current AID and revision, exact fidget allocation identity, stationary motion content/location/revision                                                           |
| Attack payload         | Stack frames, optional written operands, control/cleanup continuation, target, retained operand identities, initial flags and active-goal count                   |
| Common scheduler       | Native clock, remainder, MAIN/PENDING queues, selected event, allocation generations, event counters and all 216 physical path/timing banks                       |
| Fidgets                | Current goal state, initial DATA, five notification records and initial deadline                                                                                  |
| Projectiles            | Current and initial goal state, separate initial DATA, notification records, initial deadline and live common cell, when present                                  |
| Projectile bodies      | Birth identity/recipe, logical allocator and identity reservation floor, current location/offset/AID, ordered base flags, combat words and parent weapon identity |
| Damage                 | Goal 45 state, effect identity, content identity and notifications                                                                                                |
| Shared combat words    | World-owned item-trigger source, PC combat flags and headless native audio policy/state                                                                           |

Other checkpoint owners continue to own resources, RNG, inventory/ammunition,
scripts, overlays, physical placement, lights, references and the remaining
animation lanes. The native image alone is not a complete save file.

Initial projectile DATA is distinct from the evolving flight DATA. Native
location pairs are coordinates; the reader does not resolve them as object
handles. Retired projectiles retain their body/history with `cell: null` and a
Destroyed body. They do not regain an old scheduler allocation.

Only written DATA DWORDs and notification bytes are serialized. Unknown native
padding stays absent. Saved bodies contain whitelisted mutable fields rather
than arbitrary ECS component definitions. Restoration reconstructs them from
the verified canonical projectile recipe and ART catalog.

## Validation and ownership

The reader accepts bounded, dense arrays and ordinary enumerable own-DATA
records. It rejects accessors, proxies, executable fields, symbols, nonfinite
numbers, extra schema fields and excessive depth/size. It reuses the numeric
goal and common-scheduler validators. Bounds include two million DATA nodes,
four million string characters, 216 simultaneous cells and 4,096 projectile
births. The object-reference table is one-to-one.

Every native cell must have exactly one matching payload. Slot, generation,
allocation serial, lane, subject and frame interval must agree. An unselected
scheduled goal retains its exact deadline; a selected continuation retains its
event time. Missing objects, mismatched initial/current identities, duplicate
effect IDs and missing current projectile payload/body pairs are rejected. Non-native
scheduler cells remain the responsibility of their existing checkpoint owners.

The live capture authenticates World/Native/Server and projectile-owner bindings
before reading bodies. It refuses preparing, applied-but-unpublished, draining
and restoring combat transactions. It validates actual allocation/reference
membership and closes the owner/revision checks after constructing the image.
An empty projectile ledger must also come from the server's actual private
factory; a second owner bound to the same world is insufficient.
Defining exports bypass public method shadows. Returned images are deeply
frozen, detached JSON data.

## Projectile body restore component

`stageAuthorityProjectileBirthRestore(owner, image)` validates the body image
against the actual owner's catalog, terrain, map and canonical prototype. It
requires an idle ScriptEngine and excludes other birth/restore work. Missing
bodies use actual Manager staged allocations. Their AID presentation comes from
verified ART bytes; saved component definitions are never accepted. A parent
weapon must resolve to a genuine Weapon allocation in the candidate registry.

The resources expose allocations for the common registration. Calling
`resources.prepare(registration)` authenticates that registration and returns:

| Part       | Responsibility                                                                 |
| ---------- | ------------------------------------------------------------------------------ |
| `metadata` | Current/retained birth membership and the saved logical allocator              |
| `physical` | Reversible location, offset, flags, canonical AID and projectile-word writes   |
| `lineage`  | Opaque owner/registration-bound candidate membership for Reference preparation |
| `image`    | Detached validated data                                                        |

Reference-universe capture accepts `projectileRestore: prepared.lineage`. This
exposes the saved active membership and inactive future bodies before changing
the installed world. Cloned, foreign and expired tokens are rejected. Reference
publication drops this temporary view and resumes reading committed membership.

Registration must be installed before metadata, and metadata before physical
writes. Physical changes must be undone before metadata rollback; pooled new
allocations are released after registration rewind. Physical publication precedes
metadata publication. A failed partial field write restores the exact original
property descriptors and objects, then permits metadata undo and a fresh retry.
Apply rechecks the body prefix after preflight. If both a write and its recovery
fail, the physical participant keeps its applied barrier: metadata rollback and
resource discard remain blocked until a genuine full physical undo completes.
These are component ordering requirements, not a complete Source load sequence.

Cold restored projectiles also need their canonical light fields. The light-seed
context accepts `projectileRestore` only with the genuine Reference candidate,
candidate registry and registration. The defining body owner authenticates that
exact registry and allocation before returning its template facts. Seed proofs
retain a weak lineage link; copied tokens and expired scopes cannot authorize a
seed. This does not infer light synchronization from matching prototype numbers.
Publish the derived light participant while its body restore lineage is still
live, before terminal body metadata cleanup.

Future allocations remain retained but inactive and Destroyed after a rewind.
Their old handles/permanent IDs cannot execute through the restored Reference
table. The saved `identityFloor` reserves IDs already published on this world
timeline, including omitted future bodies after a rewind. It survives a save
and load into a fresh world, so later births never reuse those IDs. The saved
logical `nextSequence` is restored, while actual creation also respects that floor.
The floor is an integer from `nextSequence` through 4,097. Restore publication
raises the installed floor; preparation, apply and rollback do not change it,
and loading an older image never lowers it. Version 1 images lack this reservation
and are rejected. The public checkpoint schema is 65. Body images can
therefore contain sequence gaps. This affects engine-generated projectile IDs;
it does not advance script RNG or native animation clocks.

Immutable birth identity compares values and is reconstructed in canonical
field order. Reordering JSON keys cannot change its Reference lineage hash.
Escaping resource/participant handles retain weak owner links and detached data;
terminal cleanup is idempotent and does not keep the pooled world alive.

## Native actor restore component

`prepareAuthorityOriginalAttackNativeRestore(native, generation, image,
placement, motionContent)` reserves the actual paired native actor. It requires
an idle ScriptEngine, a genuine new Resource/Reference restore generation, an
active candidate reference matching the saved Source actor, sealed ART content
for its saved current AID, and a genuine prepared party placement with the exact
before/after coordinates. The World supplies its actual selected restore owners;
the attack target cannot substitute for the separate healer Source role.

The participant restores current AID, critter/spell words, packed location,
screen offset and revision. It refuses native requests, callbacks, checkpoint
capture, overlapping restoration and disposal while reserved. Defining exports
bypass public method replacements. ART lifetime is rechecked before installation
and publication; retired content cannot authorize a prepared restore. Content
retirement still permits discard and undo. The escaping receipt retains a weak owner
link, and terminal discard is idempotent.

Install physical placement, Resources and References, then the Source generation,
before applying the native participant. Undo native words before undoing the
generation and outer owners. `rollbackComplete()` releases the reservation only
after the original Resources, References and physical placement are restored.
Source input readers use the actual placement producer to distinguish the
logical actor state from the still-installed physical pose during that undo.

The original-data scene verifies preparation/discard, installation of different
actor words and location, genuine Reference/Resource generation changes, rejected
forgeries and premature operations, and complete outer rollback. It also repeats
the original bow flight/impact capture and active-effect teardown. This is
component installation/undo evidence. The parent checks below additionally
publish these owners together. The complete Server scene below additionally
restores inventory/Ammo and resumes combat through the normal simulation loop.

## Native goal rosters and common scheduler restore

`prepareAuthorityOriginalNativeCombatRestore(world, native, generation, image,
budgetImage, projectileRestore?)` coordinates the actual World's attack payload,
fidgets, projectiles, damage, common scheduler, planning budget and Source combat
words. `prepareAuthorityOriginalNativeAttackRestore` remains an alias for the
same participant. It preserves MAIN/PENDING ordering,
the selected callback continuation, clock fractions and all physical scratch
banks. Saved numeric cell identities bind to fresh keys from the actual common
scheduler restore; discarded candidates cannot supply a later retry's keys.

The payload obtains its saved image and candidate cells through the defining
World's private restore reservation. A numeric scheduler, copied receipt or
standalone payload cannot grant this binding. The saved object table must match
active genuine Reference candidates. Retained operands acquire actual Manager
allocation leases before installation and fresh planning stamps after the final
registry is installed. Incomplete registration tails and duplicate retained
operands are refused.

Any live or saved projectile history requires the genuine body restore lineage
from the Server's actual private projectile factory, with the exact candidate
registration and body image. A detached body image or another factory cannot
authorize it. New canonical bodies are still staged during preparation: their
spatial bindings are acquired after registration and body installation. PC
fidget/damage leases are acquired before registration replacement and renewed
against the installed registry. Damage definitions and foreground ART must match
the actual loaded catalog, including the supported native scale variants.

Restoration preserves current and initial DATA, notifications, deadlines,
projectile delay and retained history. A cold restored retired projectile has
`common: null`; it owns no executable scheduler cell. Live projectiles bind to
actual fresh common allocations. `readAuthorityOriginalNativeCombatRestoreState`
returns bounded projections of the installed rosters for verification.

Preparation excludes other World animation transactions, attack requests and
teardown. Install outer registration, Resources and References, then the Source
generation, before applying this participant. On failure, undo payload state
before the common scheduler and retain the reservation until the outer owners
have rewound. This also covers an outer failure before this child starts:
unapplied children remain reserved through `rollbackComplete()`.

This component admits the paired attack and supported PC fidget, projectile and
damage lanes. Other common lanes and NPC movement still require their defining
owners and are explicitly refused.
The native actor/physical restore remains a separate participant.
The public Server loader composes this component with its other restore owners.

Publication additionally requires committed body restoration and a matching
native damage play/foreground-slot census in the independent overlay owner.
The publication fence cannot create those plays from saved numeric IDs. The
Pool acknowledges publication directly to the actual prepared World through its
private grant. The World cannot publish its native goals before that acknowledgement,
and cannot undo them after overlay publication. Actual restored PC artwork,
stationary motion and native attacker words must also match before publication.
The parent publication order below completes this join; component apply/undo
evidence alone does not certify a usable loaded game.

Original-data checks verify selected-continuation restoration, exact queue and
scratch data, fresh keys on discard/retry, real registry replacement, retained
operands, full applied undo and rollback of an unstarted child. The original live
attack then resumes through projectile flight and damage (HP 30 -> 28, fatigue
30 -> 27), followed by clean active-effect teardown. This proves restoration
and undo of these owners. The later parent checks below cover cold publication
and resumed damage animation; complete post-load gameplay remains a separate gate.

Further original-data checks install all supported rosters after a bow impact,
during a selected live projectile event, and on rewind before combat. They
compare exact scheduler and goal DATA and undo the complete outer registration,
body, Resource, Reference and Source-generation changes. Fresh-world checks
reconstruct one canonical body in both the retired-history and live-projectile
cases, then perform the same complete rollback. A valid foreground ART word
that differs from the loaded damage definition is rejected. These cases do not
publish the restored world or execute gameplay after a cold load.

## Native PC artwork and stationary motion

Native combat images preserve the PC's actual current artwork word, revision
and saved fidget allocation. Nonzero combat frames require an exact fidget cell
in the same common image. Restoration resolves that numeric identity to the
actual fresh scheduler key from the World's reservation; copied keys and a raw
word image cannot establish fidget provenance. Body/equipment bits and supported
combat frames are checked against the actual admitted PC content.

`prepareAuthorityOriginalNativePcAidRestore` obtains its image from the actual
World reservation. `readAuthorityOriginalNativePcAidRestoreState` observes the
installed private word/revision/key only for that genuine owner and generation.
Ordinary entry reads remain reserved, and the ordinary PC checkpoint parser
continues to accept only a standing pose.

`snapshotAuthorityOriginalNativePcMotion` captures stationary motion through
the actual World/Native pairing without reconstructing the combat word from
ordinary locomotion. `prepareAuthorityOriginalNativePcMotionRestore` restores
its location/revision, registry, handle and Resource generation. The existing
PC input restore joins the same generation. Motion retains exact before/after
artwork words: stationary motion can coexist with a combat/fidget artwork word.

Install PC input/motion bindings before Ground and lighting read the restored
PC. After complete outer undo, release the old artwork binding before the
motion completion check reads the old word. For publication, complete artwork
and input/motion publication before releasing the native World reservation.
Actual Source scenes verify these ordering requirements rather than permitting
ordinary reads of a partially restored owner.

## Native overlay image and restoration

`OriginalOverlayCurrentWordSnapshot` now uses version 2 and includes the damage
catalog identity plus an explicit nullable `nativeDamage` marker per play.
Spell effects keep their exact remaining normalized-clock deadlines. Damage
plays retain `nextMs: 0`; Goal 45 in the shared scheduler owns their execution.
The image preserves current foreground/background words, slot owners, effect
identity, definition, rotation, scale and play provenance. The reader validates
them against the genuinely loaded spell/damage catalogs and original source
documents. Obsolete version 1 images are rejected; no old-save migration is added.

The defining Pool snapshot/restore exports bypass public method shadows. Native
restoration must join the actual prepared World and Source generation before
supplied image fields are inspected. Each saved native play must match that
World's saved damage goal and foreground slot. A started goal may have lost its
visible play after native slot clearing/reuse; it must not invent a new play or
deadline. Other remaining slot users preserve their own provenance.

Running-scene checks now join saved Resources, PC artwork, PC input/motion,
Ground references, lights, Pool words and all supported native rosters. They
verify three complete outer rollbacks. Fresh-world checks reconstruct one new
canonical body in each of the retired/damage and live-projectile cases and join
the same owners, including staged-body light lineage, then undo completely.
They compare actual words, play provenance, installed PC word/fidget key,
native DATA and scheduler state. Neither scene publishes the restored world or
proves post-load gameplay, full script/RNG/inventory restoration, or a public
active-combat save/load path.

## World checkpoint parent

`AuthorityOriginalSpellWorld.prepareRestore` accepts an optional `nativeCombat`
context containing the actual paired Native, its saved image, planning budget,
genuine outer party placement, sealed motion content and body restore lineage.
It authenticates the pairing before Source provider reads. The native image
owns the PC and common-scheduler images; duplicate ordinary images are refused.
Ordinary idle restore and checkpoint restrictions remain unchanged.

The parent prepares one Source generation and one common-scheduler restore.
Its existing backend prepares the native PC artwork binding, avoiding a second
CurrentAid reservation. PC inputs/motion, native rosters and native actor words
install after References and before Ground/light readers. Spell runs, empty
Casting/turn owners, Pool and backend bindings join the same parent.

Installation and publication have different orders. Native goals install early
but remain reserved while reverse publication finishes Pool, backend/artwork,
native actor, PC motion and inputs. The parent releases native goals immediately
before Source-generation publication. The outer body receipt publishes after
derived lights consume its live lineage and before this goal release; it is
the same receipt that installed body state. Actor physical placement installs
before registry replacement, matching the production checkpoint prefix.

`snapshotAuthorityOriginalNativeCasting(casting, world, native)` captures spell
cells alongside the actual paired Native, using the current common clock. It
authenticates private owners before Source suppliers and rechecks after those
reads. Ordinary Casting snapshots continue to refuse active native state.

Prepared native actor/payload discard releases only unused private reservations.
It does not inspect old Source bindings after an outer install has changed them.
Applied work still requires undo, complete outer rewind and rollback completion.
An early derived failure retains unstarted native receipts through that tail.

The cold original-data parent scene restores a retired projectile with visible
damage, restores a selected live projectile, and completely undoes both. A third
restore publishes exact actor/PC/goal/scheduler state plus actual Scripts/RNG,
then advances the damage effect from frame 0 to 1 without replaying the shot.
Each restore reconstructs one canonical body. Saved inventory/Ammo data are
captured by the producer but **not restored by this component scene**. It is
not a full public combat save/load or a claim of resumed projectile impact.
The same scene also verifies complete outer rewind after an early derived
failure and after outer installation when no derived participant starts; both
leave the exact before-state available for a successful retry and clean teardown.

## Public Server integration

The Server startup option is
`nativeCombat: {profile: 'declared-source-native-combat-v1', actorId}` together
with `pcMotion: {profile: 'selected-source-pc16086-private-walk-v1'}`. The CLI
equivalent is `--source-native-combat SOURCE_ACTOR_ID --source-pc-walk`.
The actor ID must identify one actual imported NPC; this declaration creates the
paired runtime owners, not a new attack request or automatic combat policy.
It is exclusive with Source NPC movement/agenda profiles and contributes to
content identity. There is no inferred default NPC or numeric owner substitute.

The native image and planning budget join the complete schema-65 save. Native
state owns the PC/common images, so their ordinary duplicate fields stay null.
The loader stages projectile allocations with NPC/item/container/Gold allocations
in one genuine registration. Ownership, ammunition, Scripts/RNG, Resources,
calendar, AI, References, Ground, lights and overlays join the same restore.
PC, AI and native actor placement use one actual party-placement receipt.
Terrain authenticates the construction/ownership flag baseline before projectile
physical writes. Undo reverses those writes before terrain and registration.

The AI registry admits projectile membership through a factory/restore-bound
capability. It checks exact allocations, canonical body recipes and candidate
registration; prototype numbers alone cannot admit a body or create an AI brain.
During normal registry expansion, retained native operands and fidget/damage
actors renew planning stamps from their original allocation leases through the
actual same-epoch Source generation. Projectile firing retains its separate
collecting registration owner. No lazy renewal bypasses a failed stamp check.

The complete original-data cold scene loads a genuinely saved moving projectile
through the public checkpoint API. Native data and ten other domain hashes match
exactly, including inventory/Ammo, Scripts/RNG, Resources and AI. The normal
Server simulation then reaches the first impact (HP 30 -> 28), a genuine
generator birth with seven inventory children, and a second shot/impact (HP 23)
without another attack request. A subsequent active public Save/Load succeeds,
and teardown releases every entity, archive and timer.

This uses the owned adjacent Source10 placement and a declared RNG seed. The
test accepts a paused future wall timestamp before explicit simulation frames,
preventing capture from accidentally consuming diagnostic wall time. It does
not certify retail campaign placement, real-time performance or client pixels.
Private evidence: `local-data/test-results/2026-11-04-native-server-cold554.json`
and the matching `-run.json` source-hash receipt.

A second fresh-server scene restores visible damage and fidget state, advances
the native damage artwork, then injects a failure after the complete restore
has installed its real participants. Undo restores the exact native image,
script epoch and ten joined domain hashes. A fresh public retry succeeds;
replaying a retired Source participant is refused. The test crosses the genuine
generator birth before rewinding. Its eight omitted future allocations remain
inactive, with no Ground pose or links, while every saved Ground row and loaded/
Find ordering remains exact. Reference identities authenticate this retained
history. Private evidence: `local-data/test-results/2026-11-04-native-server-damage558.json`.

Ownership's read-only Ammo census also supports that genuine idle undo window.
The physical restore receipt privately captures exact before/after item records;
copied Ammo retirement can have no Ownership flag write because NPC Births owns
its placement. This metadata path cannot authorize a quantity read/mutation or
reactivate an inactive handle. The focused retirement test verifies those
operation refusals alongside source-census access and a successful retry.

## Verification and remaining work

The focused tests cover round trips, sparse DATA, retired projectiles, event
continuations/deadlines, alias conflicts, malformed body recipes, orphan cells,
executable input rejection, real pooled projectile capture and pending-birth
refusal.

Restore tests additionally cover retained and cold allocations, real Reference
restore/commit/undo/retry, future-handle retirement, permanent-ID lookup refusal,
identity gaps, reordered JSON, malformed/foreign/expired scopes, Script invocation
refusal, partial-write failure and garbage collection with retained receipts.
Late body changes and combined writer/rewind faults have separate regression
checks, including refusal to release a partially restored world.

A bounded original-data bow scene captures idle, active attack, projectile
birth, moving projectile and visible damage with a retired projectile. Each
image is parsed again after a JSON round trip. Before/after fingerprints check
that capture leaves resources, scripts/RNG, native words, scheduler, references,
Ground, lights and overlays unchanged. The scene reaches HP 30 -> 28 and fatigue
30 -> 27, then tears down with active effects. This is owned adjacent placement
using original data; it is not retail campaign spawn or full save/load acceptance.

The original-data scene also prepares and discards an omitted-future restore
and a canonical saved-body allocation through genuine Manager and Reference
candidates. Both preflight successfully and leave the complete installed
before-state unchanged. Body and supported native-roster installation/rollback
are verified in running and fresh original-data worlds. The subsequent parent
scene adds Source installation/publication and resumed native damage animation.

Further acceptance includes broader early/partial failure points, generator
registration undo during active combat, stale client events and client rendering. General native
movement, additional common animation lanes, campaign acquisition and broad
combat AI remain separate work. The supported paused native profile must not be
presented as complete campaign combat or multiplayer combat acceptance.

### MoveNear8 continuation (Rules94)

Native9/schema67 retain their existing layout. The exact goal-state validator
now admits original goal8, so an active Use38 may save frames38/8/61, the real
Door target handle, initialized range/target LOCATION, path owner depth1 and
movement state. The World must reacquire the actual Door/actor Source and
Reference allocations before installation. Rules94 changes content identity;
older rule identities are rejected rather than migrated. Protocol24 is
unchanged because no client projection field was added.

The3118→3119→3120→3121→3123 real-map chain saves before the first Use event,
during physical movement and replanning, and while Portal animation is active.
Public save/load compares all nineteen state views; cold restores compare the
entire Native image with the unedited preceding output. Request discard and an
injected participant apply failure also retain all nineteen views. These prove
checkpoint ownership and continuation, not original UI path policy or visual
parity. See `ORIGINAL_PORTAL_ACTIONS.md` for the final closed-Door outcome and
remaining blocked-route/UI work.

### Noncombat Portal policy and retired-budget state (Rules95)

The layout stays Native9/schema67/protocol24. Rules95 changes the server-owned
noncombat Portal request's path policy and adds its actual callback-budget
cleanup; earlier rule identities reject without migration. Slot4000 survives
normal active Use38/8/61 public save/load. It is code policy, not a caller claim
that a retail player controller or legacy-network registration ran.

Original-world3135 saves after a blocked Use retires and after a fresh RunTo
moves the same actor. Nineteen state views compare exactly at both boundaries;
restore does not revive the retired allocation. The original physical scratch
history is retained independently of whether its common cell is live.
3136/3139/3140/3141 then cold-restore unchanged public saves through the corrected
approach. Eight cumulative roundtrips preserve nineteen views. The final actor
has no Attack goal and the Door stays closed: near collision refuses beside a
specific original Wall.3141 fails the open-Door acceptance condition. Exact
checkpoint restoration does not establish successful interaction or collision
parity; see `ORIGINAL_PORTAL_ACTIONS.md` for the diagnostic and remaining gap.

### Player corpse consumption (World71, Native12, protocol27, Rules102)

Every World checkpoint now has `originalPcCorpse: null | OriginalPcCorpseCheckpoint`.
The version1 `original-source-pc-corpse-v1` record contains `actorId`, `playerId`,
`healthSequence`, `scheduledAtSeconds`, `dueMs`, `consumedAtMs` and `destroyed`.
The parser accepts bounded own DATA only, without invoking getters or proxies.
Consumption requires the matching completed death31, ended goal, corpse404,
historical timer and a consumption time between the deadline and saved clock.
The genuine prepared Resource death independently validates the saved binding.

The historical death's `result.decay` is preserved. Queue validation expects
exactly one matching type24 event until consumption and none afterward.
`destroyed: false` is a valid consumed state when Destroy2 vetoes destruction:
ordinary inventory has already spilled. A local save can express either valid
outcome; this format is not a signature or a record of uneditable history.

The corpse owner restores only Destroyed. The death owner continues to restore
Flat/NoBlock; the overlay owner keeps its own flags. Actual reversible corpse
receipts authorize the overlay owner's physical flag transition during restore
and outer rollback. Serialized booleans alone grant no runtime mutation.
The body is installed before the derived Source readers and removed again on
an earlier living load. Historical PC notification checks use the already
initialized Reference ObjectID after physical destruction.

No Native12 layout changes are needed. Protocol27 adds the optional true-only
Destroyed marker to the corpse pose; Rules102 identifies the new policy and
World71 makes the consumption image mandatory. Earlier world/rule/protocol
identities are incompatible, without migration.
