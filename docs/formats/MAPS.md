# Maps, jump points and original travel

The shared [OriginalMap reader](../../@openarcanum/original-formats/src/maps/OriginalMap.cts)
parses the original registry, map properties and jump records. It preserves
source hashes and opaque fields. The
[converter reexport](../../@openarcanum/asset-converter/lib/src/maps/OriginalMap.cts)
uses the same implementation. Reading these formats does not automatically
declare a destination playable or import its world content. The current
[authoritative adapter](../re/ORIGINAL_JUMP_POINTS.md) admits source-backed exits
through the existing travel service.

Evidence combines supplied original engine headers, the supplied executable and
local original data. Supplemental source is `game/map.c`, `jumppoint.c`,
`teleport.c`, `script.c`, `object.c` and `timeevent.c` in the local CE checkout at
commit `36cd712d135bfb76fa6d0ede6803d521a2b391f7`. The ignored
[research README](../../local-data/research/travel-2026-10-14/README.md),
[executable checker](../../local-data/research/travel-2026-10-14/check-travel.py)
and [byte-witness report](../../local-data/research/travel-2026-10-14/executable-proof.json)
record exact addresses, bytes, range hashes and input provenance. These links
are available in the local checkout; proprietary inputs are not distributed.

## Map registry

`Rules/MapList.mes` stores comma-separated map names, default starting X/Y and
optional `Type`, `WorldMap` and `Area` metadata. Original loader `0x4125C0`
starts at MES key **5000**, reads consecutive keys until a gap, and caps the
registry at 200 entries. Runtime map IDs start at **1**:

| Identity                       | Relationship           | Bates examples                               |
| ------------------------------ | ---------------------- | -------------------------------------------- |
| MES/script map key             | Original registry key  | Lev1: 5011; Lev2: 5012                       |
| Runtime/JMP destination map ID | MES key minus **4999** | Lev1: 12; Lev2: 13                           |
| Converted map identity         | Declared content name  | `Bates Mansion Lev 1`, `Bates Mansion Lev 2` |

Names have a 256-byte original storage field. Default metadata is `NONE`,
`WorldMap: -1`, `Area: 0`; known types are `NONE`, `START_MAP`, `SHOPPING_MAP`.
The bounded converter rejects gaps, duplicates and unknown metadata instead of
silently hiding part of a registry. It retains original coordinates and emits
the existing runtime's reversed axes separately.

## `map.prp`

The original loader `0x40F4E0` reads a 24-byte structure. Supplemental map
creation writes dimensions in tiles, calculated from sector dimensions shifted
left by six.

| Offset | Size | Field                                                      |
| ------ | ---: | ---------------------------------------------------------- |
| 0      |    4 | Signed base terrain type                                   |
| 4      |    4 | Opaque padding word; actual files can contain nonzero data |
| 8      |    8 | Signed original width in tiles                             |
| 16     |    8 | Signed original height in tiles                            |

The current converter supports positive dimensions divisible by 64, within the
unsigned 32-bit location domain. Its runtime `width` is original height / 64,
and runtime `height` is original width / 64. Original dimensions and padding
remain available in the parsed result. Do not demand zero padding or transpose
the same data again when loading sectors.

## `map.jmp`

The file begins with a signed 32-bit count followed by exactly **count × 32**
bytes. Original reader `0x4E3800` allocates count shifted left by five and reads
32 bytes for each record. The converter bounds count at 65,536 and requires
exact end of file.

| Record offset | Size | Field                                                     |
| ------------- | ---: | --------------------------------------------------------- |
| 0             |    4 | Raw flags                                                 |
| 4             |    4 | Opaque padding word                                       |
| 8             |    8 | Source location: original X low32, original Y high32      |
| 16            |    4 | Signed destination **runtime map ID**                     |
| 20            |    4 | Opaque padding word                                       |
| 24            |    8 | Destination location: original X low32, original Y high32 |

`parseOriginalJumpPoints` retains both source and runtime coordinate pairs,
every flag and opaque word. `encodeOriginalJumpPoints` reconstructs the original
bytes. Unknown destination IDs survive structural decoding; resolving them into
a declared world is a separate policy decision.

Original exact-tile lookup `0x4E3450` compares the source location and copies
eight DWORDs. `map_process_jumppoint` at `0x4101D0` forwards the destination and
flags zero into teleport, with a recursion bound of nine. This consumer does
not interpret the jump record's flags. No additional flag semantics are inferred
from their names or current zero-valued samples.

## Scripted exits and ordering

An exit can be a real object Use attachment instead of a jump tile. Original
SCR action 44 (`teleport`) receives a registry key, subtracts 4999, and queues
the destination. `teleport_do` at `0x4D3380` copies a pending request and returns;
the later teleport ping performs the move. Script continuation and default
suppression therefore complete before switching maps.

Original movement notifications at `0x444270` check PC jump points before tile
Use scripts; sector-change notifications follow. Arrival postprocessing posts
a Teleported event that invokes movement notifications again. Travel must not
replace the character with a fresh instance or silently skip arrival scripts.

Normal original teleport recursively includes eligible followers and their
reciprocal inventories (`0x4D3760`), including contained inventories. Cross-map
transfer (`0x4D39A0`) preserves stable object IDs, parent references and object
state while storing destination mobiles and removing source instances. Map
flush retains map modifications; module globals persist beyond map close.
Transient combat, movement, animation and map-bound AI work are canceled;
timer persistence is not equivalent to resetting the entire game clock.

Supplied `Obj.h` also declares critter teleport destination/map fields. Those
fields support critter affiliation/standpoint behavior and are not a generic
exit definition. Original getter `0x45F6D0` initializes a zero critter map field
from the current runtime map. Do not reinterpret zero as registry key 5000.

## Current authoritative adapter

Optional `rules/OriginalJumpPoints.json` binds a complete MapList MES and one
whole JMP supplier for each declared map, including real zero-count files.
Modern map aliases bind to explicit registry keys; raw JMP destinations remain
runtime IDs, with `-1` preserved as CURRENTMAP. The catalog retains destinations
outside the declared world and never rebases original positions into a selected
region. Public travel targets require covered, loaded source and destination
geometry. A reached unsupported first match fails rather than falling through
to a duplicate or an authored exit.

The PC adapter reserves the first source jump before tile/sector/follower
callbacks. Those callbacks use the source map and captured position; later
teleport requests cannot replace the reservation. The host consumes it through
atomic party travel after that synchronous callback chain. This is a bounded
modern consumption policy, not the native pending pump's clock/fade timing,
serialization, allocation reconstruction or destination notification 32.
Authored exits retain their existing policy when no source jump matches.

The separate importer preserves complete suppliers and their hashes, rejects
missing or ambiguous files, and publishes changed imports as candidates. Rules
**v54** bind the new source behavior; checkpoint schema **37** and protocol
**13** remain unchanged. See [source intake, supported behavior and
verification](../re/ORIGINAL_JUMP_POINTS.md). Earlier results below remain evidence
for their recorded parser/Bates snapshots, not acceptance of the current adapter.

## Verification and recovered Bates slice

The [repeatable private census](../../local-data/research/travel-2026-10-14/validate-maps.mts)
and [report](../../local-data/research/travel-2026-10-14/map-parser-validation.json)
verify **81 registry entries, 81 PRP files and 81 JMP files with 45 records**.
Every JMP reconstructs byte-exactly, including padding. Four owned structural
tests cover boundaries, signed destination IDs, padding, coordinate conversion,
registry identity and malformed inputs without shipping game data.

Original Bates Lev2 has no jump records. Its two Scenery Use attachments run
`arcanum:1267`, leading to Lev1 at runtime `[92,104]`. Two verified Lev1 stairs
run `arcanum:1266`, leading to Lev2 at `[91,99]`. The private witness executes
both directions through these actual script attachments, preserves the same
player and ownership/script services, and restores a world checkpoint. A native Electron check additionally clicks both original stairs and restores
level 1 after returning to level 2, retains all 58 original item instances and
the same socket, and verifies active render roots, NPC artwork and lifecycle
cleanup. See the [native report](../../local-data/test-results/2026-10-14-travel/original-travel.json)
and the
[headless witness](../../local-data/research/travel-2026-10-14/original-bates-world-witness.json).

The private Lev1 recovery correlates all **368** original static SEC objects
against a historical converted snapshot: **334 unique matches**, **34 colocated
ambiguous matches**, **zero missing originals**. Only the uniquely identified
stairs receive recovered bindings. Original MOB recovery independently verifies
**39 records**: 5 containers, 8 NPCs and 26 items, including 12 container items,
13 NPC items and 1 ground item. Roof/light recovery verifies 9 sectors, 0 roofs,
9 lights and constant ambient lighting. The isolated local overlay retains
source and output hashes in its recovery manifests. A private ART-direction census resolves all 407 level-1 object descriptors. Its one corrected candle-stand projection is backed by the original current ART ID, source flags/frame geometry and executable single-rotation aliasing, with a separate manifest; it is not a generic missing-direction fallback.

Lev1's six original jump tiles all lead to the outdoor runtime map 1. With only
the two Bates maps declared, those destinations remain uncovered and are not
silently enabled. Complete source intake is separate from admitting their
outdoor destination geometry. Other Lev1 scripts, follower travel, fade/movie travel,
outdoor/world-map exploration and a complete retail map import remain open.
