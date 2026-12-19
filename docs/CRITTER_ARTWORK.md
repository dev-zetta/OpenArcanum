# Original Critter artwork identities and metadata repair

Original male Elf prototypes can render Human artwork because the old C++ JSON
converter retained only two of the three body-selector bits. The original
filename was correct, but the renderer built its path from the incorrect JSON
race. This delivery adds an explicit identity decoder/import path and repairs
37 original-correlated local prototype descriptors. Gameplay race and all other
prototype fields are preserved.

## Packed identity and filename resolution

[`CritterArtId.cts`](../@openarcanum/asset-converter/lib/src/art/CritterArtId.cts)
exports `decodeCritterArtId(rawId, options)` through the converter's `art` API.
It accepts an unsigned 32-bit original Critter ID, independently of the engine's
named enums. The result retains requested fields, separately resolved fields,
normalization reasons, original source entry, runtime resource path and an
editable visual descriptor.

| Bits  | Original selector                                 |
| ----- | ------------------------------------------------- |
| 28–31 | Type, requiring Critter ordinal 2                 |
| 27    | Gender: Female 0 / Male 1                         |
| 24–26 | Body: Human, Dwarf, Gnome/Halfling, HalfOgre, Elf |
| 20–23 | Armor                                             |
| 19    | Shield                                            |
| 14–18 | Frame                                             |
| 11–13 | Rotation                                          |
| 6–10  | Animation                                         |
| 4–5   | Palette                                           |
| 0–3   | Weapon                                            |

Art body is separate from character race. `0x2c002000` retains body 4, Male,
Underwear, no shield/weapon, Stand, South, frame/palette 0. It resolves to
`art/critter/efm/efmuwxaa.ART` and
`Critter/Elf/Male/Underwear/None/Unarmed/Stand`.

The supported naming order follows the supplemental original-compatible
implementation; selected original records and files provide the witnesses below:

1. Female Elf uses the Human female body. Plate/classic plate selects the male
   body, maps Elf to Human and Gnome/Halfling to Dwarf.
2. The archive's missing-art mask can replace animation/weapon selectors in
   its original ordered sequence.
3. Explode, Stunned, concealed default weapons, action animations and Walk
   apply their specific armor, weapon, shield or gender rules.
4. Filename aliases select shared `Both` plate artwork, `NoArmor` Explode
   artwork, and Sword artwork for a shielded two-handed sword.

Raw requested fields are never overwritten by these projections. Rotation,
frame and palette select presentation without changing the source filename.
Unsupported bodies, armor values, reserved animations/weapons and other art
families fail explicitly. This is a bounded Critter resolver, not a general
packed-art-ID implementation. Reference-backed normalization and successful
source-file/pixel witnesses are separate levels of evidence; every possible
selector combination has not been witnessed in the original game.

The original executable was also checked against the supplemental normalization
code. For Explode, `0x41D660` sets resolved gender to Male (1), whereas the
supplemental `name.c` sets Female (0). The decoder follows the executable here;
the separate filename projection remains Both/NoArmor. Original branch ordering
and all four missing-art lookup tables were checked independently. Private
repeatable evidence is under `local-data/research/critter-normalization-2026-10-14/`.

`parseCritterMissingArtMask(bytes, body, gender)` reads the known ten-mask prefix
of `art/missing.dat`. Its first signed word is a source-file-count fingerprint,
not a mask-array length. Monster/unique tails and fingerprint regeneration are
outside this parser. Lookup occurs after body/plate normalization and before
animation fallback. The private table is read from local data and never embedded
in redistributable code. Without a supplied mask, the decoder explicitly reports
`missingArt: 'not-applied'`; its structural candidate still requires availability
checking.

Evidence includes the supplied `Art.h`, supplemental TIG `art.c`, game `name.c`,
and original executable accessors. The observed getter at `0x503EBA` shifts by
24 and masks with 7. Ignored repeatable evidence is in
`local-data/research/original-headers/check-critter-art-ids.mts` and
`critter-art-identity-check.json`.

## Import directly from an original ID

```sh
npm run import:art -- --archive local-data/unpacked_data.zip \
  --art-id 0x2c002000 --output local-data/art-imports/elf-stand
```

Numeric imports read `art/missing.dat` from the same archive, resolve the source
entry case-insensitively, and require one actual matching ART member. Conflicting
explicit entry/resource paths reject. Selected palette, frame and direction must
exist in the exported data. `Visual.json` contains the editable renderer fields;
`ArtIdentity.json` retains raw/resolved identity and mask provenance. PNG atlases,
hash manifests, no-op reimports and separate candidates follow the existing
[ART import contract](ART_IMPORT.md).

The visual's `artIdentityVersion: 1` declares resolved filename fields. The
renderer honors its explicit Female/Both gender without decoding or rewriting
those fields. Changing the descriptor remains an ordinary modder edit, even
when original identity/resource metadata is retained.

Legacy descriptors omit that marker. Their nonhuman gender behavior remains
unchanged: 54 local Dwarf/Gnome/HalfOgre female descriptors have a separate old
producer inconsistency, and corresponding female atlas families are absent.
They are not repaired or reclassified by this delivery. Source availability is
checked instead of inventing missing artwork.

The later source census confirms that all 54 requested female source files are
absent and their female missing-art masks are fully set. Original executable
normalization maps only female Elf to Human; it does not justify a generic
female-to-Human repair. The existing legacy Male projection is preserved pending
investigation of original object-art initialization.

## Recover the verified male Elf metadata defect

```sh
npm run recover:critter-artwork -- \
  --original '../my_projects/OpenArcanumCpp/Data/#UNPACKED.zip' \
  --converted local-data/archives/Prototypes.zip --data local-data \
  --output local-data/recovered-critter-artwork-2026-10-14
```

The tool correlates type/permanent prototype ID and original `CURRENT_AID`, then
checks the legacy source name and every known current-artwork selector. It
changes only `Visual.classes.current.race` from Human to Elf. It preserves the
old `u1` breadcrumb, source spelling, pose/palette, gameplay stats, custom data
and all other fields. Explicit normalized identities and edited selectors are
preserved; conflicts are reported for review. Loose local prototypes take
precedence over archived JSON. Output is a reviewable tree with `Recovery.json`;
existing output is preserved through separate comparison candidates.

The current-art prefix reader consumes exactly 80 bytes of version-119 Pc/Npc
PRO data: two 24-byte ObjectIDs, object kind, five field-mask words and the first
base field at offset 76. It reports the unconsumed remainder and makes no claim
to validate a full PC record. The CLI independently parses NPC records to exact
EOF using the reviewed existing reader. On the local Critter set it examined
245 descriptors, verified 232 full NPC records and 13 PC artwork prefixes, and
produced 37 corrections with zero conflicts. The broader audit covers 510 Pc/Npc
prefixes, including 497 complete NPC records. The 34 female Elf descriptors
correctly retain Human female rendering.

All 37 corrected prototypes use original `CURRENT_AID = 0x2c002000`; the source
archive's missing-art mask does not change their resolved filename. The separate
54 nonhuman female legacy cases remain outside the repair.

The local installation adds 37 prototype overrides and 65 Elf Stand PNG/metadata
files. Original archives remain intact. The receipt and rollback inventory are
under `local-data/backups/critter-artwork-2026-10-14/installation.json`; generated
retail data remains ignored. Installing output is explicit and separate from
normal builds. Running recovery after installation reads those already-correct
loose overrides and reports no new corrections.

## Verification scope

Owned tests cover independent selector bits, filename normalization and branch
ordering, supplied/absent missing-art context, unsupported values, prefix bounds
and PC scope, clone isolation, selector conflicts, marker preservation, import
publication and importer/renderer path agreement.

Independent Pillow decoding matches all 32 exported palette/direction projections
of the original Elf Stand and all eight palette-0 legacy GIF frames, including
geometry and opaque colors. Every corrected prototype was compared with the
archive: only the current artwork race changes.

`smoke:critter-art` uses an isolated private data root and
`Gfx/CritterArtworkWitness.json`. It exercises the ordinary prototype manager,
an inherited visual, and the actual original Elf pixels. The fixture adds only
presentation sprites; it does not add game actors or change the controlled
character. Default Bates currently has no affected Elf actor, so the test does
not claim to repair a visible Bates NPC.

```sh
OPENARCANUM_DATA_PATH=./local-data/test-results/2026-10-14-critter-art/data \
  npm run smoke:critter-art -- --show --game-lifecycle
```

Other art families, remaining legacy producer inconsistencies, general PRO/MOB
conversion, dynamic palettes, equipment behavior and combat remain separate
work. Original files, recovered JSON and pixel witnesses stay private.

Validated on 2026-10-14: **880 Node tests**, **94 UI cases / 804 assertions**,
production builds and TS7 checks pass (520 authored files and 2,399 private
script modules). Native Critter identity, palettes, effects, original patrols,
NPC door traversal, perception, following, scripts, full Workshop/Bates gameplay,
checkpoint, renderer and lifecycle checks pass with no runtime errors or failed
resource requests; `glError` is 0. All 102 newly installed files match their
receipt hashes. Final private evidence is in
`local-data/test-results/2026-10-14-critter-art/verification-summary.json`.
