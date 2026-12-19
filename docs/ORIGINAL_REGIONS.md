# Original Shrouded Hills region import

The new pure conversion pipeline stages original geometry, objects, ownership
and artwork for a bounded Shrouded Hills sector and its Panarii temple. It
retains their original names, full dimensions and absolute coordinates. The
retail data, converted payloads, source name tables and executable research stay
in ignored local directories.

| Source map                            | Loaded runtime sector | Static objects |                                          MOB closure |
| ------------------------------------- | --------------------- | -------------: | ---------------------------------------------------: |
| `Arcanum1-024-fixed`                  | `(1315, 1409)`        |            401 | 34, including four held items outside loaded terrain |
| `Shrouded Hills-Panarii Temple Lev 1` | `(1, 1)`              |            200 |                                                   22 |

Both source sectors contain 4,096 ground cells. The outdoor sector includes
782 Facade cells; the temple contains ordinary Tile cells. Conversion preserves
all 32 AID bits and records explicit sector-mask blocking separately from
tile-name and facade blocking. Original row-major ground and roof tables are
transposed once by `Sector.load`; object/light positions use runtime
`[originalY, originalX]`, with pixel offsets unchanged.

`OriginalRegionWriter.prepareOriginalRegion` has no filesystem side effects.
It requires the original registry, PRP, every declared SEC, the complete source
MOB inventory and original prototypes. It returns runtime files, artwork
requests and a comparison/report model. Missing geometry, incomplete censuses,
ambiguous source identity and selected ownership conflicts are errors. The
caller must verify and export actual ART payloads before publishing a candidate.

The full source census checks 7,399 outdoor MOBs and 22 temple MOBs before
selection. Original inventory lists and parent links determine the closure.
Unrelated source ownership anomalies remain visible in the audit and do not
silently repair selected records. All 25 selected owners have original
inventory-source zero and reciprocal recovered lists. All 601 selected statics
have null serialized GUIDs: their runtime IDs are deterministic hashes of map,
original sector and full object ordinal, explicitly identified as derived IDs.
Sogg and his equipped armor retain their real source GUIDs, original positions,
prototype identities, slot 1006 and Dialog/Override attachment state.

## Inventory without invented terrain

`Map.json.nonSpatialEntities` declares canonical converted paths for held items
whose stored source coordinates lie outside the loaded region. `GameMap` loads
these into the world registry without creating tiles or spatial occupants. It
checks item type, Inventory flag, retained coordinate/path correspondence,
in-region owner and reciprocal unique membership before exposing the items.
Ground objects, foreign paths, duplicate declarations and invalid owners cannot
use this path. Loose files and ZIP entries produce the same source identity.

Ordinary JSON collections now remain arrays with whole-value replacement and
instance-owned copies, including empty overrides. They no longer become sparse
proxy objects. Custom Flags, vectors and waypoint lists retain their existing
typed setters. Failed entity/component creation releases partial allocations;
reused entities do not retain an earlier source identity. Food, Scroll and
KeyRing components preserve source state without enabling unimplemented eating,
scroll casting or key-ring lock access. Checkpoint schema remains 15; rules
version 21 rejects prior rule identities.

## Source artwork and presentation

`OriginalGroundArt` resolves Tile and Facade identities using the original MES
tables. `OriginalVisualArt` covers Wall, Portal, Scenery, Item, Container, Light,
Roof, Critter, Monster and UniqueNpc. Static families use explicit
`Original/...` atlas paths; dynamic actors retain the canonical animation paths
used by the engine. Missing-art normalization reads the supplied `missing.dat`,
including its source-specific UniqueNpc tail.

Source requests and physical selections remain separate. A second pass checks
the actual ART hash, stored rotations, frame count and physical palette slots.
Original executable evidence establishes single-rotation sharing, absent
palette fallback to slot zero and odd Wall/Portal rotation normalization.
Explicit static descriptors record their physical selection; dynamic animation
atlases declare the verified fallback policy. Invalid metadata or an unproved
fallback still fails. Standalone ground atlases preserve source frame metadata.
Original ground rendering uses a fixed 78-by-40 destination rectangle, including
Facades whose stored frame hotspots differ. Its placement follows the original
tile draw routine, separately from object frame-hotspot and mirroring semantics.
Wall/Portal placement also retains requested source rotation for the original
hotspot adjustment before mirroring, independently of the atlas's physical
rotation. Same-tile Flat and Scenery UnderAll ordering survives later depth
sorts without moving unrelated objects into a different global render layer.

Read-only Ghidra checks also resolved supplemental-source discrepancies in
damaged wall piece selection, UniqueNpc missing-table counts and tile-name sound
parsing. Structural parsing, resource availability, original executable
semantics and witnessed runtime behavior are separate evidence categories.

## Current limits

The outdoor region is one actual source sector, not the whole world. Explicit
development starts do not replace original MapList starts. Source tile/sector
events and ambient/light-scheme metadata are preserved but their complete
execution is unfinished. Only reviewed original Use hooks and explicitly opted
in heartbeat scripts may execute; importing attachments does not enable every
campaign script.

Original dialogue expressions, conversation UI, Sogg recruitment, follower
travel, reactions and campaign coverage remain subsequent integration work.
The [dialogue and party kernels](ORIGINAL_DIALOGUE_AND_PARTY.md) are prerequisites,
not proof that recruitment already works. No new Wine gameplay comparison is
claimed by these static source checks.

## Authoritative integration checks

The private actual-source host check loads both sectors and all 658 entities
including the development PC. It verifies all 8,192 cells, 601 derived static
identities, 56 original mobile identities, the four nonspatial items and Sogg's
real armor/attachment state. Original SCR1321 travels to temple `[83, 98]`;
SCR1322 returns to outdoor `[84178, 90220]`. Schema-15/rules-21 save/load retains
the same world instances, and a fresh host restores the same ownership ledger.
Sogg remains on his original map because follower recruitment is not installed.

The route from development start `[84191, 90237]` requires a long detour around
real source buildings. Pathfinding now expands a failed local search inside the
declared geometry before reporting no path; every attempt retains the allocation
cap and corner-cutting rules. The source terrain and occupants remain intact.

For the locally staged candidate, the optional native witness is:

```sh
OPENARCANUM_DATA_PATH=./local-data/original-shrouded-hills-2026-10-14/data \
OPENARCANUM_DEVELOPMENT_MAP=Arcanum1-024-fixed \
OPENARCANUM_SCRIPT_MANIFEST=./local-data/original-shrouded-hills-2026-10-14/data/scripts/arcanum/manifest.json \
npm run smoke:original-region
```

This requires privately converted data and a built desktop application. It is
not a general installation/import command or a bundled retail release.

Final delivery checks pass: 1,227 Node tests, 114 UI cases / 985 assertions,
strict TypeScript 7 checks for 597 authored sources, and production builds for
the engine, desktop, converter, GUI and 2,399 original plus six owned scripts.
The native original witness renders both maps, uses actual clicks for both
entrances and save/load, preserves 57 portable object references, and restores
the temple with one active map root and no loading overlay. Runtime errors and
failed asset requests are empty. Observer disconnect, fresh host, stale-stop
protection and child-process reaping checks pass. Owned travel and character
creation native regressions also pass. The initial outdoor capture confirms
continuous ground after correcting the varying Facade hotspot interpretation.
