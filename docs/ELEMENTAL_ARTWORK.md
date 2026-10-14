# Palette fallback and elemental artwork recovery

Reviewed original artwork now supplies the missing Fire, Water and AirElemental
atlas paths, with Stand and Walk presentation. Four AirElemental prototype
descriptors receive a guarded weapon correction. An explicit palette policy
also handles ten original Monster variants whose requested palettes are absent.
Gameplay fields and original archives are preserved.

## Original palette behavior

The original drawing APIs use the requested stored palette, or slot 0 when that
palette is absent. They do not compact sparse slots or choose the first stored
palette. The palette-existence API remains strict and reports missing entries.
The distinction matters: an availability query and drawing an original ID have
different contracts.

Executable evidence includes animation-data selection at `0x503130–0x50315C`,
sprite-buffer selection at `0x5055C6–0x5055D9` and general blitting at
`0x5062CE–0x506325`. The private repeatable check under
`local-data/research/palette-fallback-2026-10-14/` verifies 23 byte sequences and
the headers of all 13,977 local ART files. Every file has slot 0, including the
sparse `[0,2,3]` file. This is static executable and file evidence; it is not a
Wine screenshot comparison or complete dynamic-palette implementation.

The atlas exporter accepts `missingPalette: 'fallback-zero'`. The CLI spelling is:

```sh
npm run import:art -- --archive local-data/unpacked_data.zip \
  --art-id 0xce002030 --missing-palette fallback-zero \
  --output local-data/art-imports/air-stand
```

Strict rejection remains the default. An explicit sparse export declares
`Meta.json.paletteFallback: 'zero'` and requires physically stored slot 0.
`paletteSlots` still lists only original stored slots; no palette images are
duplicated. A complete four-slot export needs no fallback declaration.

The renderer keeps the requested `variant`/`palette` on the visual descriptor
and uses the actual stored slot for textures and cache keys. Present slots win.
An absent requested slot uses 0 only when that atlas declares the policy.
Explicit `palette` selectors also obey that declaration. Invalid declarations
or missing slot 0 fail before replacing a complete loaded sprite. Legacy
metadata and undeclared sparse atlases retain their existing behavior; roof and
tile restrictions remain unchanged.

Numeric imports retain original packed fields. When a requested palette falls
back, `ArtIdentity.json.presentation.palette` and the import manifest record
`{ requested, stored: 0, policy: 'slot-zero' }`. The declaration and projection
participate in artifact identity. Identical imports remain no-ops; edited or
changed output produces candidates under the [import contract](ART_IMPORT.md).

## Guarded AirElemental correction

```sh
npm run recover:monster-artwork -- \
  --original '../my_projects/OpenArcanumCpp/Data/#UNPACKED.zip' \
  --converted local-data/archives/Prototypes.zip \
  --art local-data/unpacked_data.zip --data local-data \
  --output local-data/recovered-monster-artwork-2026-10-14
```

The recovery tool correlates original and converted prototype identities, reads
the original current ART ID and the ART archive's private names/missing masks,
and independently parses full NPC records to exact EOF. It reports PC prefixes
separately without claiming a complete PC parse or applying the NPC repair.
Signed generic `CURRENT_AID` values are compared as unsigned artwork IDs.

Only original AirElemental NPC no-weapon Stand identities whose mask establishes
the verified Default-weapon fallback are eligible. All known legacy visual
selectors and the pre-fallback resource breadcrumb must match. Explicit imported
identities and modder edits are preserved. The only changed field is
`Visual.classes.current.weapon`, from `Unarmed` to `Default`.

The local audit examines 184 original Monster NPCs and produces four corrections:
28330, 28402, 28403 and 28404. Palette hints 0–3, resource spelling, gameplay
fields and custom data stay unchanged. Recovery output is a reviewable artifact
with hashes and comparison candidates; publishing it does not install it into
active game data.

The verified local installation adds 221 loose files: 217 atlas files across
nine resource paths and four prototype overrides. Existing files and archives
are not replaced. The receipt, file hashes and rollback instructions are in
`local-data/backups/elemental-artwork-2026-10-14/installation.json`. Running
recovery against the installed data reports four already-correct descriptors
and zero new corrections.

## Atlas resources and movement

Canonical Stand and Walk atlases are generated for FireElemental,
WaterElemental, AirElemental and DeathKnight. This fixes the old converter's
loss of uppercase elemental species prefixes without modifying shared legacy
archive paths. Source-name lookup ignores case; runtime family names remain
explicit.

The current client switches an NPC's Stand/Walk animation while retaining its
weapon descriptor. A repaired AirElemental therefore requests Default/Walk.
Original missing-art normalization of `0xce002071` resolves that request to
the Unarmed Walk source. A separately reviewed Default/Walk atlas alias uses
exactly that original source, pixels and geometry. The numeric importer retains
its canonical path checks; the alias uses an explicit source-entry/resource
import and is recorded in the private import/installation evidence.

All nine exported resources have independent pixel verification against eight
unique source ART files: 1,224 physical source projections and 1,344 exported
palette/frame comparisons including the alias, across 104 PNG sheets.
The source palettes, geometry, signed hotspots and motion remain unchanged.

The ten missing requested palettes are nine elemental variants and DeathKnight
28470's palette 3. All resolve to stored palette 0 under the explicit policy.
The 184 original Monster current identities now have supported display
selections through this adapter: 174 use their stored requested slots and ten
use the verified fallback. This is source-selection coverage; it does not mean
all legacy Monster atlases have been migrated to every original palette.

## Native verification and limits

`smoke:monster-art` accepts an ignored `Gfx/MonsterArtWitness.json`. The current
fixture loads all sixteen affected species/variant prototypes through the
ordinary prototype manager and inherited visual properties. It checks Stand,
Walk and restoration against independent source pixels and hotspots, keeps
requested selectors intact, and verifies physical-palette cache sharing and
isolation. Presentation sprites add no authoritative actors or game effects.

```sh
OPENARCANUM_DATA_PATH=./local-data/test-results/2026-10-14-elemental-art/data \
  npm run smoke:monster-art -- --show --game-lifecycle
```

The default Bates map contains none of these elemental encounters. This fixture
does not establish original Monster AI/combat, campaign behavior, dynamic
recoloring/blending or every original palette API. General artwork migration,
six reserved Monster selector files, the separate nonhuman female cases and
other packed artwork families remain open.

Validated on 2026-10-14: **944 Node tests**, production builds and strict TS7
checks pass (527 authored files plus 2,399 private script modules). Native
sixteen-prototype Stand/Walk/restoration, palette/cache, trailer, Critter and
action-frame checks pass, along with original patrols, complete Workshop/Bates
gameplay and checkpoints, desktop startup and session lifecycle. Reports contain
no runtime errors or failed resource requests; renderer pixel checks report
`glError: 0`. The native screenshot was inspected. All 221 installed hashes
match the receipt, and three earlier strict imports remain true no-ops with
unchanged content identities. Final private evidence is in
`local-data/test-results/2026-10-14-elemental-art/verification-summary.json`.
