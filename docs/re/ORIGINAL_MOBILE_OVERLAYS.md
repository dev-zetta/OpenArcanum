# Original mobile save overlays

The shared original-format readers decode `mobile.mdy`, `mobile.des` and
`mobile.md` into immutable source records. They preserve supplied bytes and
serialized order for later analysis. The readers do not apply a save, resolve
object references, select installed file suppliers or grant native ground
membership. A separate source-state application layer is described below.

The implementations are
[`OriginalMobileOverlays.cts`](../@openarcanum/original-formats/src/maps/OriginalMobileOverlays.cts)
and
[`OriginalObjectDifference.cts`](../@openarcanum/original-formats/src/maps/OriginalObjectDifference.cts),
with matching asset-converter reexports under `lib/src/maps/`. Independently
authored byte fixtures are in `originalMobileOverlays.test.cts` and
`originalObjectDifference.test.cts` under the converter's `lib/__tests__/`.
They contain no copied retail payloads.

## Dynamic mobiles: `mobile.mdy`

`parseOriginalDynamicMobiles(bytes, sourceEntry?)` starts at byte zero and
repeatedly calls the shared full mobile-object decoder. This file has no
aggregate header, record count or length prefixes. In particular, it does not
have the base mobile aggregate's opaque 16-byte prefix.

Each version-119 full mobile record contains the version DWORD, a 24-byte
prototype ObjectID, a 24-byte serialized ObjectID, native TYPE DWORD, overridden
field-count WORD, TYPE-dependent override masks and their selected field
payloads. The shared reader requires a positive prototype identity and a GUID
serialized identity for this mobile profile. Prototype defaults are not
materialized by this reader.

The result is `OriginalDynamicMobiles`, with format
`openarcanum-original-dynamic-mobiles`, version 1, source label, whole-file
SHA256, whole-file span and `objects`. Each object retains the complete
`OriginalObject` record plus its zero-based `ordinal`. Duplicate identities
remain separate ordered records. EOF is accepted only between complete
records; an empty file is valid.

## Deletions: `mobile.des`

`parseOriginalMobileDeletions(bytes, sourceEntry?)` reads consecutive 24-byte
ObjectIDs. There is no header, count, terminator or object payload. The result
is `OriginalMobileDeletions`, format `openarcanum-original-mobile-deletions`,
version 1, whole-file source identity and an ordered `records` array. Each row
has `ordinal`, a 24-byte source span, its SHA256 and decoded `id`.

The wire reader accepts every representation supported by
`decodeOriginalObjectId`: null, blocked, handle, prototype, GUID and position.
It preserves all 24 bytes in `id.raw`, including padding and unused union
bytes. Position IDs retain signed temporary/map fields. Duplicate entries,
including semantically equal IDs with different padding, are not normalized or
deduplicated. Unsupported kinds and zero GUIDs reject. Whether a decoded ID is
meaningful for deletion belongs to the application layer. The current
source-state layer admits GUID targets only; other kinds need a complete
native resolver universe and reject there.

Empty files are valid. A partial final ObjectID rejects the entire parse.
This is deliberately stricter corruption admission than the original deletion
loop, which ends after its short read without an additional `feof` check.

## Differences: object frames and `mobile.md`

`parseOriginalObjectDifference(bytes, typeId, sourceEntry?)` reads one difference
frame and requires EOF. `readOriginalObjectDifference(reader, typeId)` reads
one frame at the current shared-reader cursor, leaving subsequent bytes for
the caller. The target's already known native TYPE is mandatory: it is not
stored in the difference frame.

All numeric framing values use little-endian storage:

| Part                      | Size / interpretation                               |
| ------------------------- | --------------------------------------------------- |
| Version                   | DWORD, 119                                          |
| Start marker              | DWORD, `0x12344321`                                 |
| Inner serialized identity | 24-byte ObjectID                                    |
| Changed-field masks       | TYPE-dependent DWORDs in native field-section order |
| Selected field payloads   | Native field order, using the shared field codec    |
| End marker                | DWORD, `0x23455432`                                 |

There is no prototype ID, TYPE, overridden-field count or frame-length field.
The reader retains section masks and spans, selected `fields`, per-field spans
and pointer-presence bytes. A field missing from `fields` means no serialized
update for that field. A selected pointer-backed field with presence zero has
an explicit `null` value; it is not an instruction to inherit a prototype or
ignore the update. Presence one carries the typed value. Sparse arrays retain
their logical slots, element bytes and serialized bitset identity.

`parseOriginalMobileDifferences(bytes, resolveType, sourceEntry?)` reads
`mobile.md` as repeated pairs of an outer 24-byte lookup ObjectID and an object
difference frame. The synchronous resolver receives the immutable outer ID and
must return its target TYPE. An unknown target (`undefined`) rejects: there is
no TYPE or length in the stream that would let the reader safely skip that
frame. Invalid TYPE results also reject. Resolver exceptions propagate.

The outer lookup identity and inner serialized identity are preserved
separately. Successful decoding does not establish their compatibility with a
live object. Each `OriginalMobileDifference` has an ordinal, a source span/hash
covering both outer ID and frame, and a nested difference with its own exact
span/hash. An empty stream is valid; trailing or partial records reject.

## Source preservation and admission limits

Source labels default to `<memory>` and must be nonempty strings of at most
1,024 characters without NUL. They identify the supplied transport; these APIs
do not impose VFS paths or infer authority from a filename extension.

Public parse entry points require nonproxy `Uint8Array` input, including
Buffer. They check intrinsic byte-view bounds and copy the supplied view before
parsing or calling a target resolver. Returned data does not alias caller
bytes. Whole-file offsets begin at zero relative to that supplied view;
record, mask and field offsets remain absolute within the same view. The
shared-reader entry point instead uses its existing cursor and backing bytes.

Returned documents, record arrays, IDs, masks, fields, sparse entries and spans
are frozen. Hashes cover the exact supplied bytes rather than reencoded or
normalized records. Input changes can therefore change source identity even
when decoded values are equal.

| Admission                             | Limit   |
| ------------------------------------- | ------- |
| Each whole mobile overlay stream      | 64 MiB  |
| Records in each mobile overlay stream | 100,000 |
| Full mobile or difference record      | 4 MiB   |
| Sparse-array elements                 | 65,536  |
| Sparse bitset DWORDs                  | 4,096   |
| String bytes                          | 1 MiB   |

These are converter safety limits, not recovered native allocation limits.
The standalone difference parser applies the 4 MiB record bound to its input.
Malformed versions, markers, identities, mask bits, dimensions, counts,
presence markers and EOF reject without returning an accepted prefix. Only
presence bytes zero and one are admitted, and unused mask bits must be zero.
These strict corruption checks must not be described as acceptance of every
byte sequence the original executable might tolerate.

The modern reader also rejects atomically on a field-decoding failure. Native
`00406930` can continue to read a valid footer and relocate the Find node after
its field-reading path reports failure. Rejecting such a frame without an
accepted result is a modern decoding policy, not native failure-path parity.

Overlay input/deletion errors use `OriginalMobileOverlayError`; full mobile
record errors retain `OriginalObjectError` with the source label and cursor.
Difference framing and ObjectID errors use `OriginalObjectError`; invalid
public input/resolver arguments use ordinary errors. Field decoder failures
may retain their shared decoder error scope. A failed trusted resolver remains
the caller's error. These readers provide decoding diagnostics, not a
transaction, rollback or runtime script-fault policy.

## Applying differences to source state

`prepareOriginalMobileState` in
[`OriginalMobileState.cts`](../@openarcanum/original-formats/src/maps/OriginalMobileState.cts)
applies explicitly supplied files in native stage order: base aggregate,
`mobile.md`, `mobile.des`, then `mobile.mdy`. `mapPatch` must explicitly declare
`status: 'absent'`; a supplied text patch rejects. Optional binary stages must
be either a supplied source or `null`. Present empty files remain distinct
from omitted stages in content identity. These declarations specify input
scope and do not establish absence from the installation or VFS.

The immutable result retains each original full record separately from its
accumulated own/effective fields, last serialized difference masks and field
origins. Prototypes are privately captured, byte-consistency checked and
reparsed. World-local immutable prototype origins are shared to limit heap
use. Difference masks replace previous masks, while updated values accumulate;
an explicit null stays null rather than exposing a prototype default.

Each allocation has a creation index and a per-GUID epoch. Every difference
uses the currently active GUID/type and checks the inner identity before
applying fields. Extinct removes that allocation immediately after its
difference, so a later difference cannot continue using its old type. GUID
deletions remove active allocations; missing GUIDs record a no-op. Dynamic
records append new allocations. A deleted GUID may return with a new epoch,
but a still-live collision rejects. New allocations cannot inherit prior
overrides. Off and Destroyed flags alone do not deallocate an object.

`originalMobileStateCensus` lets region planning and projection use final
fields for location, artwork, inventory closure, parent references and flags.
It preserves the original creation record's source hash and span. Reports
carry field-origin hashes rather than repeatedly serializing complete
inherited tables; full origins remain on `mobileState`. Existing unlisted-item
reviews bind an original record hash: patched unlisted items reject until a
separate review model can bind their complete lineage.

`prepareOriginalNativeOverlayRegion` emits the separate version 3
`native-mobile-overlays-v1` descriptor. Its ordering claim is
`source-overlay-state-only`. The descriptor retains all allocation/event
history, including deleted or unselected objects, and hashes of own fields,
effective fields and origins. Static sector differences must also be declared
outside the supplied input scope. Version 1 editor-MOB and version 2 aggregate
profiles reject overlay options rather than silently ignoring them.

`verifyOriginalOverlayGroundCensusSourceBundle` reopens the exact declared
aggregate, overlays, sectors and prototypes, reconstructs the state, repeats
projection and checks every converted document before minting a private proof.
Version 3 authority source admission uses that proof to check real hydrated
allocations and capture the final ownership baseline. Missing, tampered,
undeclared, mislabelled or cross-profile sources reject startup. The content
identity binds the overlay state; successful teardown releases its proof.

This implements source-state application and checked authority admission.
Native supplier selection, ID-to-handle reference restoration, Find relocation,
pool-slot traversal, loaded-list bootstrap and Wine gameplay comparison remain
separate work. Source admission grants no native ground ordering or item
transfer permission.

## Native runtime behavior and remaining work

`parseOriginalDatFooter` reads a supplied 12- or 24-byte archive tail together
with its full byte length. Native `0053BC50` distinguishes footer marker DWORD
`0x44415420` (implicit zero GUID) from `0x44415431` (DAT1). DAT1's sixteen GUID
bytes begin at EOF minus 24. Its last four GUID bytes overlap the marker at
EOF minus 12; treating the tag as a separate prefix would read the wrong GUID.
The last two DWORDs give the name-table byte count and the directory offset
from EOF minus four. The result labels its digest `tailSha256`: it is not a
whole-archive hash. Current admission is bounded to signed 32-bit archive sizes.

`originalMobileAggregateRetention` implements the recovered source-byte
predicate: the aggregate prefix must equal the module GUID and be nonzero.
This helper cannot establish which repository supplies the current module
GUID. Primary `00402C20` requires loaded module state; `0052F0A0` searches
mounted repositories in order and leaves the destination unchanged on failure.
Its caller `00402A50` ignores that failure return. A source-file GUID match is
therefore conditional evidence, not a witnessed live retention outcome.

The original [`Obj.h`](../../original_source/Obj.h:613) specifies that
`obj_dif_read` operates on an already created or fully loaded normal object,
not a prototype. It updates differing fields and preserves dirty-field
bookkeeping for a later difference write. Later edits expand the tracked
changes. A full write/read or explicit `obj_dif_merge` clears that tracking;
merging is not an ordinary gameplay operation.

The retained native `00406930` body also requires ID-form reference storage.
A nonnull existing object identity must match the frame's inner identity; a
null baseline can adopt it. The parser does not perform those checks against
an object. Header [`Obj.h`](../../original_source/Obj.h:568) separately warns
that handles must become permanent IDs before save, with both referenced and
host objects available for successful restoration. A parsed ObjectID is not a
resolved handle.

In the retained `00410D10` loader, `mobile.md` target lookup is required. After
an accepted difference, native `FLAGS` containing Extinct (`0x00800000`) causes
low-level destruction. The deletion stream instead ignores unresolved IDs.
The difference reader's final native path also relocates the Find node via
`004E3A70`. None of identity adoption, dirty-mask mutation, Extinct destruction,
reference conversion, relocation or deletion is performed by these readers.
`Rules/map.patch` text commands and save/VFS supplier precedence remain outside
this slice as well.

## Verification

The current source-state delivery passes the full TS7 production build for
918 authored source/declaration files, 2,399 retail script modules and nine
owned modules, including test typechecking. All 208 focused cases pass across
seventeen sequential processes. Forty-three cases are new; two independently
apply 10,000 updates to one GUID and check complete lineage without
timing-sensitive assertions. Private lineage append and indexed event ownership
avoid quadratic copying/scanning. Peak test RSS is 309,312 KiB under a 512 MiB
old-generation limit, 8 MiB semi-space and 1 GiB soft/hard data limits.

Eight real AuthorityServer cases use owned raw fixtures. They verify changed
pose/flags, reciprocal inventory changes, deletion, MDY GUID replacement with
fresh epochs, explicit-empty identities, missing/tampered/rehashed suppliers,
cross-profile rejection, changed converted documents and proof teardown. Floor
items remain outside transfer capabilities unless separately permitted.

Both actual-byte application phases pass with unchanged supplied files and
directly observed loose directories:

| Phase   | Supplied original state                       | Applied result                                                                                                                 |
| ------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| ShopMap | 41 base records, 40 MD records, 35 PROs       | 41 active allocations, 81 events; all forty `ITEM_PARENT` writes already equal their base values, with forty new field origins |
| Arcanum | 7,417 base records, six MDY records, 662 PROs | 7,423 active allocations/events, retaining every original creation span/hash                                                   |

Their reports are under
`local-data/research/original-ground-queries-2026-10-17/native-mobile-state-pilot-attempt1/`:
`shop/report.json`, SHA256
`1389c7efe442e45eba37d7d5b0dc54d395cae6c89820019e1df5bcbaf9653eca`,
and `arcanum/report.json`, SHA256
`8152c7aed85d79b68d9ee84f2b785711865d46455aa2f550823da32f55a42b70`.
The large phase completes in 2.73 seconds at 255,484 KiB peak RSS. These phases
exercise source state, not actual-region AuthorityServer hydration, native
registration, a gameplay tick or rendered/Wine parity. Actual DES coverage
still comes from owned fixtures. Omitted overlays and declared-out-of-scope
patches/sector differences are not established absent from the VFS.

Primary batch 3 completes the three exact function bodies `00402C20`,
`0052F0A0` and `0053BC50` against the retained executable, with unchanged
inputs. Its report SHA256 is
`bde34f3850934f500433367b7185b987259fffeeecce7a2472c8e85362eb5a76`.
`native-module-guid-audit-attempt2/report.json`, SHA256
`99b2a83e8282cf720e6bd17b21c2296f901db9466de11bf27667229cfbfbb3f8`,
walks all 76,801 directory entries in each retained module archive, verifies
the overlapping DAT1 GUID/tag bytes and confirms four conditional source-byte
retention predicates. It does not prove mounted GUID selection or live
aggregate reuse. The first helper's syntax failure remains preserved.

The final receipt rechecks 13,604 implementation/source/evidence inputs and
the exact observed directories, retaining copied build/test/primary/pilot
artifacts:
`local-data/test-results/2026-10-17-mobile-overlay-state/run1/verification.json`,
SHA256 `65e2532a58d0195454f7ff189c617027a224f0cce66b584a8dcae9c92590b0ee`.
It preserves the initial syntax/type/assertion failures and sandbox compiler
denial alongside corrected results. No fresh full Node suite, native bootstrap
replay or Wine/rendered session is claimed by this delivery.

## Earlier reader verification

Private local primary evidence is retained under
`local-data/research/original-ground-queries-2026-10-17/`:

- `primary-attempt2/00411450.c` and `.asm`: optional headerless dynamic stream,
  repeated full-object reads and EOF check.
- `native-bootstrap-order-primary-attempt2/00406930.c` and `.asm`: difference
  frame, existing identity checks, changed-field reads and Find relocation.
- `native-bootstrap-order-primary-attempt2/0040C030.c` and `.asm`, and
  `0040CEF0.c` and `.asm`: TYPE-dependent mask count and available-field
  traversal.
- `native-prototype-primary-attempt2/0040A400.c` and `.asm`: native field
  metadata and section-relative mask indexing.

The base overlay loader is retained at
`local-data/research/original-merchant-runtime-2026-10-15/generator-native-mobile-load/00410d10.c`
and `.asm`. These address references describe the locally retained executable
with SHA256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The public document contains no copied executable code or retail save payload.

The corrected bootstrap-order batch is complete, with unchanged inputs and
eleven exact function bodies. Its report is
`native-bootstrap-order-primary-attempt2/report.json`, SHA256
`6ab0a02c1f646516a76348c78d769b511ac97ba6b376e28efa09a802940e7802`.
It also retains the reachable instruction regions `0040A370`–`0040A400` and
`0040A290`–`0040A2D0` as raw code evidence. Those regions have no fabricated
decompiled C or function-metadata claim. The first attempt remains preserved:
its nine bodies completed, but missing callback-function metadata made its
overall report incomplete.

Focused verification records 165/165 passing tests in thirteen files,
including 25 new cases: fourteen overlay and eleven difference tests. All
12,792 pinned inputs remained unchanged. Tests ran sequentially with a
512 MiB Node old-generation limit, 8 MiB semi-space and 1 GiB data limit;
peak RSS was 290,288 KiB. The current report is
`local-tmp/logs/native-mobile-overlay-focused-tests-attempt1/report.json`.

The actual-byte pilot also passes. It decodes six dynamic-mobile records and
forty ShopMap difference records whose target GUIDs belong to the retained
41-record ShopMap aggregate. The two inspected roots have identical 7,518-byte
aggregate files, and every inner difference GUID matches its target. Source
and save inventories remain unchanged. The report is
`local-data/research/original-ground-queries-2026-10-17/native-mobile-overlay-pilot-attempt2/report.json`,
SHA256
`c046f937dbef208f0507adc6dd03f2245bc2ae64a177b8aa435839bd85f63464`.
No `mobile.des` was present in those two inspected loose roots; deletion
coverage therefore comes from owned byte fixtures. This is not a general
archive/VFS or absent-overlay proof.

The TS7 production build passes for 907 authored source/declaration files,
2,399 retail scripts and nine owned modules. The test typecheck also passes.
The final receipt rechecks 12,893 inputs and both native Save inventories:
`local-data/test-results/2026-10-17-mobile-overlays/run1/verification.json`,
SHA256 `3a1a511b3824475c9e9e0ffd71bdfc3baa3fb8069062570f70c710768d9aa506`.
It retains copied test logs, actual-byte pilot output and primary exports,
alongside the first compiler-child sandbox denial and helper limit-line
whitespace failure. The successful build uses the same project-local scratch
and memory limits.

These results establish decoding and retained source evidence; they
do not apply the overlays to a live world, launch a fresh original game or
certify save compatibility, native bootstrap or Wine/rendered gameplay parity.
