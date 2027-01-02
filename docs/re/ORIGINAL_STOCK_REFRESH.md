# Original inventory recipes and stock refresh

The shared formats package parses decoded inventory-source MES rows. The server
has a transaction-based stock-refresh kernel in
`src/server/trade/OriginalStockRefresh.ts`. Retained non-Gold births, native ground drops
and combined checkpoint restoration now exist. Ordinary native transfer and
source-backed Container insertion/Gold and direct source5 generation are connected.
`AuthorityOriginalStockRefresh` now binds saved due dispatch to this exact
source5 closure. It requires the complete captured72-NPC source census, the
private retained generator universe and unchanged healthy source fields. Only
the captured stock's type22 events are admitted on restore; NPC timers remain
outside this saved profile. Recursive source0 NPC refresh is a genuine no-op.

Visibility explicitly uses `approved-interest-regions-v1`, following the
authoritative PC with a fixed1280×900 region. It does not claim the original
camera/hover viewport. Source stock ART, hotspot, offsets, scale and dry branch
are byte-backed. Vicinity uses the recovered inverse projection, ordered corner
bounds and native map clamps with the named fixed-window policy. The inclusive
tile bounds are not interchangeable with a universal Chebyshev distance20:
the positive20 edge can be excluded. One eligible source substitute makes
encounter order unobservable only while the complete current census is proved.

## Recipe parsing

`parseOriginalInventorySourceRows` preserves the native MES iteration order and
requires continuous identities starting at 1. The caller supplies exact decoded
ASCII values and both prototype validators; this parser does not define MES
brace/comment rules, select VFS repositories or authorize source content.

Native `strtok` alternates colon, comma and ASCII-space delimiters. Names retain
their spaces. The first numeric pair supplies signed Gold bounds; following pairs
supply chance and basic prototype. Decimal-prefix conversion wraps as signed
32-bit arithmetic. The parser preserves duplicate entries and chance values,
including 0, 100, negative and greater-than-100 values. Every occurrence is
validated in native range-then-handle order. Buy eligibility is a separate parser
with the first-token `ALL` case and ordered prototype entries.

Limits are 1,999 payload bytes, 69 name bytes and 300 item entries. The parser
returns immutable values and rejects asynchronous validators synchronously while
consuming their later rejection. Generated retail recipes remain private inputs.

## Scheduling and due dispatch

`schedule` implements `004641A0` / `004640C0`: null, unsupported holder types and
source 0 preserve the old queue and RNG. Eligible Container/NPC holders cancel
all of their existing type-22 events, draw once from 43,200,000–86,400,000, then
enqueue one saved game-time event. Multiplayer right-shifts the drawn delay by
two. The original LCG's 15-bit sample makes the actual singleplayer range
43,200,000–43,232,767 ms. The kernel requires the world's original saved RNG
profile and uses the same draft and queue as SCR callbacks.

Due dispatch implements `00464180` / `00463C60`. It checks current source, death
and recursive PC-leader state. Independent containers bypass visibility and
substitute lookup. Other containers use native RECT8 and the item viewport;
overlap defers by scheduling again. Rectangle comparisons are strict signed32
operations, including native overflow; touching edges do not overlap.

Offscreen containers scan the original ordered NPC vicinity. The first native
substitute accessor match ends the scan, even if that NPC is dead. An eligible
match refreshes the NPC before the container. A source-0 NPC does nothing; the
container still generates. No match consumes the event without rescheduling.
The kernel supplies no guessed rectangle, modern camera AABB, ID/distance sort
or raw-field substitute lookup.

## Reset and generation

`generate` implements `00463E20`. It captures the source number before reset,
then reads the holder's post-reset location for generation. Direct generation
with source 0 still resets; a due callback with source 0 does nothing.

Reset `00463B30` captures the holder location once. It rereads the current ordered
list/count on every iteration. Persistent items advance the index. Other entries
are force-removed with NPC maintenance and RemoveItem28 notification, dropped at
the captured location, then passed to high-level Destroy2. NoDrop, Transfer32
and Get4 do not gate this forced removal. A Destroy2 veto leaves the real item
on the ground. Native drops may overlap each other and the holder. This ordering
differs from ordinary high-level destruction, whose Destroy2 veto comes first.

The Gold draw precedes all item rolls. Only positive Gold is granted. Every
ordered entry draws 1–100, including duplicate prototypes and chance 100. A
successful roll uses normal prototype creation and creation hooks before normal
transfer. Failed creation continues; failed transfer invokes high-level destroy.
NPCs finish with native best equipment. SpawnOnce uses the host's verified native
seed inputs and the draft's trusted seed operation, then clears the source and
only its SpawnOnce flag after generation. The editor and multiplayer-client
branches preserve their original early returns.

All host writes must enlist in the same transaction. A fault rolls back the
queue, RNG and effects together; no host may publish independently. Host calls
must be synchronous. Recursive generation and reset loops have explicit work
limits so malformed hooks cannot run indefinitely.

## Evidence and remaining authority work

Primary functions are `004BF640`, `004BF7B0`, `004BFAA0`, `00463B30`, `00463C60`,
`00463E20`, `004640C0`, `004641A0` and `00464180` in supplied EXE SHA256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Additional read-only Ghidra exports on October 16 confirm the native vicinity
and creation bridges (`00440FF0`, `00440B40`, `0043CBA0`, `00442130`).

The private installed-source census parses 123 recipes containing 3,600 ordered
entries and resolves 647 referenced prototypes. Herbalist source 5 contains 46
entries using 39 distinct Food/Generic/Written prototypes. All 39 selected
prototypes have empty native script attachments; 72 selected ART identities
resolve to exact installed payloads. This establishes source availability and
structural parsing, not native process-local handles or rendered ART parity.

One current Wine-copy PRO differs from the preserved oracle-manifest original
in 16 serialization bytes; their decoded gameplay fields are equal. Both byte
sets and hashes remain separate. The case-insensitive census also includes the
original lowercase module patch missed by an earlier uppercase glob. It supplies
none of the requested recipe, prototype or ART members. Earlier no-patch claims
are superseded; no originals or production source candidates were changed.

Native vicinity uses the current iso-window dimensions, screen/location
conversion, sector rows and native find-list encounter order. Creation runs
`00442260` hooks before host replication and transfer. Lower-level geometry and
allocation remain required host capabilities; the kernel does not claim that a
modern renderer or bare ECS allocation reproduces them.

`OriginalInventoryRecipeContent` binds the selected recipe's complete ordered
entries, source prototypes, null script attachments and decoded ART footprints.
The private source-data loader witness checks all 46 entries, 39 prototypes and
72 ART payloads, keeping current and pristine PRO hashes distinct. Runtime
prototype initialization must also cover missing converted prototypes and the
native null-parent/zero-location aliases; arbitrary extra fields are rejected.

`AuthorityItemBirths` retains exact source allocations. It shares one registration
and ownership commit with Gold, supports same-process and fresh checkpoint loads,
and revokes discarded or superseded source witnesses. Native ownership stores
independent parent and pose state, supports overlapping drops and tombstones,
and resets inactive future items to their birth baseline for deterministic replay.
Checkpoint schema 31 saves terrain-bound item and Gold declarations and native poses.

`AuthorityWholeItemTransfer` runs Get4/Transfer32, native permission/grid checks,
current-parent removal and direct insertion in the same script draft. Removal
compacts the source list, updates caches and performs NPC CheckWield before
Remove28; insertion appends densely and performs target CheckWield before
Insert21. Notification false does not veto. A private same-draft removal token
can complete directly into insertion without drop/pickup or pose writes.
Malformed or superseded continuations fault the whole draft. Permission vetoes
and ordinary rejection retain permitted preceding script effects.

The merchant host pins the exact captured Container and all its source fields.
Only the independent ownership participant can replace its approved inventory
array, order and count. The Container uses the native 10-by-96 grid; its insertion
does not consult critter carry weight, aptitude or capacity. Gold uses the first
real inventory pile and requires no critter cache. The authority admits ordinary
source5 Food/Generic/Written insertion only into that stock, including pending
births; it does not grant arbitrary item or recipient permission.

Ghidra `00468010` confirms ordinary held items cannot decay except inside basic
prototype 3023 (runtime 3043), the junk pile. The stock path excludes that holder
and faults if Insert21 leaves a ground, destroyed or other-holder outcome. The
general transfer adapter requires explicit decay capabilities; a saved native
type-25 decay service remains unfinished. Same-item mutation during unfinished
Remove28 faults instead of reviving or silently reparenting a tombstone.

Original-profile Gold and non-Gold births derive Dynamic/Wading from hashed SEC
tile IDs and MES metadata, respecting DisallowWading, and carry private lineage
through restore/replay; fixed Gold remains strict. Runtime
stock admission requires the exact byte-proved dry stock tile. General drops
between wet and dry terrain still need a corresponding ownership terrain policy.

`OriginalItemBirthTerrain` accepts either version1 explicit tiles or version2
complete sectors. Version2 uses `sectors:[{mapId,sector,tileNames}]`, with the
same hashed file references as version1; SEC filenames supply native sector
coordinates. It verifies every distinct ground AID, retains compact ground and
metadata tables and lazily caches at most 4,096 immutable point witnesses. Intake
is bounded to 64 MiB and 4,096 sectors. Lookup order and eviction do not change
identity; version1 point/catalog identities remain unchanged and version1 does
not grant coverage of undeclared peer tiles. A current-source private witness
checks all 4,096 tiles of the captured shop sector; its 460 metadata-0 and 3,636
metadata-16 tiles are all dry. Wet creation remains covered by authored native
byte fixtures and the reviewed executable semantics.

Restock visibility now requires an explicit policy. `original-item-viewport-v1`
retains RECT8, item viewport and the four signed32 native comparisons.
`approved-interest-regions-v1` accepts zero or more server-owned regions and
ordinary positive rectangle intersections. The shared authority helper supplies
fixed 1280×900 regions around controlled actors; observers and client cameras add
none. The production generator uses that same helper. This policy establishes
the renewed engine's visibility rule. The automatic stock due adapter now binds
it to the captured source stock; original hover/window parity remains unverified.

Further read-only exports establish that `0040DA20` accepts only native type15
(PC), and `0040D9F0` compares a nonzero complete object handle against the two
global handle words. Thus the PC-only blocks of `00444270` do not apply to these
Food/Generic/Written/Gold objects. `004604F0` invokes an optional registered
callback. These facts do not authorize invented party, target or UI services.
Null script/light fields close those branches for the selected39 templates,
not every branch of `00442260`.

Protocol8 introduces a separate native item presentation catalog and per-connection
disclosure history. First publication requires committed ground placement on the
active map. Items created and inserted into private stock in one draft remain
unannounced. Known hidden, destroyed and inactive identities retain their last
public pose; reconnecting audiences start without that history. Public documents
contain Base/Visual only, excluding ownership, quantity, attachments and source
provenance. Native rows explicitly leave the legacy Generic-only projections.
Protocol8 retains at most 4,096 disclosed identities per connection, including
hidden, destroyed and inactive rows; never-disclosed private items consume no
audience budget. Exceeding that budget retires only the affected connection,
clears its history and requires a fresh join. An initial over-budget roster
rejects before joining rooms. A synchronous snapshot enqueue failure also
retires that connection, while later recipients still receive committed state.
Shared source-validation failures remain errors and are not treated as audience
capacity faults. Larger persistent populations still need a future resync policy.

Owned native and generated-NPC display objects are destroyed after their tracked
ART and scene work settles. Shared atlas textures and static adopted source
objects remain intact; retirement checks exact pooled component ownership first.
The separate Linux Electron item witness passes original ART texture hashes and
ten live-stage pixel comparisons across four real born replicas, including a
validated checkpoint offset, private/hidden/destroyed states and inactive rewind.
Early and late observers learn only permitted identities/poses. All four owned
sprites are destroyed and removed from their registries on teardown, while shared
textures remain intact. Application errors and failed requests are empty; all
27,470 pinned inputs remain unchanged. Static source proofs run before the live
world to keep the existing diagnostic limits. Receipt:
`local-data/research/original-stock-refresh-2026-10-16/authority-item-runtime/native-render-harness-v1/runs/run8/launch-report.json`.
This is an X11/ANGLE/SwiftShader check, not Wine or performance certification.

`AuthorityOriginalStockGeneration` binds the existing reset/generate kernel to
the exact reviewed source5 stock. It preserves ordered rolls and duplicate
entries, uses actual force-removal continuations, and commits Gold, native births,
transfers, hooks and RNG through one draft. Persistent items survive preserve-reset;
Destroy2 vetoes leave real ground items. Discard revokes entity-owned grid and
identification proofs before pool reuse. Generation checks activity in its current
draft, allowing exact retained replay without weakening immutable source lineage.
The adapter holds a frozen service binding and rejects substituted services,
changed source/terrain, reentrant generation and unsupported source branches.

Trusted host code can use `server.stockGeneration.generate(draft, invocation)`
inside `server.scripts.engine.prepareDraft`, commit and flush the transaction, then
call `server.publish()`. This API creates no merchant purchase command or automatic
timer. Retail automatic refresh still requires native viewport/vicinity services
and general decay events for eligible outcomes.
The selected prototypes have proved empty hooks; this grants no general scripted
creation permission. The verified authority/checkpoint/render cases do not enable
merchant UI or automatic due dispatch. Their remaining native services and Wine
behavior comparisons still require separate admission.

The earlier private original-data direct-generation witness passed with all 361 bundled
implementation inputs matching that working tree. An independent 47-draw oracle
selects 24 items and 805 Gold, replacing the captured 28-item stock in one shared
25-allocation registration while preserving the PC's 400 Gold. It checks native
grid/source flags, omission of private IDs and quantities, exact late-fault
rollback and proof revocation, and baseline rewind followed by exact-instance
replay without replacement allocations. One world peaks at 493,772 KiB RSS under
a 512 MiB old-space / 1 GiB data limit. Its receipt is
`local-data/research/original-stock-refresh-2026-10-16/authority-item-runtime/attempt2/direct-generation-witness/run2/report.json`.
This remains a trusted host API check; no ordinary merchant interaction or
automatic due event is claimed.

A fresh current-source witness also passes after the publication and lifecycle
fixes. Its captured initial RNG seed selects 32 items and 959 Gold through the
same 47-draw oracle, using one 33-object Gold/item registration. It preserves the
PC's 400 Gold, replaces all 28 original stock items, proves private publication,
late-fault rollback and revoked pool proofs, then rewinds and replays every exact
instance without replacement allocations. All 361 freshly bundled implementation
hashes and the unchanged 174 candidate/174 source inputs match before and after
the one-world run. Registration inspection is read-only; no runtime methods are
replaced. Peak RSS is 489,284 KiB under the same diagnostic limits. Receipt:
`local-data/research/original-stock-refresh-2026-10-16/authority-item-runtime/direct-generation-current/runs/run1/witness/run1/report.json`.
