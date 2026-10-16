# Original inventory recipes and stock refresh

The shared formats package parses decoded inventory-source MES rows. The server
has a transaction-based stock-refresh kernel in
`src/server/trade/OriginalStockRefresh.ts`. These implementations do not yet
enable retail merchant restocking. Retained non-Gold births, native ground drops
and combined checkpoint restoration now exist. Ordinary native transfer and
source-backed Container insertion/Gold are connected; creation side effects and
native viewport/vicinity services still need a complete refresh adapter.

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
Checkpoint schema 29 saves the item declarations and native poses.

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

Retail admission still requires the complete refresh host: creation side effects,
native viewport/vicinity services and general decay events for eligible outcomes.
Creation review identifies two remaining native state differences: tile-derived
Wading (`00444270`) and the Dynamic flag on newly allocated original-profile
Gold. Non-Gold births already add Dynamic; Gold still uses the startup prototype
flag matcher, so its birth/restore lineage and matcher must be extended together
without changing fixed source Gold. Null script/light fields close those branches
for the selected 39 templates, not every branch of `00442260`.
Native item and Gold births also need a client replica/ART projection: the current client
lifecycle roster admits fixed authored Generic objects and cannot yet accept
these dynamic Food/Generic/Written allocations. The stock insertion witness is
headless; do not enable regeneration in a connected game before that bridge exists.
The selected prototypes have proved empty hooks; this grants no general scripted
creation permission. Verify the real authority, checkpoints, rendering and Wine
behavior before enabling merchant dialogue/UI or automatic retail regeneration.
