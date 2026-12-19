# Original object references

The original loader stores permanent ObjectIDs on disk and converts owned
reference fields to process-local handles after loading. Shared components
implement the byte conversion and permanent-ID cache operations. The authority
also binds admitted original-source identities to its selected ECS allocations.
These immutable baseline bindings remain separate from mutable runtime
ownership and native ground-query capabilities.

## Converting a reference

[`OriginalReferenceConversion.cts`](../@openarcanum/original-formats/src/maps/OriginalReferenceConversion.cts)
exports `convertOriginalObjectReference(bytes24, lookup)`. It snapshots the
input before invoking a synchronous lookup callback and returns frozen input
and output IDs, a status and a `written` flag.

| Input / lookup result                      | Effect                                                                      |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| Initial kind 0                             | Skip lookup; preserve every byte; `unchanged-null`, no write                |
| Non-null ID, valid nonzero handle returned | Set kind to -2 and write low/high handle DWORDs at offsets 8/12; `resolved` |
| Non-null ID, null or zero handle returned  | Set only the signed 16-bit kind to 0; `unresolved`                          |

Padding and all untouched union bytes survive. Failure does **not** zero the
union: both scalar `0040BDB0` and sparse callback `0040BFC0` preserve the other
22 bytes. Their assembly stores are authoritative where decompiler aliasing
suggests a wider write. A successful conversion remains a write when its bytes
were already equal. Lookup faults propagate separately from unresolved IDs.

The callback owns target lookup and handle validity. This primitive does not
create handles, perform a sector query, validate pool generations or provide
an atomic world transaction. Async callbacks/results and invalid handle data
reject. Ordinary pointer-null fields are outside this single-ID API and must
be skipped by the containing object pass.

## Permanent-ID cache

[`OriginalPermanentIdCache.cts`](../@openarcanum/original-formats/src/maps/OriginalPermanentIdCache.cts)
exports `compareOriginalObjectIds` and a world-local `OriginalPermanentIdCache`.
The native cache uses binary search and key-equivalent insertion/update. A
lookup returns a nonzero cached handle only when its supplied pure validity
check accepts the current allocation. Destroyed/Off flags are not cache
validity filters; the positional fallback has separate query filtering.

The comparator first orders the **signed** 16-bit kind. Equal kinds compare:

| Kind                 | Payload ordering                                                          |
| -------------------- | ------------------------------------------------------------------------- |
| Prototype            | Unsigned DWORD at offset 8                                                |
| GUID                 | Unsigned DWORD at 8, WORDs at 12/14, then bytes 16 through 23             |
| Position             | Unsigned Y at 12, unsigned X at 8, signed TEMP_ID at 16, signed map at 20 |
| Other admitted kinds | Equivalent without comparing payload                                      |

All six padding bytes are ignored. This is permanent-ID table ordering,
**not general equality of live handles**: the native comparator has no handle
payload branch. Unknown wire kinds and zero GUIDs reject at the shared decoder
boundary. Zero-GUID rejection is a modern admitted-domain restriction, not a
claim that the native comparator rejects those bytes.

The cache captures keys and handle pairs, updates an equivalent entry's handle
while retaining its original key, and rejects reentrant access during validity
checks. Its configurable maximum of 100,000 entries is a modern admission
bound. `clear()` is a modern teardown operation. The supplied executable's
permanent-ID removal entry point is a no-op, as verified below; this class does
not implement pool allocation, handle retirement or positional fallback.
Instances share no process-global cache state. Asset-converter modules reexport
both components.

### Native pool lifetime findings

Four fresh primary exports use private byte-for-byte Ghidra project copies.
The first three reuse exact existing function metadata; the fourth derives
bounded initialization/request metadata and reuses the growth function.
Every exported function and raw window matches the supplied executable.
All postguards and postexit finalizers pass; all nine original project files,
including the user index, remain unchanged.

`00408710` calls allocator `004E4E60`. Its first guard tests the live counter
`006036C4` for **equality** with `0x200000` (2,097,152), calls `0052BE60(0)`
and returns zero on that branch. Normal allocation obtains a slot through
`004E5640`, constructs its handle with the current global generation
`006036B0`, and passes that generation to `004E5980`. It increments the global
DWORD and resets it to 1 when the signed result exceeds `0x7FFFFF`.

The separate requested-handle branch runs when either DWORD at
`006036F0/006036F4` is nonzero. It retains that handle, writes status `0x48`,
restores generation `(handle >> 3) & 0x7FFFFF`, increments `006036C4`, decrements
`006036D0` and clears the request pair. It does not advance the global
generation. The separately recovered `004E5530` admits existing released slots
or creates released placeholders, and sets that request pair.

Release wrapper `004E4FB0` extracts the slot through `004E5900` and calls
`004E56A0`. That body calls `004E5770(index)`, decrements `006036C4`, passes
generation zero to `004E5980`, then writes status `0x50`. Object deallocation
`00405BF0` first removes a nonprototype's Find node, calls the permanent-ID
removal entry for a non-null own ID, releases field/transient storage, unlocks,
then releases the pool slot. **`004E52F0` is exactly one `RET`: it does not erase
the cache entry.** Later lookups must validate the retained handle; a later
equivalent-key insertion can replace it. `004097B0` also confirms that prototype
reads use the same allocator and register non-null own IDs, without instance
Find insertion or the instance unresolved-reference flag.

The subsequent batches close slot acquisition `004E5640`, free-index append
`004E5770`, generation storage `004E5980`, initialization `004E4CD0`, requested
admission `004E5530` and growth `004E56E0`. Ordinary free reuse is LIFO. The
setter preserves the low status byte and replaces the generation bits.
Initialization sets capacity/counters explicitly and derives an odd generation
from the returned word of `0058B846(0)`; that provider's clock domain remains
unproved. Requested allocation does not reorder an existing released slot in
the free array, so duplicate entries and live headers in the free prefix are
possible and preserved by the implemented snapshot.

[`OriginalObjectPool.cts`](../@openarcanum/original-formats/src/maps/OriginalObjectPool.cts)
now implements the pure numeric machinery. The authority's separate
`scoped-runtime-references-v1` registry uses per-map virtual pools, modern seed
1 and selected-entity Manager leases; its prototype scope is source-required
only. Modern leases are not native pool handles or generations, and native
slot retirement need not destroy a modern entity's stable identity. This is
initial source registration, not native world bootstrap or mutable generation
checkpointing. [Pool documentation](ORIGINAL_OBJECT_POOL.md) records the complete
mechanics, safe admission boundaries and remaining runtime scope.

Private receipts under `local-data/research/original-ground-queries-2026-10-17/`:

- `original-pool-primary-attempt1/report.json`, SHA256
  `ba4c31bca226aaa6c7493ca19d546156e8a6084d9f30c8ddd8443e997a5e750f`;
  `original-pool-derived-project-attempt1/derivation-verification.json`, SHA256
  `0c1238ac142742d0808dbe5d4a3dff34b56a69437021632a328062c7037d4796`.
- `original-pool-primary-attempt2/report.json`, SHA256
  `f1d95e228fe35c8579c8e44f610ae57de4382b79dc9a7f330beb15c864d99871`;
  `original-pool-derived-project-attempt2/derivation-verification.json`, SHA256
  `e1b189b05aa0bb5d77241a12b0b9a79765ea602c5f170769540545bebbfdee7d`.
- `original-pool-primary-attempt3/report.json`, SHA256
  `c7e02a70e626e66ef9d5872b45a27087c449ade7e3ca6c0183bfdf9be2106bcf`;
  `original-pool-derived-project-attempt3/derivation-verification.json`, SHA256
  `1ff70eeef78cf2f22628dbaa6e936c7e9f90cabd27380e4d1901f8f188b3614b`.
- `original-pool-primary-attempt4/report.json`, SHA256
  `f0be8a6173260eff9f70b788a6ea98ef15b654a3286130a0ea46b6fae63f0f35`;
  `original-pool-derived-project-attempt4/derivation-verification.json`, SHA256
  `3c382be146eb0fe54577fd0ad151c1bc8399875104ea6d1cbf571bcd80dc268b`.

## Object-pass requirements

Native `00406520` checks InternalFlags `0x14C` with mask `0x1`, converts scalar fields
through `0040BDB0`, then sparse fields through `0040BE70`, then clears that bit.
Both conversion paths require TYPE validity and the own-override mask tested
by `0040D320`. Inherited prototype references must not be promoted into owned
lookup requests. Original `Obj.h` also specifies that transient fields are
excluded. TEMP_ID `0x148` is transient, not a serialized field to search.

Recovered `0040A8A0`/`0040BAC0` initialize reference-field lists by ascending
normal field ID, with scalar kind `0xC` before array kind `0xD`. Their complete
reference sets match the shared schemas: scalar IDs
`70, 80, 88, 230, 232, 233, 234, 235, 236, 281, 283, 284, 294` and array IDs
`60, 238, 241, 297, 304`. The array enumerator scans set bits in ascending
word/bit order, retaining sparse logical slots. Its callback reads process
globals for the current array and callback; native nested enumeration is not
equivalent to an independent stack-local iterator.

[`OriginalObjectReferences.cts`](../@openarcanum/original-formats/src/maps/OriginalObjectReferences.cts)
provides `restoreOriginalObjectReferences({typeId, ownFields, internalFlags}, lookup)`.
The input contains only own overrides and separately supplied transient flags.
The result is a detached frozen field view, ordered reference writes and an
operation trace. It preserves inherited absence, explicit null pointers,
initial null IDs and sparse holes. A successful enabled pass clears mask `0x1`
in its returned transient flags; lookup faults return no restoration result.
The original record, its masks, byte hash and source provenance remain separate.

The host contract is synchronous cache-only lookup, with field ID/name and
sparse slot supplied to each request. Recursive containing passes reject as a
modern admission rule. The helper does not reproduce the native process-global
enumerator's reentrancy behavior or roll back effects inside a host callback.
Its bounded plain-data validation also applies when the conversion gate is off.

`004E50E0` tries the permanent-ID cache first and validates the cached handle.
A GUID miss returns null. A positional miss can query a sector only outside
editor mode and when its map matches the current map. It uses static mask
`0x2000B`, requires exactly one acquired sector, scans native order for matching
runtime TEMP_ID, then inserts the cache entry and looks it up again.

This path can load sectors, encounter the global recursive-lock gate and
perform nested object postprocessing. Base SEC loading postprocesses each
record before assigning its TEMP_ID and inserting it into the loaded tile
list. Looking up against the final complete sector census would therefore
change earlier misses into later successes. Source records alone are not a
registry of live handles.

## Actual-data audit

Fresh read-only censuses rebuild the previously verified source states and
keep owned, effective and prototype references separate:

| Supplied state                          | Owned non-null references                             | Other relevant facts                                                  |
| --------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| ShopMap: 41 active mobiles              | 79 GUID references join active mobile allocations     | No positional references                                              |
| Arcanum: 7,423 active mobiles           | 10,485 GUID references join active mobile allocations | No positional references; six Teleported objects, all supplied by MDY |
| Twelve retained raw SECs: 2,773 records | No owned reference fields                             | All records classify static; no Teleported objects                    |

The SEC phase freshly hashes the retained raw copies and 685 PRO suppliers
against the earlier source-plan/payload census. It does not select installed
VFS suppliers again. Candidate GUID joins establish source closure, not live
native cache/handle membership. Original bytes, parser dependencies and exact
loose directory observations remain guarded before/after every phase.

Reports are retained privately under
`local-data/research/original-ground-queries-2026-10-17/`:

- `native-mobile-reference-census-attempt1/shop/report.json`
- `native-mobile-reference-census-attempt1/arcanum/report.json`
- `native-sector-reference-census-attempt1/arcanum/report.json`

## Authority source bindings

`AuthorityServer` captures `source-reference-bindings-v1` before mutable startup
work. Versions 2 and 3 index their complete mobile source universe; version 3
also retains retired allocation epochs. Version 1 exposes its selected source
scope and labels unknown GUID targets as outside that scope. Non-null inherited
defaults and unsupported ID kinds reject admission.

[`OriginalGroundReferences.ts`](../@openarcanum/agate/src/server/authority/OriginalGroundReferences.ts)
exposes frozen targets, per-map summaries and `fields`, `scalar` and `array`
views. They retain original ObjectID bytes, sparse logical slots, own-field
status and null-pointer/null-ID distinctions. Active unselected targets have
`sourcePath: null` and acquire no ECS, script, query or transfer capability.
Private source-table cache tokens are modern indices, not native pool handles.
The v2 path expands prototype fields one record at a time to avoid retaining
another complete resolved world.

`assertProjected` checks the exact initial Manager, map, entity, component and
numeric prototype allocations, then the projected parent, inventory and cache
aliases. `OriginalGroundOwnership` consumes that same branded world binding.
Manager allocation leases also reject release/reacquisition of the same pooled
Entity, including a restored ID and old component aliases. `assertBindings`
checks each selected lifetime; unlisted item reviews check both item and owner
lifetimes. These checks supplement the immutable source proofs. They do not
replace them with mutable runtime references or native handle claims.
An omitted static alias is accepted only when its byte-backed baseline is null
or empty and the projected document also omits it. Missing non-null aliases
reject. Checkpoint restoration and legitimate transfers do not rewrite these
original baseline edges; current ownership remains the inventory service's
responsibility. Initial projection assertions must not be reused to validate
legitimate later ownership state.

Binding identity includes its version, map proof identities, source scope and
edges. It contributes to server content identity only when original sources
are enabled. Teardown removes the binding validation state and clears its entity, field and
cache maps. Returned methods are created outside the world-capture scope, so a
retained disposed binding cannot retain the old Manager or source proof. Its
frozen summary metadata remains readable; all read and validation methods reject reuse.
Inherited null-ID views are frozen too. This layer does not establish native
pool generations/traversal, SEC registration, Find-list order, ground
membership, Teleported event order or full loader parity.

## Teleported events and remaining bootstrap work

The global `00410C50` postpass converts nonstatic references, then separately
checks every instance's effective Teleported flag. It queues type 32 and
clears that flag using the captured FLAGS value. The queue wrapper adds one
Game-Time millisecond; it does not invoke the handler inline. Equal due-time
insertion precedes existing equal events, so dispatch order depends on actual
pool traversal rather than source-file order.

Type 32 reaches position refresh through `0043EAC0` and `00444270(...,2)`.
That refresh includes terrain/wading and player/map state. It is not a script
Teleport hook or an appearance-only no-op. The six supplied MDY objects make
this a reached dependency of that saved state.

The PC/NPC refresh branch also reaches tile Use scripts through `004C0980`.
The [tile-script primary export and runtime contract](ORIGINAL_TILE_SCRIPTS.md)
prove that it invokes a copied Script header, then passes the original tile
record to the setter when the copy changes. Flags, counters and script removal
therefore do not acquire ordinary object-attachment persistence; the stored
original header is written back and node/list modified flags are set instead.
The authority stages that modification marker with script effects. This tile
service does not implement queued type-32 dispatch or the other PC/map/light
branches of position refresh.

The ordinary local-PC crossing branch now also has the separate
[sector Use service](ORIGINAL_SECTOR_SCRIPTS.md). Its modified three-word
header persists; it must not inherit tile execution's original-header quirk.
The original notification subsequently snapshots the dense follower array and
invokes each current physical NewSector (`27`) attachment in that order. The
admitted party profile preserves that array order. The
[follower coordinator](ORIGINAL_FOLLOWER_SECTOR_SCRIPTS.md) now implements this
fanout without substituting nearby, travelling or counted-follower filters.
Sector Use alone does not implement the notification's remaining delegates.

### Recovery and terrain prerequisites

The successful three-function primary export is retained privately at
`local-data/research/original-ground-queries-2026-10-17/original-position-refresh-prerequisites-primary-attempt1/`.
Its report SHA-256 is
`e7f0b2aca8c55d3c0a70213450b06ec4fbef3d6b6bccd616747cac1d7bf024aa`;
the postexit finalizer is
`original-position-refresh-prerequisites-derived-project-attempt1/derivation-verification.json`,
SHA-256 `90b95feac665b182dcad2f3be0c71ca4b7c67088d952270405404b1bc2f0daf7`.
All three exact bodies/raw windows match the supplied PE, all 59 frozen inputs
and nine original project files remain unchanged, and only the disposable copy
was opened. Existing Java/data/CPU/time bounds remain in force.

- `00443F80` receives a 24-byte saved ID, location at offset 24 and map at offset
  32. A nil ID clears the output handle and succeeds. A nonnil ID with zero
  location skips the map/query gate. With a nonzero location, map mismatch
  clears the handle and fails; matching map calls `004407C0` with that location
  and mask `0x3FFFF`, then releases its list through `004410E0`, before passing
  the full saved ID to `004E50E0`. A zero lookup result fails. Generic cache-only
  recovery cannot omit this positional query/list phase.
- `004D70B0` derives and locks the sector. Failure returns `FFFFFFFF`; success
  computes the tile index, reads its AID at `SEC + 0x20 + index * 4` and unlocks.
  The retained sinkable chain treats the native failure sentinel as dry. Missing
  coverage in a modern partial source catalog does not prove that native sector
  locking would fail and must not silently clear Wading.
- Wading is mask **`0x00020000`**. Its `0043D0E0` set path performs ordinary
  FLAGS OR, preserves the current RENDER_FLAGS word and invalidates rectangle
  kind `7` before/after. The special `0x00100000` branch that clears render mask
  `0x02000000` belongs to **DontLight**, not Wading. The refresh caller later
  writes its earlier captured RENDER_FLAGS field `0x147`, masked by
  `~0x06000000`; do not replace it with LIGHT_FLAGS or a later re-read value.

These bodies close static prerequisite questions. Positional loading, native
queue validation/ordering, render invalidation and the complete refresh remain
runtime obligations. Immediate follower `27` dispatch must not inherit the
separate time-event validator's Destroyed suppression. Neither the wrapper nor
dense follower enumeration adds an ordinary Off/Destroyed/map filter; the
central invoker's NPC/trap gates remain distinct requirements.

The next bootstrap layer must bind live allocation generations/cache entries,
restore references in the proved phase, preserve registration/Find history and
install final reviewed native lists against exact live entities. The existing
owned ledger's history initializer cannot replay deleted raw epochs against
final hydrated objects. Native initialization needs its own source replay and
final-state admission, with queued events and their later handlers retained.

The cache-only GUID conversion result can be independent of object traversal
when all targets are already valid: it writes only each host's own references.
That does not make the entire Teleported postpass commute. Native VFS selection,
event ordering, positional loads and full world startup remain separate from
the kernels and source audits above.

## Native evidence

The guarded sixth export supplies the exact permanent-ID comparator, cache
lookup/update and sparse bit traversal. Its missing loader metadata is recorded
as an incomplete export. The seventh export recovers four bounded functions in
a fresh byte-for-byte project copy, with automatic analysis disabled. Every
exported instruction matches the supplied executable. The final guard verifies
that all nine files of the original Ghidra project remain unchanged, including
its user index. The derived database and its receipt are retained separately.
Earlier incomplete attempts are preserved; a zero process exit alone is not
treated as successful evidence.

## Current binding verification

The full TS7 production build passes for 929 authored files, all 2,399 retail
and nine owned scripts, including test typechecking. All 321 focused cases pass
across 25 sequential processes. Thirteen new cases cover byte-preserving
bindings, source-only targets, v1 scope, v3 replacement epochs, static null
aliases, exact allocations, world isolation, immutable baseline state,
checkpoint restoration and disposal. Test processes retain the 512 MiB heap,
8 MiB semi-space and 1 GiB data limits; peak RSS is 299,200 KiB.

A fresh headless startup uses the unchanged retained twelve-sector v2 module.
It binds all 10,474 non-null references across the 7,417-record aggregate and
retains 7,001 active mobile targets outside the selected ECS region. Its 3,189
selected source allocations include 2,773 static records. All selected aliases
match, with zero unresolved/unsupported/outside-scope edges, 93 valid owners and
303 listed items. One idle map AI controller has zero brains and clock zero.
There are no network listeners, simulation ticks, renderer or save writes.
Teardown releases the proof, binding, world and caches. The run completes in
8.70 seconds with 480,972 KiB peak RSS under the unchanged diagnostic limits.
This base-aggregate check is distinct from the 7,423-object MDY audit above.

Current receipt:
`local-data/test-results/2026-10-17-native-reference-bindings/run3/verification.json`,
SHA256 `72c0af959c6a8656805eb78a80cafdaa36eff6f78de97f22e040db1e821b6baf`.
It checks implementation/test inputs, actual source startup and retained module
bytes, and preserves failed checks. The initial static-alias guard error, the
sandbox's localhost denial, an incorrect pilot assumption about idle map AI
and a receipt helper's optional-size handling remain recorded separately from
the passing checks. No full-suite, rendered-game or campaign acceptance is
claimed for this source snapshot.

The isolated WineDbg comparison failed before GDB attachment with an access
violation in the debugger. The failed run and bounded diagnostics are retained;
all attempt processes stopped and original installation/oracle inputs matched
their guards. It provides no native postpass or gameplay witness.

The subsequent direct Linux GDB attempt reaches the visually inspected main
menu, verifies all six hook instructions and reads runtime `cs32_sel = 0x23`.
It then stops with `SIGSEGV`/`SI_KERNEL` at the shared first-lock address before
capturing any complete postpass. Inactive scanner callbacks return `false`
without counting game objects, so zero object counters cannot establish that
no breakpoint callback ran. Attempt 5's failure, screenshots and successful
unchanged-input/clean-shutdown receipts remain private and immutable.

An owned ELF64 PIE diagnostic independently reproduces the stepping problem.
Its low-address compatibility code starts with the same `MOV EDX,[ESP+0x14]` /
`XOR ECX,ECX` bytes and checks both instruction results. With default GDB 17.2
stepping, the callback runs before GDB copies the instruction from `0x40000000`
to `0x555555554402`, above the 32-bit address range. GDB reports `SIGSEGV` and
relocates the visible PC back to the original address; the completion marker
is never reached. With `set displaced-stepping off`, both instruction checks
and the completion hook pass and the target exits zero. The ordinary baseline
also exits zero. The debugger driver's own zero exit in the failing control
is not target success.

The three cases use fresh processes, unchanged inputs, bounded logs and clean
child shutdown under the existing 1 GiB data limit. Results are retained at
`local-data/research/original-ground-queries-2026-10-17/native-compat-breakpoint-pilot-attempt1/`.
This establishes the local stepping failure and a tested debugger setting for
the next reference run. It does not itself prove the retail failure's cause,
reproduce attach-time architecture selection or provide native pool, loader,
reference-conversion or gameplay acceptance.

Attempt 6 uses the tested setting and verifies that it remains explicitly off
after attachment. It completes two observed postpasses without a signal fault.
The first has 48 GUID-bearing objects and 1,475 lock returns; its caller is
unrecognized and its map is deliberately unnamed. The second has the verified
`0040F84E` caller and complete source path `maps\Arcanum1-024-fixed`: 7,423
objects, 8,850 lock returns and strictly descending unique instance slots
`8849` through `1427`. Each pass also scans 1,427 excluded prototype allocations.
Every loop object matches the preceding eligible lock's handle, slot, data
pointer and original 24-byte object/prototype IDs. The frame checks pass and
completion restores the entry stack pointer.

The retained trace has 17,804 events and 25,749,944 bytes, SHA256
`f00e764b0fe9ddf751d58401df36851fe8b2b8dbfba0f375f4b8cb0b22ce95ed`.
It completes in 233.33 seconds under the unchanged limits. The exact session
then stops with no remaining attempt processes, unchanged original/oracle and
project/tool inputs, and an unchanged copied executable. Reports are private at
`local-data/research/original-ground-queries-2026-10-17/native-pool-trace-attempt6/`.

This is a native traversal witness for the observed invocations. The target
stops before the postpass returns and before its caller can dispatch queued
position-refresh events. Earlier startup and allocation history are absent.
Native reference conversion, sector/Find registration and complete bootstrap
remain separate acceptance steps. Counts alone do not join the target's 7,423
objects to either the 7,417-record base aggregate or an independently audited
MDY source state; the byte-backed joins below establish the observed identities.

A subsequent streaming audit freshly parses the unchanged base aggregate with
the shared format readers and joins all 7,417 source GUIDs to the target pass.
There are zero missing GUIDs, prototype mismatches or differences in either
24-byte object/prototype ID. Six additional GUIDs occupy native ordinals 0–5;
all six also appeared in the earlier unnamed invocation. The base objects
follow at native ordinals 6–7422, in one reverse run of aggregate ordinals
7416–0. This verifies the observed relation between source and traversal order;
it does not establish an allocation rule for other loads or later worlds.
GUID continuity alone does not establish allocation continuity or provenance.

The join rechecks 732 inputs, including the original and copied aggregate,
module DAT and executable, all declared raw suppliers, the compiled parser
dependency closure and native trace/cleanup receipts. Input stat and byte
guards remain equal. It completes in 1.36 seconds at 200,920 KiB peak RSS under
the unchanged 512 MiB heap / 8 MiB semi-space / 1 GiB data limits. Private
report:
`local-data/research/original-ground-queries-2026-10-17/native-pool-base-join-attempt1/report.json`,
SHA256 `8d2ca18ec5062c6a57c5bfa4d29ca7b5781f53b82c4181e7831f5bd39deeba76`.
Ordered scalar rows and source-order runs are retained with their hashes.

A separate audit parses the actual copied game's 1,635-byte `mobile.mdy` with
the shared dynamic-mobile reader. Its six records match the six extra GUIDs in
both captured passes, including native TYPE, prototype IDs and every byte of
the original 24-byte object/prototype IDs. There are no missing/extra GUIDs or
padding differences. Original and copied PRO bytes and decoded fields agree.
The inherited source descriptions identify PC prototype 16087 as **Mage Throg**
and items 8188/8085/6049/15198/9076 as **Shoes**, **Small Nice Suit**, **Dagger**,
**Crude Lockpicks** and **Gold**. The PC's inherited `PC_PLAYER_NAME` is
**Merwin Tumblebrook**; the prototype description is a separate source field.

MDY record order is `[16087,8188,8085,6049,15198,9076]`; the target pass's first
six objects appear in the exact reverse order. All six records have Dynamic
and Teleported flags. The five items also have Inventory, reciprocal parent
references to that PC and complete logical inventory slots 0–4. The PC's Gold
cache names its held Gold record, whose quantity is 385; the four Ammo caches
are null. Every record retains the same packed LOCATION and zero offsets.
All six have different handles, pool slots and data pointers in the two native
passes. This establishes saved identity and ownership closure, not continuity
of the old allocations or their unobserved generation history. It does not
require a modern authoritative entity to lose its stable identity on map travel.

The audit rechecks 68 inputs and completes in 0.32 seconds at 88,812 KiB peak
RSS under the same diagnostic limits. Private report:
`local-data/research/original-ground-queries-2026-10-17/native-six-mdy-closure-attempt1/report.json`,
SHA256 `160300d7450706683ede266ee39dac8962a3b023830151e1d4abee3a6258ce7d`.
Full source fields, source spans, ordered scalar rows and raw-byte comparisons
are retained privately. The earlier invocation remains unnamed. Native
bootstrap, live reference/cache timing, sector/Find effects and queued refresh
dispatch remain unverified; other overlays were not supplied to this audit.

## Allocation-lifetime verification

The full TS7 production build passes for 929 authored files and all 2,399
retail/nine owned script modules, including test typechecking. The focused
checks pass 655 cases across 39 sequential file processes, including five new
allocation-lifetime regressions and existing creation, publication, inventory,
checkpoint and travel/network tests. Peak test RSS is 315,240 KiB under the
unchanged 512 MiB heap / 8 MiB semi-space / 1 GiB data caps. The sandbox's
loopback-bind denial is retained separately; that file and the remaining files
pass on the host under the same resource limits.

An unchanged actual-data startup again binds 10,474 references across 7,417
mobile records, with 3,189 selected source entities, 7,001 source-only targets
and healthy 93-owner/303-item ownership. One real registered NPC allocation
lease remains current before stop and becomes false after complete server
teardown. Startup takes 8.99 seconds at 472,004 KiB peak RSS. It does not tick,
start networking/rendering, write saves or establish native bootstrap parity.

The current private receipt is
`local-data/test-results/2026-10-17-allocation-leases/run2/verification.json`.
SHA256: `6aa1976ed188a191e9ad9f185378008cc1216df7368c879a7c4c62f044724b54`;
22,607 input and evidence files pass the final byte checks.
It binds the build, all 39 passing file results, current source/test inputs,
actual-data startup and its sealed source bundle, MDY closure and both native
pool export postguards. Earlier capped failures and the corrected fixture
assumption remain preserved. Tests yield between disposable worlds so weak
references can leave their JavaScript job's kept-object set; no memory caps
were raised.

## Historical kernel verification

The full TS7 production build passes for 927 authored source/declaration files,
all 2,399 retail and nine owned scripts, including test typechecking. The focused
suite passes 246 cases across twenty sequential processes, including 38 new
reference conversion/cache/object-pass cases. Each test process retains a
512 MiB heap, 8 MiB semi-space and 1 GiB data limit.

The private verification receipt is
`local-data/test-results/2026-10-17-native-references/run2/verification.json`.
It rechecks the tested implementation, unchanged source data, three reference
censuses, exact native bodies and both original/derived project file manifests.
The initial negative-fixture typing failures and incomplete native exports
remain preserved alongside the corrected checks. The earlier full Node suite
and rendered workshop results remain historical; this delivery verifies the
reference kernels and source closure. That receipt predates the authority
source-binding integration and does not verify this source snapshot. Native
allocation/loading history and the queued position-refresh handler remain
subsequent work.
Independent review also caught an invalid non-enumerable own field being
silently omitted. Admission now checks every own key; regression coverage
requires wrong-type and transient hidden fields to reject before lookup.
