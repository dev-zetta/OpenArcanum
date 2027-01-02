# Original NPC equipment maintenance

The later [Native actor equipment slice](ORIGINAL_NATIVE_EQUIPMENT.md) connects
populated bow scoring and weapon/shield eligibility through the archer's own
read owners. The historical empty-defender results below retain their scope.

Status: runtime 547 retains the fully validated legacy selector introduced at runtime 544.
The operation-local projection is a development experiment enabled only by
`OPENARCANUM_EXPERIMENTAL_NPC_EQUIPMENT_PROJECTION=1` when the server module loads.
Later environment edits cannot toggle a live world. The switch changes neither
the native slot order nor equipment validation and write permissions.

The measured runtime 539 / test cut 541 experiment passes its five Source
controls and full-scene gameplay check, but is **rejected for performance**:
twelve frame calls take 278.632 seconds against 153.450 seconds for accepted 530,
**81.58% slower**. The default 544 path now passes the same full-scene functional
check with no projection execution. Its twelve frame calls take 159.052 seconds,
3.65% above accepted 530 in one measurement; this establishes neither a speedup
nor equivalence. The last successful performance improvement remains 153.450
seconds for twelve normal frames accepting 600 milliseconds of input, as qualified in
[original pickup verification](ORIGINAL_NPC_PICKUP_INSERTION.md#synchronous-route-identity-reuse).
Responsive gameplay and complete ordinary NPC agendas remain unfinished.

The earlier interpreter delivery recorded 36 incremental focused cases plus one
final Source case: 37 passing cases during that increment, not all rerun on its
final snapshot. Its separate 239-test owned/numeric baseline remains historical.

The original AI checks equipment before continuing its ordinary agenda. This
work preserves that behavior while keeping equipment, inventory, scripts,
effects and saved state under the authoritative server transaction.

## Native combat defender (state 333)

The separately declared Native defender now uses
[OriginalNpcDefenderEquipment.ts](../@openarcanum/agate/src/server/authority/OriginalNpcDefenderEquipment.ts)
with its actual Source, canonical inventory, References and active input lease.
The real second-arrow replay visits all nine empty slots, performs nine actual
target-distance reads and follows the native empty weapon-removal return. It
then clears the fresh equipment dirty word in the real Social transaction.

This is witnessed empty-inventory maintenance. It does not establish populated
combat equipment changes, weapon scoring, occupied removal, item spell/light
effects or new ART installation. Those reached operations remain explicit.
The later fighting-target decision still faults and rewinds equipment flags,
damage, XP and the rest of the failing operation. See the
[current impact evidence](ORIGINAL_NPC_IMPACT_REACTION.md#native-defender-equipment-and-no-action-recovery-state-333).
Six complete cached equipment/distance bodies freshly match 545 original
instructions. Four new fixture controls and all 435 selected regressions, TS7
and production build 253 pass. No performance or visual claim is added.

## Implemented behavior

`OriginalNpcEquipmentSelection.ts` implements the numeric control flow of
`004654F0` and `00465170`. Its host supplies current game data and performs the
actual changes; a numeric item handle does not authorize an inventory mutation.

- The full pass visits slots 1000 through 1008 in order and forwards the same
  explicit target to each call. Each call reads its own initial inventory count,
  then reads each reached list entry from the current inventory. An equip in an
  earlier slot can therefore affect later choices.
- Nonweapon selection preserves the current or first candidate on an equal
  score. It follows the original two location reads and their short circuit.
- Weapon selection includes the ammunition-quantity gate, all five damage channels, basic and
  technical skill multipliers, signed 32-bit arithmetic and handle tie ordering.
  A candidate that can reach the target can replace the best overall candidate.
- Normal equip/unequip return values are ignored, as in the original selector.
  Asynchronous ports are refused. The host must roll back the entire operation
  if a port faults, including changes already made by earlier slot calls.
- The numeric adapter is bounded to 1,024 inventory entries, matching the current
  ownership service. This is an implementation limit, not a discovered retail
  inventory limit.

`OriginalNpcAi.ts` now rereads NPC flags after equipment maintenance. The full
pass clears `0xC0` from that fresh word; the weapon-only pass clears `0x80`.
Flags set or cleared by equipment callbacks therefore affect the subsequent
AI branch. A failed or asynchronous reread releases the AI reservation so a
valid retry can run.

Current checkpoints use schema 65 and rules v90; the network uses protocol 23. The Native combat image remains 6. Saved equipment, dense inventory order and chronological NPC flags are
restored through the actual Source generation without rerunning equipment hooks.

## Detached merchant Source document copies at runtime 547

The default merchant host now reuses serialization work for its private immutable
Source templates. It still runs both Gold and item-grid validation passes, with
every existing Source/provider call and current-state close in its original
order. This cache contains expected-document bytes; it contains no live entity,
allocation lease, current Source verdict or ownership approval.

At Host construction, the genuine content assertion precedes enrollment of the
stock, fixed-item and copied-item documents. Only deeply frozen ordinary JSON
DATA qualifies: finite numbers, dense arrays and ordinary object prototypes,
without getters, Proxies or cycles. Admission has a conservative 128 KiB document
budget, a depth limit of 32 and a 65,536-node bound. Unbranded, mutable or
unsupported documents keep the original clone path.

A qualifying template is serialized once into private bytes with the captured
native base V8 Serializer. Each reached clone point uses a fresh native base
Deserializer to create a fully detached, mutable expected graph. The unchanged
merchant projection can then edit Base, Item, Gold or Container fields without
sharing mutable or frozen subtrees with the Source document or a previous copy.
Only the two original clone points change; live Source comparison and validation
remain authoritative.

The original `structuredClone` callee is selected at its original evaluation
point, before its raw argument. Native copying requires that same captured
function and complete global DATA descriptor. A changed clone provider or
unsupported document invokes the already selected original clone operation.
Before passing private bytes to the native reader, the helper also requires the
exact reader/Object prototype chain and absence of inherited `buffer`
descriptors. This closes the [native constructor's ordinary buffer assignment](https://github.com/nodejs/node/blob/v24.14.1/src/node_serdes.cc#L267-L276)
without invoking an unknown setter. Repairing the descriptors permits a fresh
native copy; unknown providers keep their original execution and fault order.

The process-local `registered`, `nativeCopies` and `fallbacks` counters expose
only detached scalar diagnostics. They do not grant Source membership or a
transfer, and are not gameplay state restored by rollback.

### Completed correctness and current full-scene measurement

All 32 retained Host cases and four appended copy/fallback/observer/buffer cases
pass. Engine types at cut 549 and the complete test types at cut 550 pass; the
550 annotation change preserves the emitted test JavaScript. The new genuine
default Source8152 case passes in **56.389 seconds**, with one TAP pass, no skips
or watchdog, and all **32,234 watched inputs unchanged**. Native copies increase
immediately after actual equipment preparation and again on retry. Real wear
slots and NPC flags, the exact late World-apply failure, canonical state and
original-registry rollback, and a healthy retry all pass. Experimental projection
counters stay zero.

A separate native-codec primitive check uses three exact immutable JSON
documents. Its mixed median is **31.69% lower** than `structuredClone`, with all
four alternating repeats faster. This excludes the actual helper's enrollment,
admission and dispatch overhead. In the prior default 544 CPU profile, clone
self time under Merchant ancestry within the twelve normal frame calls is only
**1.942 sampled seconds**; this primitive result does not apply to the entire
Ownership cost or frame time. The Source case's duration is a correctness
observation, not a matched speed comparison, FPS result or responsiveness claim.

Evidence: `merchant-native-clone-micro1-acceptance.json` and
`merchant550-source-functional-acceptance1.json` under
`local-data/test-results/2026-10-27-engine-reimplementation/`; the bounded default
CPU decomposition is in
`local-tmp/scratch/npc-default-ownership-cpu-timing-attempt1/summary.json`.
The matched default runtime 547 scenario also passes: one TAP case in
**458.137 seconds**, no watchdog, and all **32,276 watched inputs unchanged**.
All twelve ordinary 50-millisecond inputs, 600 milliseconds accepted input,
Script clock 10,800, genuine NPC-plus-seven-item birth, final Standing and
following equipment sweep retain the canonical result. The Route counters remain
5,761 shared operations, zero fallback and zero faults; experimental equipment
counters remain zero. Two passive reads outside timed frame/Server calls observe
36 enrolled templates, native copies increasing from 68,311 to 190,250
(**121,939 within the observed normal-case interval**), and zero observed fallback calls.
These counters establish actual helper use, not permission or performance.

| Scope, seconds                 | Accepted 530 | Default 544 | Runtime 547 |
| ------------------------------ | -----------: | ----------: | ----------: |
| Twelve frame-call aggregate    |      153.450 |     159.052 |     158.130 |
| Separate continuous case phase |      156.356 |     162.314 |     161.246 |
| Agenda calls, nested           |       88.590 |      92.345 |      91.588 |
| Movement calls, nested         |       51.931 |      53.181 |      53.396 |
| Frame 12 alone                 |       50.894 |      54.249 |      53.660 |

The frame-call aggregate is **0.58% below default 544** and **3.05% above accepted
530**. The separate continuous phase is 0.66% below 544 and 3.13% above 530.
These are single observer-inclusive measurements; nested scopes overlap and
must not be added. Root accepts the current functional measurement only. It
establishes no overall performance improvement, equivalence, FPS or responsive
play. Four watched derived agate products changed to accepted Build68 outputs
relative to the older 544 run. Their complete dynamic consumption path is not
proven, so this comparison does not isolate the clone helper's effect.

The last successful performance improvement remains accepted 530. Production
build 69 passes in **125.021 seconds**, with all **4,270 configured inputs
unchanged**. It covers the full production/typecheck chain, all 2,399 retail
script modules and 12 owned workshop modules, at built source cut 551 / runtime
547. The complete current performance comparison is
`local-data/test-results/2026-10-27-engine-reimplementation/source280-current550-default-comparison1.json`
(SHA-256 `36043f4d27008a53311521130e72a8c76644dd98859a3f0c7fe729893605d5b3`).

Native run 15 also passes the bounded default-path healing and retained active
Save/Load check in **52.775 seconds**, with no watchdog and all **32,018 watched
inputs unchanged**. The actual UI loads the unchanged paid Save4, reaches paused
H action 12/frame 6, saves and restores the active checkpoint, and resumes to an
actual bound postrender frame 8 before Standing. Nine canonical domains,
queue/scheduler state, RNG and independent clocks match across the paused
roundtrip. Root viewed the early H6, restored H6 and Standing images; both actors
remain visible in the same room. Kit uses change from 9 to 8, with Gold 200 each.
The healthy PC remains at 30 HP, so this run establishes no new HP gain.

Application runtime errors and failed asset requests are zero. Role limits and
cleanup pass, with no remaining recorded role PIDs. The existing Electron
development CSP warning remains; this is not a warning-free-log claim. The
accepted build and native result do not establish a performance improvement,
normal-from-boot or fresh-world native acceptance, frame-8 raster parity, Wine
parity or general equipment visual completeness. Build68/Native14 below remain
historical evidence for default544. This documentation-only update leaves the
accepted Build69 source identity at 551.

Build evidence is
`local-data/test-results/2026-10-27-engine-reimplementation/integrated-build69-current551.json`.
Root's bounded native acceptance is
`local-data/test-results/2026-10-27-engine-reimplementation/native15-current551-root-acceptance1.json`
(SHA-256 `45027df76ee642549275b20f72f0c4eaa0a2ad6529b2228bd4cb4bcb050eb3d6`).

## Operation-local selection projection

This section describes the explicitly enabled experiment. Missing or non-`1`
process values select the original fully validated host before any additional
projection acquisition or revision read. The server captures that choice once
at module evaluation. This flag is not a Source role, an item-write permission
or a client command; all original ownership and transaction requirements remain.

The original `maintainOriginalNpcEquipment` pass retains its single enclosing
guard and its ordered calls to slots 1000 through 1008. The first inventory-count
read of each reached `00465170` call captures a new projection through the actual
Equipment and Ownership owners in the live ScriptEngine draft. Earlier slot
changes therefore remain visible to the next slot; a whole-pass inventory image
is not reused.

Admission proves the complete consumed read topology before replacing repeated
selector reads. The capture still performs a full Ownership validation and keeps
the resulting census current. Actual current and same-draft candidate item views
supply the frozen selector operands. Reference, Resources and Source-history
validation surrounds acquisition and every reached provider; the passive
allocation-table comparator supplies identity only. It cannot replace a Source,
lifetime or permission check.

The projection is released before a real equip/unequip effect or a reached
current-artwork/ART provider, and at the end of the guarded operation. Those
providers retain their independent post-call closes. Unreached semantic provider calls and
their faulting branches remain lazy. The next native slot captures afresh.
Unknown providers or unsupported topology use the original complete path.

The finite admission includes actual method and descriptor identities: Node's
native Buffer accessor, Array constructor/species, consumed WeakMap dispatch and
entry bindings, Source component fields, and selected map/sector/tile reads. A
native cache-miss proof admits only the queried absent key in the genuine
SectorCache; cache hits, stale entries and unknown lookup providers retain the
complete legacy path. This does not change cache contents, clocks or geometry.
A genuine generated NPC and its seven-item group require the private birth
producer, current registered membership and full Source review. Metadata and
numeric handles do not mint that role.

The diagnostic counters record captures, pure selections, releases and effect
boundaries. An effect boundary includes a reached native no-op; it is not a count
of physical equipment writes. The Source controls require nine fresh captures,
nine pure selections and nine releases for a complete supported pass. These
counters do not establish a speedup. Whole-world acquisition and census closes
remain significant costs; no pose-generation or physical-batch optimization is
accepted by this delivery.

## Owned inventory transaction primitive

The captured `removeInventoryNativeEquipment` and
`insertInventoryNativeEquipment` bridges use the real entity Manager, a paired
Item transaction coordinator, its bound active ScriptEngine draft and the
existing private native-item enrollment. The coordinator authenticates the draft
before invoking any caller-provided guard.

Removal produces the actual private continuation: it compacts the dense list,
retains the parent and sets inventory location to -1. Insertion consumes that
same-draft, same-item, same-holder continuation, appends the item and assigns its
new location. It accepts an empty equipment slot or a normal inventory cell
when removing worn equipment. Occupied slots, hotkeys, Container holders,
cross-holder insertion and expired allocations are refused. Eligibility,
permission, effect and script handling belong to the enclosing equipment host.

The ordinary inventory arrangement and transfer APIs retain their existing grid
restrictions. These general native-item bridges do not enroll ordinary retail
gear. The separate Source equipment role below authenticates that membership
through the actual Server factories and immutable loader-backed content.

A private current projection admits only equipment locations written through
this transaction. Applying and undoing a transaction also installs and undoes
that projection. Drop, destruction, inactive items and restoration of an older
grid image cannot retain an obsolete slot allowance. The public validator still
refuses an arbitrary fresh-world worn image. The Source restore path uses a
private owner token for the exact full snapshot and binds the same returned
Ownership transaction, Social flag proof and Source generation before apply.
This internal primitive does not advertise a new player-facing equipment control.

## Native data and mutation order

The accepted local executable has SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The equipment routines and reached inventory helpers were exported in bounded
Ghidra batches. Function bytes and contiguous disassembly were compared with
that executable; decompiler output alone is not treated as behavioral proof.

These original object fields have separate meanings:

| Field  | Meaning                                                      |
| ------ | ------------------------------------------------------------ |
| `0x13` | Base `FLAGS`, preserved as the actor's object flags          |
| `0x14` | `SPELL_FLAGS`, read by the native equipment eligibility gate |
| `0x5D` | `ITEM_INV_AID`, used by the armor subtype/slot classifier    |
| `0x5E` | `ITEM_INV_LOCATION`, including equipment slots               |
| `0x5F` | `ITEM_USE_AID_FRAGMENT`, used by actor artwork composition   |

The actor's current artwork and an item's paper-doll fields cannot substitute
for `ITEM_INV_AID` when finding its native slot. The original race-size table
has eleven entries; its stat race indices differ from the ART race enumeration.

The `00464D20` eligibility mask `0x2003C` applies to actor `SPELL_FLAGS` at field
`0x14`; Base `FLAGS` is field `0x13`. The live host reads the actual
`actor.spell.flags`, and restore checks the authenticated source `SPELL_FLAGS` metadata. Treating
Base flags such as the Source actor's `0x4030` as this word incorrectly refused
genuine equipment. Those Base flags remain intact.

The native race and sex stat inputs come from `CRITTER_STAT_BASE_IDX` sparse
`a4` cells. The existing authenticated Social catalog reader
`originalSocialIntCell` decodes each cell's four bytes as signed little-endian
32-bit data. The stored sparse entry's generic value is not a JavaScript numeric
stat. Missing, null and empty cells remain distinct and are not replaced by
invented zero values.

Lukan provides a real changing-equipment witness. His initial immediate
inventory is `[8090, 8152, Key12080]`. Item 8152 inherits `ITEM_INV_AID`
`0x60035012` from its prototype, which classifies it into initially empty slot
1001. Its MOB starts at inventory location 0. The actual remove/append path
changes the ordered list to `[8090, Key12080, 8152]` and sets location 1001.
The key's dense list index changes too.

That operation also has observable intermediate state: removal compacts the
list and sets location to -1 while retaining the parent; insertion appends the
item, writes its location and parent, and then continues the native callbacks.
The relevant hooks include Remove 28, Wield 24 and Insert 21. Replacing an
already worn item additionally reaches WieldOff 25. Jewelry can skip the optional
actor artwork write without skipping the unconditional effect and script calls.

Each removal and insertion compares its own before/after encumbrance tier.
Unchanged total weight at the end does not establish that the intermediate
calls have no effects. Native `00465010` is a verified return-zero stub;
`004650D0` is a different artwork-composition routine.

## Current Source integration and limits

`AuthorityOriginalNpcEquipment` is created by the actual ready Server movement
factories. Its role joins the real actor, Manager allocation, complete immutable
MOB/PRO inventory metadata, Source world, Ownership, Social, Input and Item
transaction owners. Numeric selector ports, source IDs, profile strings and
copied metadata do not grant equipment writes.

The implemented changing path uses Lukan's 8152: removal and append assign slot
1001 and reorder the mixed list as described above. The actual Remove28,
Wield24 and Insert21 attachments run in that ScriptEngine draft when bound.
Item and actor facts are checked afresh around the reached native operations.
The service scans the actual 512-cell Source spell bank, including retained
inactive records or its complete same-draft candidate, before removal. Any
matching item SOURCE is conservatively refused: spell cancellation and its
effects are not implemented by this negative proof.

Each removal and insertion captures and rereads its own encumbrance tier.
Only an unchanged tier is supported; a changed tier refuses the entire draft
rather than skipping its speed and effect updates. Empty item-spell and light
branches require actual current facts. Positive complexity, nonempty worn-slot
replacement, weapon scoring, combat targets, new body/weapon/shield equipment
writes and reached spell/light continuations remain explicit unsupported cases. The numeric
selector supports more control flow than this finite server host.

The role has no retained MT-AI action-plan owner. Equipment and planner reads
recompute from the current authoritative inventory. A future retained plan must
join equipment invalidation before this role can use it. This does not remove
or substitute the separate magic/technology or Source spell owners.

The modern dirty-equipment tick checks the existing Heartbeat permission,
dialogue state, conscious life, current map, distance and dirty `0xC0` flags.
It runs a separate equipment transaction after the current movement/script
pass. After the native callbacks, Social rereads the same flag candidate and
clears the native maintenance mask, so initial `66` can become `2` without
resurrecting CheckWield from raw source data. This tick is not the original
event-10 timer or a complete ordinary-NPC agenda implementation.

When a genuine root7/55 Queue satisfies `(flags & 3) === 1`, the native
equipment notification sets only its `0x80` bit through a dedicated receipt.
Other native bits remain intact: the actual RunTo case uses flags 65 (`0x41`)
and becomes 193 (`0xC1`), preserving its existing `0x40`. An actual interrupted
marked tail has flags 67 (`0x43`) and receives no notification write. Eligibility
therefore does not require a bare flags 1 word. The receipt changes no movement,
path, pump, budget, order, key, clock, RNG or Core slot. Idle and marked tails
remain unchanged after the full owner join. Equipment cannot use this receipt
to mix another request, step or interrupt into the same draft. Public inventory UI
refresh follows the existing Ownership lifecycle revision and invalidation;
there is no equipment-specific presentation grant.

Source-exclusive gear stays with its original holder and can change slots only
through its native equipment continuation. Separately admitted native Keys
retain their existing gameplay permissions. Removing a Key from
`[body, Key, ring]` may compact the ring's dense index from 2 to 1 while preserving
its holder and slot 1001. The private same-draft density proof preserves complete
Source-exclusive membership, relative order, parents and locations; it cannot
remove or rearrange that gear. A saved Key moved to the PC is validated by its
existing native Key/Gold ownership path, not by a new Source gear grant.

Same-world and fresh-world restore are wired through the exact Source snapshot,
complete Source-exclusive gear membership, native slot/ART validation, the actual
Gold/Ownership transaction and prepared Social/Input bindings. The private
Server-owned equipment token accompanies every saved-build validation, including
Gold's full Ownership preparation, modern equipment validation and carrying-weight
validation. Each uses the captured full Source Ownership validator; the extra
validation receipts remain unapplied. The one transaction selected for physical
restore is bound by identity to the actual Source generation and Social proof.
No public saved-list or slot guard is relaxed to accept a changed fresh-world
image.

The Source wrapper forwards the same inner Ownership terrain-Flags proof and
object poses as immutable metadata. Derived Terrain/Input readers therefore
review the actual physical Flags replacement, with the original private proof's
phase and epoch. The outer transaction keeps its separate genuine Source
identity check. Failure cleanup retains unstarted Reference proofs through
physical rewind and Source rollback completion, and preserves both the original
fault and rollback errors.

Restore does not rerun selection, scripts or equipment hooks. The retained and
first fresh-server ring restores preserve the original Heartbeat permission.
The real native Key transfer then compacts the ring's dense index from 2 to 1
while retaining worn slot 1001. Saving that changed ownership and loading it in
a third fresh server preserve both the ring and the Key's PC parent. The closed
Source scenario also passes its final original-census and protected-save checks.

## Verification

### Default-off switch at runtime 544

The gate is installed and all three configuration cases pass. They cover
missing, invalid and exact-`1` values and prove that later environment changes
do not toggle the captured choice. The actual Source default case passes in
**56.650 seconds**: real 8152 wear and slot/flag changes, late-fault
canonical/original-registry undo and retry all pass with zero projection
counters. Its one TAP case has no failures/skips, all 32,157 watched inputs are
unchanged and no watchdog fires. This is a correctness-case time, not a matched
normal-frame performance result.

The explicit opt-in counterpart also passes, in **128.042 seconds**, retaining
all nine-capture/pure/release checks, real effects and late-fault undo/retry.
Each mode runs in its own fresh full Source process with the original limits;
both have one TAP pass, no failures/skips, all 32,157 watched inputs unchanged
and no watchdog. The differing whole-case times are not a normal-frame
benchmark or a performance recovery claim. No environment value is changed
inside the actual Source fixture.

The compact parity receipt is
`local-data/test-results/2026-10-27-engine-reimplementation/equipment544-source-default-optin-acceptance1.json`;
the separate cases are `equipment544-source-default-1.json` and
`equipment544-source-optin-1.json`.

The five Source results below were obtained before this switch and remain
historical experiment-path evidence. New runs of those unchanged strict-nine
cases must explicitly enable the experiment. The new Source pair verifies
both modes on the real 8152 operation; it does not rerun all four Food branches
at runtime 544. The separate default full-scene measurement follows; the Source
case times above are not substituted for normal-frame timing.

### Measured default runtime 544: functional pass, no performance improvement

The complete default run passes in **461.713 seconds**, with one TAP pass, no
failures/skips, all **32,182 watched inputs unchanged** and no watchdog. The
experimental flag is explicitly absent. Both passive Ownership snapshots and
their delta remain zero for captures, pure selections, releases and effect
boundaries, including after the genuine NPC plus seven-item birth. Route
validation retains 5,761 shared closes, zero fallbacks and zero faults. The
actual 530 gameplay records match: pickup, movement/insertion, Standing, following
equipment maintenance, native seed and independent clocks. Twelve ordinary
50-millisecond frames accept 600 milliseconds of input and reach clock 10,800;
the newborn has no AI callback before its genuine due time of 11,000.

The unchanged seeded workload, explicit PC/drop setup, normal services, driver,
Host, original profilers, limits and CPU sampling give these matching scopes:

| Scope                                                 | Accepted 530 | Default 544 | Increase |
| ----------------------------------------------------- | -----------: | ----------: | -------: |
| Twelve normal frame calls, harness-inclusive          |     153.450s |    159.052s |    3.65% |
| Continuous phase, including between-frame oracle work |     156.356s |    162.314s |    3.81% |
| Agenda invocations within those frames                |      88.590s |     92.345s |    4.24% |
| Movement invocations within those frames              |      51.931s |     53.181s |    2.41% |
| Frame 12                                              |      50.894s |     54.249s |    6.59% |

Exact frame-call totals are 159,051.685970 versus 153,450.402468 milliseconds;
continuous-phase totals are 162,313.890548 versus 156,356.354229 milliseconds.
Agenda and Movement are nested inclusive timings, and frame 12 is part of the
twelve-frame aggregate, so these rows must not be added. The two passive
Ownership reads remain outside the frame calls. This single measurement makes
**no speedup or equivalence claim**. Defaulting to the fully validated legacy
selector removes the large observed experimental regression; responsiveness
remains unfinished. Raw 542 is active, but its individual benefit is not isolated.
No owned-pose or physical-batch candidate is installed.

The independent comparison is
`local-data/test-results/2026-10-27-engine-reimplementation/source280-current544-default-comparison1.json`
(SHA-256 `f2a3edec38e6f45fa256f370ebe31a1521104eed493250ab7355e4b4fea3b59f`);
the compact functional acceptance is
`local-data/test-results/2026-10-27-engine-reimplementation/source280-current544-default-functional-acceptance1.json`
(SHA-256 `f68b922b6b6223e2996aad35fb8ab5f524245537a83b21398e8c5230ebb28595`).
This headless functional pass does not establish responsive, unseeded,
normal-from-boot or Wine gameplay. The following production/native check has
its own bounded scope.

### Production build 68 and native retained-restore check

The full production build passes in **125.668 seconds** with all **4,270 inputs
unchanged**, including current strict engine, UI, desktop and test typechecks.
It builds the actual 24 runtime products used by native run 14. Existing UI
bundler warnings remain; the successful build is not a performance result.

Native run 14 passes in **52.872 seconds**, with **31,991 watched inputs
unchanged**, no watchdog, valid role limits, clean server exit and no remaining
owned processes. The same role launch policy uses 512 MiB old-space, 8 MiB semi-space,
1,536 MiB DATA and zero core limits; the aggregate RSS ceiling remains 2 GiB.
Observed aggregate RSS peaks at 1,738,829,824 bytes. The experimental flag is
removed before launch, so this checks the default path. No direct per-role
experimental-flag measurement is claimed.

Genuine native controls load the accepted Save4 and repeat Doc
G205/H207/skill10/yes. The actual on-screen H action 12 pauses at frame 6, stays
still for 200 milliseconds, and survives public active Save/retained Load as
frame 6 in the new epoch. A second public Save retains exact canonical H,
owner, RNG and independent-clock state. Resume produces a real main-stage
postrender frame 8 and then Standing. Three 1920-by-1350 PNGs record paused H6,
restored H6 and paused Standing; no unpaused frame-8 PNG is claimed. The fee is
100, PC/NPC Gold finish at 200/200, and the canonical kit goes from 9 to 8 uses.
The PC remains healthy at HP30; this run demonstrates no new HP gain.

Application errors and failed requests are empty. The existing Electron
development CSP warning and warning-level loading diagnostics remain recorded.
This native healing/retained-restore check establishes no general equipment
visual acceptance, performance improvement, responsive gameplay, native fresh
world/from-boot coverage or Wine raster parity. The Source-mode and seeded
full-scene performance qualifications above remain unchanged.

Root independently rehashed all 31,991 post-run suppliers and viewed all three
PNGs. The accepted receipt is
`local-data/test-results/2026-10-27-engine-reimplementation/native14-current545-root-acceptance1.json`
(SHA-256 `1b0c17bc8318dd9e30544c02848e64b7a3edaad24c57ed80024b3eab7510d54f`).
The actual build and runtime receipts are
`local-data/test-results/2026-10-27-engine-reimplementation/integrated-build68-current545.json`,
`local-data/test-results/2026-10-26-npc-healing/native-owner-healing14-supervision.json`
and `native-owner-healing14-report.json`. The three PNGs and private checkpoint
artifacts share that report's actual `2026-10-26-npc-healing` output folder.

### Experimental Source controls before the switch

The runtime 539 Source8152 check passes in **127.049 seconds**, with one
selected TAP case, no failures/skips and 31,939 monitored inputs unchanged. It
proves nine operation-local captures/pure selections/releases, genuine 8152 wear,
the native flag result, a late World-apply fault, exact canonical/registry undo
and a successful retry. Runtime539 is unchanged by the test-only540 split; that
case's prefix is byte-for-byte preserved. Together with the four Food cases
below, these are five actual Source correctness gates on runtime 539/test cut 541.

The four Food controls each reconstruct the actual initial nine-slot pass,
PC transfer/drop, Human insertion and acquired-Food nine-slot pass in a fresh
full Source world. They retain the original canonical undo, exact descriptor and
weight repair, zero-capture fallback and nine-capture retry checks. Current
terminal status is:

| Food branch                  | Current evidence      |
| ---------------------------- | --------------------- |
| Native item Source provider  | PASS, 278.611 seconds |
| Private Ownership validator  | PASS, 289.001 seconds |
| Consumed tile-index accessor | PASS, 295.869 seconds |
| WeakMap lookup provider      | PASS, 295.279 seconds |

The passed branches each have one TAP pass, no failures/skips, unchanged watched
inputs and no RSS watchdog. The historical monolithic Food run failed because
its error matcher omitted the actual earlier Merchant item-field rejection;
the split retains that exact qualified error alongside the prior Raw failure
alternatives. The first isolated tile test intercepted the NPC actor's tile,
which the legacy item validator did not consume, and failed its getter-called
oracle. The corrected test uses the actual held, ground-capable Food's registered
tile, and the corrected 541 case passes with its getter-called oracle intact.
No mutation, counter or rollback oracle is removed. The WeakMap branch also
passes. The complete five-case Source control cohort is accepted. The matched
full-scene run below passes gameplay while rejecting this optimization's
performance.

A separate ten-millisecond CPU diagnostic covers the entire Source8152 process,
including startup and verification. Of **128.259 sampled seconds**, **81.554** are
classified under selection acquisition and **1.167** under selection closes
outside acquisition. These disjoint ancestry categories are not a matched normal
frame timing, a speedup, or a replacement for the full-scene benchmark. The
accepted 530 **153.450-second** normal-frame result remains the latest matched
performance-accepted evidence. That benchmark uses seeded generation after
explicit PC/drop setup; it does not establish responsive, unseeded or
normal-from-boot performance.

With the separate Raw 542 array-absence change, the same full Source8152 CPU
diagnostic passes in 127.130 seconds, compared with the earlier 129.423-second
profiled case. Its 125.737 sampled seconds include 79.111 seconds under acquisition
and 1.076 under selection closes outside acquisition. This small whole-case
difference establishes no speedup and is not a normal-phase benchmark. It also
predates the default-off switch.

### Measured runtime 539: functionality passes, performance rejected

The runtime 539 / test cut 541 matched run passes one complete Source scenario in
**653.162 seconds**, with all 32,050 monitored inputs unchanged and no watchdog.
It preserves pickup, real movement/insertion, Standing cleanup, the following
Agenda equipment sweep and all normal services. After the actual generator birth
and seven-item publication, the outside-frame Ownership counter delta is
9 captures, 9 pure selections, 9 releases and 2 effect boundaries. The actual Route
counter delta remains 5,761 shared validations, 0 fallbacks and 0 faults. Those
positive facts establish functional use; they do not make it a performance pass.

The unchanged seeded workload, setup, driver, observers, services and limits give
these matching wall-time scopes:

| Scope                                                 | Accepted 530 | Projection 539 |
| ----------------------------------------------------- | -----------: | -------------: |
| Twelve normal frame calls, harness-inclusive          |     153.450s |       278.632s |
| Continuous phase, including between-frame oracle work |     156.356s |       281.415s |
| Agenda invocations within those frames                |      88.590s |       210.770s |
| Movement invocations within those frames              |      51.931s |        53.439s |
| Frame 12                                              |      50.894s |       172.394s |

The frame-call aggregate is **81.58% slower**; the whole continuous phase is
**79.98% slower**. These are different scopes: comparing 281.415 phase seconds
against 153.450 frame-call seconds would mix them. Agenda and Movement are nested
inclusive timings, and frame 12 belongs to the twelve-frame total; these rows
must not be added. The two passive Ownership reads remain outside timed frame
calls. The separate Source8152 CPU diagnostic above cannot assign the cause of
this matched regression by itself.

Performance acceptance remains rejected for this experimental projection. The
accepted 530 result remains the last successful performance improvement. Build 67
and native run 13 belong to that prior runtime 530 wave. Build 68 and native
run 14 above accept the default 544 build and bounded healing/retained-restore
slice; they do not reverse this experiment's performance rejection. The default-path measurement above
includes Raw 542 and does not isolate its benefit. The experimental matched pass
does not establish
responsive, unseeded, normal-from-boot or Wine gameplay acceptance. Its receipt
is `local-data/test-results/2026-10-27-engine-reimplementation/source280-current539-candidate1.json`;
its retained `current539` output name identifies the tested runtime, with final
test cut 541. The compact independent comparison is
`local-data/test-results/2026-10-27-engine-reimplementation/source280-current541-comparison2.json`.

The compact all-five acceptance is
`local-data/test-results/2026-10-27-engine-reimplementation/projection541-all-five-source-functional-acceptance1.json`.
The separate case and CPU receipts are
`local-data/test-results/2026-10-27-engine-reimplementation/projection539-source01-functional-acceptance1.json`,
`equipment540-source-food-1-1.json`, `equipment540-source-food-2-1.json`,
`equipment541-source-food-3-1.json`, `equipment541-source-food-4-1.json`, and
`projection539-source01-cpu-stack-classification1.json` and
`projection543-source01-cpu-summary1.json`. The frozen test split is
`npc-equipment-source-branches-ground-attempt1`; the four fresh-process requests
are `npc-equipment-projection540-food-requests-timing-attempt1` and the corrected
`npc-equipment-projection541-next-two-requests-timing-attempt1`. Every Source
request keeps the existing 512 MiB heap, 8 MiB semi-space, 8 GiB DATA, 1,536 MiB
whole-job RSS and 300/305-second test/outer limits. The original full Scene and
protected saves remain private and unchanged. No retail script or disassembly
is redistributed by these documents.

### Earlier equipment-only SDK refresh (historical)

That equipment-only SDK case passed in **169.667 seconds**, with one TAP
case, no failures/skips, 647 unchanged monitored inputs, final asset/protected-save
censuses unchanged and completed cleanup. It uses normal JIT, production
heartbeat settings and ordinary 20-second SDK command deadlines. Actual owners
close late apply-fault undo and honest retry, the nine-slot selector and real
8152 dense wear, active/marked Queue flags and native permission refusals,
Key removal/CheckWield/re-equip, retained Load and fresh Load across three boots.
This does not activate or accept recurring agendas, broader native AI, general
performance, GPU rendering or native Wine parity.

That production build4 passed in **100.518 seconds** with 4,059 unchanged
inputs and all 2,399 retail/12 owned scripts. Strict engine/test checks and all
seven local follow-up cases pass: five genuine equipment-content cases and two
existing Ground rectangle cases, each in a fresh process without skips and with
1,250 unchanged inputs. These are scoped refreshes, not a rerun of every prior
case. Receipts are under
`local-data/test-results/2026-10-23-source-npc-agendas/attempt3/`:
`equipment-sdk-test1.json`, `integrated-build4.json`, `final-engine-types14.json`,
`final-tests-types16.json`, `equipment-template-case1-test1.json` through
`equipment-template-case5-test1.json`, `final-rectangle-case1-test4.json` and
`final-bucket-data-case1-test2.json`.

That full-world SDK run kept 512 MiB heap/8 MiB semi-space, the existing
project 8 GiB data launcher, a 1,536 MiB whole-job RSS guard and a 610-second outer
limit. Peak job RSS was 1,124,360,192 bytes; no watchdog fired. This equipment-only
pass does not change the separate Source16 recurring-agenda timeout or accept
default-transport responsiveness for that agenda profile.

### Earlier interpreter delivery (historical)

The earlier actual original-map Source run 18 passed in 377.464 seconds (one TAP case,
zero failures or skips). It covers real 8152 wear from grid 0 to slot 1001, chronological NPC flags 66
to 2, exact late-fault physical/Queue/Core undo and native permission boundaries.
Active RunTo flags 65 become 193 while preserving 0x40; marked 67 remains unchanged.
SDK Pause/Save, same-server Load after genuine Social drift, and fresh-server
ring/Heartbeat restoration succeed. The actual native Key transfer moves the
Key to the PC and compacts only the ring's dense index; the ring stays with
Lukan in worn slot 1001. The genuine post-Key Save succeeds, followed by public
Load in a third fresh server (11.874 seconds) and the saved parent/slot checks.
All 135 assertion texts are preserved, including final original-census and eight
protected-save checks; they are assertions within one scenario, not 135 test
cases. The execution receipt records unchanged authored inputs.

The scenario uses ordinary SDK reconnect after lengthy synchronous probes so it does not
reuse an expired ping deadline. Command deadlines and all 135 original assertion
texts are unchanged. The earlier third-boot heap failure is resolved by releasing
the test fixture's stopped-world references across a completed job boundary
before constructing the next server. This diagnoses that fixture lifetime; it
does not prove the absence of production memory leaks.

That earlier increment recorded 36 passing focused regression cases and one passing final
Source integration case. The focused cases ran incrementally: 23 retained that delivery's
input pins, while 13 companion/restore cases precede the later Source restore
amendments. They were not all rerun on the final composition. Source run 18 and the
final build close that composition; the historical 239-test baseline below is
separate and is not added to this total.

That earlier equipment delivery's production build4 passed in 125.837 seconds
with 4,042 unchanged inputs.
It completes the engine, formats, UI, desktop, converter, tooling and script
checks, including both the test and browser-fixture type-check configurations,
and compiles 2,399 retail plus 12 owned workshop script modules. The separate
focused test type-check 3 also passes. Source run 18 is the final composed behavior
check; the build's type-checks do not stand in for additional runtime tests.

That earlier Source behavior runner kept the 512 MiB old-space heap, 8 MiB semi-space
and 1 GiB data cap. A minimal Node diagnostic measured a 512 MiB lazy RWX code
reservation under JIT: VmData was 608,312 KiB, versus 83,656 KiB with
`--jitless`, at similar roughly 45 MiB RSS. That reservation counts against the
data cap. A temporary CJS form of the same test harness therefore ran with
`--jitless`; it does not enlarge the limits or substitute owned fixtures for
the actual Source server. That verified interpreter behavior only. It does not
establish default-JIT acceptance, responsiveness or a performance improvement.

The preceding verified baseline passed 239 tests across fourteen files in
nineteen sequential processes. Its six owned transaction cases each ran in a
fresh process. That delivery's actual Source scenario and focused checks were
separate from these historical counts:

| Area                                                       | Passing tests |
| ---------------------------------------------------------- | ------------: |
| Original AI kernel and flag chronology                     |            29 |
| Numeric equipment selector                                 |            15 |
| Authority AI integration                                   |            20 |
| Owned AI activity                                          |            17 |
| Network AI                                                 |             3 |
| NPC birth/checkpoint behavior                              |            27 |
| Owned native equipment transaction                         |             6 |
| Inventory, lifecycle, transfer and coordinator regressions |           122 |

The selector tests include changing choices and list order, fresh location
reads, target forwarding, overflow, ties, synchronous rollback and asynchronous
port refusal. They verify numeric host behavior; they do not establish retail
NPC equipment activation.

The transaction tests cover a real slot change and list reorder, current and
older checkpoint images, forged and stale continuations, an actual late apply
fault followed by rollback and retry, and revocation after a genuine drop.

That baseline's TS7 production build and test type-check passed. The build compiled all
2,399 retail and 12 owned script modules. The runtime tests precede a corrected
TypeScript assertion signature; Node and esbuild independently emit identical
JavaScript before and after that annotation-only correction.

The preceding baseline receipts are retained privately under
`local-data/test-results/2026-10-23-npc-equipment-maintenance/attempt1/`.
The final Source, build and focused-type receipts are under
`local-data/test-results/2026-10-23-source-npc-equipment/attempt1/`.
Initial native selector exports are under
`local-data/research/2026-10-23-source-npc-equipment-maintenance/attempt1/`;
later reached wear/effect exports and closure evidence are under
`local-data/research/2026-10-23-source-npc-equipment-maintenance/attempt2/`.
Neither the earlier tests nor this bounded interpreter scenario establish
complete Source gameplay, default-JIT acceptance, Wine parity, rendered-equipment
acceptance, full agendas or a performance result.
