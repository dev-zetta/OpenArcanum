# Original map jump points

Original `map.jmp` files now supply exits alongside authored `Travel.json`
exits. Source intake keeps complete files, including empty tables, unknown
flags, padding and destinations outside the loaded region. The authoritative
adapter grants travel only through the existing world and party services.

## Wire format and source identity

The shared reader lives in `@openarcanum/original-formats/maps/OriginalMap`.
The converter reexports that reader, so conversion and runtime intake use one
MapList/JMP interpretation. Each JMP starts with a signed 32-bit record count
and has 32 bytes per record:

| Record offset | Field                              |
| ------------- | ---------------------------------- |
| `0`           | Raw flags, unsigned DWORD          |
| `4`           | Opaque padding DWORD               |
| `8`, `12`     | Source original LOCATION X, Y      |
| `16`          | Signed destination runtime map ID  |
| `20`          | Opaque padding DWORD               |
| `24`, `28`    | Destination original LOCATION X, Y |

Original coordinates transpose once to runtime `[originalY, originalX]`.
Converted regions retain their global coordinates; no selected-region offset
is subtracted. Source ordinals and exact byte spans remain available in the
immutable catalog, and encoding reconstructs every source word.

MapList MES keys start at 5000. Runtime map IDs start at one, using
`registryKey - 4999`. A JMP destination is already a runtime ID: it is not a
script teleport's MapList operand. Native destination `-1` means the current
map. SCR's separate current-map operand remains 4998.

The source declaration is `rules/OriginalJumpPoints.json`, with format
`openarcanum-original-jump-points`, version 1 and profile `native-map-jmp-v1`.
It declares a hash-pinned complete MapList MES and one hash-pinned whole JMP
for every declared travel map. Modern aliases bind to explicit native MapList
keys. Source filenames must identify `rules/MapList.mes` and
`maps/<native-name>/map.jmp`; an alias cannot redirect a native supplier.

An empty four-byte JMP is covered source data. A missing supplier is an error.
The bounded parser's exact EOF, nonnegative count and allocation budgets are
modern admission checks; they are stronger than the retained native reader.
Unknown destinations remain raw source facts rather than being rewritten to
an arbitrary loaded map.

## Lookup, callbacks and travel

Native lookup uses the first matching source LOCATION in serialized order.
Flags and padding do not enable, disable or prioritize a record. A first match
with an unsupported destination cannot fall through to a later duplicate.

The controlled PC and canonical world are bound through the real Manager's
allocation lease, component/prototype identities and loaded map registry.
NPC arrivals do not execute the PC jump stage. Public targets include only
covered, loaded endpoints. Walking onto an unsupported first match produces an
explicit travel failure, preserving the completed source step and its effects.
An authored exit cannot shadow an original jump at the same source LOCATION.

A native jump reserves the first PC request before source tile, sector and
follower callbacks. Those callbacks run against the source map and captured
source LOCATION. Subsequent script teleport requests cannot replace the
reservation; their other transaction effects can still commit. Party formation
is prepared after callbacks, so a source callback's party changes are visible
to the eventual transfer.

The engine consumes the reservation through atomic party travel at the end of
that synchronous source callback chain. A later source callback fault retains
earlier committed effects and still consumes the reserved jump, reporting the
script fault. Destination admission or placement failure leaves the source
position and committed callbacks intact. Reservations clear on completion,
cancellation and teardown; stale allocations or retained requests cannot fire.
Private presentation committed by these source callbacks is published under
the destination epoch after successful activation. The transition still retires
older queued presentation, avoiding stale client events.

This is an explicit modern consumption boundary. It preserves the exposed
source-callback order and first-PC-request ownership, but does not reproduce
the original pending pump's clock/fade timing, cross-map serialization and
allocation reconstruction, or destination notification 32. Authored exits keep
their existing immediate travel policy. Native JMP activation requires an
arrival: an unchanged-position travel request must leave and re-enter the
tile. Checkpoint restoration does not trigger a jump or create pending work.

Destination Wading, controlled-PC discovery and travelling NPC placement use
the [relocation transaction](ORIGINAL_RELOCATION_STATE.md). Checkpoint schema
37 and protocol 13 remain unchanged; the content rules advance to v54. Source
hashes and compiled script identities participate in save compatibility.

## Import and owned example

`scripts/import/import-jump-points.mts` accepts the original ZIP, complete MapList MES,
explicit map alias/key rows and an optional retained MapList extraction
receipt. It rejects missing, ambiguous and template suppliers. It retains raw
records in order, validates the finished catalog with the actual runtime
reader, leaves identical imports unchanged and publishes changed output as a
separate candidate instead of overwriting edited files.

The travel workshop now uses native-compatible MapList keys 5000/5001. Its raw
JMP suppliers define camp `[3,1]` to expedition `[3,9]`, expedition `[3,10]` to
camp `[3,2]`, and a current-map jump from camp `[1,10]` to wet `[12,10]`.
The existing authored exits and readable waystones remain available. The
creation workshop inherits the same source fixtures. Their source-only JMPs
are independently authored, not redistributed game files.

## Native evidence and verification

Retained executable evidence is under
`local-data/research/travel-2026-10-14/ghidra/`, with the proof at
`local-data/research/travel-2026-10-14/executable-proof.json`.
It belongs to executable SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.

| Entry      | Established behavior                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `004E3800` | Reads a count and 32-byte rows; zero count is a valid table.                                                                                       |
| `004E3450` | Chooses the first exact two-word source LOCATION match and copies all eight DWORDs.                                                                |
| `004101D0` | Reserves a PC teleport request with request flags zero, copying the destination map and LOCATION without interpreting JMP flags.                   |
| `004D3380` | Retains a pending local-PC request instead of replacing it with a later request.                                                                   |
| `004D3460` | Normalizes destination `0xFFFFFFFF` to the current runtime map before processing travel.                                                           |
| `00444270` | Performs the ordinary PC jump stage after terrain/local-PC display work and before critter tile Use; mode-2 sector/follower work follows tile Use. |

The inspected loaded original profiles contain no positive JMP pair whose
destination geometry is already admitted. Bates level 1 has six exits to
uncovered outdoor runtime map 1; Bates level 2 and the inspected temple have
genuine empty tables. Tulla supplies real current-map `-1` records, without
being a loaded gameplay profile. Owned worlds therefore establish positive
runtime behavior; actual source intake and native timing remain separate
verification claims.

The fresh private importer check passes for three catalogs containing four
whole JMP files: six Bates level-1 records, empty Bates level-2 and temple
tables, and 17 Tulla current-map records. All 23 records, source spans, raw
words, first-match lookups and exact re-encoding match the retained census.
The complete 81-entry MapList also matches. The ZIP is independently pinned
as a whole file; its identity is separate from the earlier report's parser
source hash. The receipt is
`local-data/research/original-jumps-2026-10-18/source-intake-attempt2/verification.json`.
This check imports catalogs without changing live world data or claiming
native VFS precedence, loaded destination geometry or positive retail gameplay.

The fresh `run3` delivery passed **710 selected Node cases across 51 files**,
the complete **136-case UI suite / 1,188 assertions**, and the strict TS7
production build for **1,000 authored files** and **2,410 script modules**
(2,399 private retail modules and 11 owned modules). These are selected Node
regressions, not a new complete Node-suite result. Each selected Node file ran
with a 512 MiB heap, 8 MiB semi-space, 1 GiB data limit and 90-second timeout;
the largest measured test RSS was **366,976 KiB**. Builds retained the standard
launcher limits. Scratch stayed in `local-tmp/`.

The actual visible Electron scenario uses native pointer input for Start and
townmap controls, and ordinary client APIs for three JMP travel requests, one
editable-TS waystone Use, save and load. It witnesses initial dry camp, the
current-map wet jump, dry waystone return, checkpoint rewind, expedition arrival
and return through the other original-format jump. All six phases retain the
same player, Manager, world and maps; Wading, render offsets and private map
cells follow the destination. The observer receives no private townmap data.
The captured pane shows decoded owned cells and the current-position marker.
The game reports no application errors or failed requests and stops its server.
This uses the explicit ANGLE/SwiftShader profile, without claiming Wine,
hardware-performance or retail pixel parity.

The raw run, screenshot and subsequent final audit are retained under
`local-data/test-results/2026-10-18-original-jumps/run3/`. Earlier stopped and
failed diagnostics remain separate; the successful run executes all 51 files
freshly. The private source-catalog check has its own receipt and does not
upgrade these owned runtime observations to retail gameplay coverage.
