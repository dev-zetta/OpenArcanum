# Original Monster artwork identities

The converter now imports Monster artwork from original numeric ART IDs. It
uses an explicit 32-species mapping, the source archive's `monster.mes` names
and its missing-art masks. It emits editable visual metadata for the TypeScript engine
and deterministic PNG atlases through the existing import contract.

This covers artwork identity and presentation. Monster gameplay race, AI,
combat and prototype state are separate concerns.

## Packed fields and source resolution

[`MonsterArtId.cts`](../@openarcanum/asset-converter/lib/src/art/MonsterArtId.cts)
exports `decodeMonsterArtId`, `parseMonsterArtNames` and
`parseMonsterMissingArtMask` through the converter's `art` API.

| Bits  | Original selector        |
| ----- | ------------------------ |
| 28–31 | Type: Monster ordinal 12 |
| 23–27 | Species, 0–31            |
| 20–22 | Armor, 0–7               |
| 19    | Shield                   |
| 14–18 | Frame                    |
| 11–13 | Rotation                 |
| 6–10  | Animation                |
| 4–5   | Palette                  |
| 0–3   | Weapon                   |

Monster species uses five bits and armor uses three. Critter body/gender fields
must not be applied to this family. Plate does not remap Monster species.
Original constructors/getters and normalization were checked against the local
executable, including constructor `0x503CD0`, species getter `0x503F3A`, armor
getter `0x504055` and normalization branch `0x41D6D4`. Private repeatable evidence
and exact opcode/hash checks are under
`local-data/research/monster-art-2026-10-14/`.

The decoder keeps original requested fields separate from resolved fields and
filename-only aliases. Missing-art fallback runs first, in the original ordered
19-case sequence. Action, Walk, concealment, Stunned and Explode rules then
normalize weapon/shield/armor. Explode uses `NoArmor`/`xx` only for filenames;
a shielded two-handed sword uses the Sword filename alias. Frame, rotation and
palette remain requested presentation selectors.

Source codes come from the caller's private table; retail `monster.mes` contents
are not embedded in the public converter. The bounded parser requires exactly
one entry for each ordinal 0–31, accepts UTF-8/ASCII text, whitespace, CRLF and
line comments, preserves source-code case and rejects malformed/unconsumed
records or path-like tokens. Different species may intentionally share a code.
Runtime names follow the existing converter vocabulary, including `WereRat`,
`WillOWisp` and `Werewolf`. They are not powers-of-two engine enum values or
inferred by capitalizing a filename.
The existing weapon vocabulary calls original `no_weapon = 0` `Unarmed` and
original `unarmed = 1` `Default`; the decoder preserves that established mapping.

The missing-art parser reads the known 172-byte prefix: a signed file-count
fingerprint, ten Critter masks and 32 Monster masks. Monster mask `species` is
at offset `44 + 4 * species`. It validates every known mask; UniqueNpc data
beyond the prefix is left uninterpreted. The local table's fingerprint is 4,601,
matching the local Critter/Monster/UniqueNpc ART file census; regeneration and
general fingerprint validation are outside this API.

## Import and edit

```sh
npm run import:art -- --archive local-data/unpacked_data.zip \
  --art-id 0xce002000 --output local-data/art-imports/air-stand

npm run import:art -- --archive local-data/unpacked_data.zip \
  --art-id 0xc3802140 --trailing-data preserve \
  --output local-data/art-imports/mummy-fidget
```

The first ID is AirElemental prototype 28330's current artwork. Its archive
mask changes no-weapon Stand to Default-weapon Stand, resolving
`Monster/AirElemental/Underwear/None/Default/Stand`. The second selects
LesserMummy ConcealFidget; it is derived from prototype 28384's Stand identity
by changing the animation selector, rather than recovered as that prototype's
current animation. Its source has a two-byte opaque trailer, so explicit
[preservation](ART_TRAILERS.md) is required.

Numeric imports dispatch Critter (2) and Monster (12) explicitly. Monster imports
require exactly one bounded `art/monster/monster.mes` and `art/missing.dat` from
the same archive, plus one matching resolved ART file. Source lookup ignores
case, including the original uppercase elemental and other species directories.
Conflicting explicit entry/resource names and unavailable stored frame/direction
selections reject before publication. Missing palettes reject by default; an
explicit [slot-zero policy](ELEMENTAL_ARTWORK.md) can record and reproduce the
original drawing fallback without changing requested identity.

`Visual.json` contains ordinary editable `type`, `name`, armor/shield/weapon,
animation, stage, frame and palette-variant fields. The renderer consumes these
fields directly; retained original IDs do not override edits.
`ArtIdentity.json` uses `openarcanum-monster-art-identity` version 1 and records
requested/resolved fields, fallback evidence and source-table provenance.
`Import.json.nameTable` records its original entry and SHA-256. All output,
including the identity metadata, participates in the content hash.

Identical imports remain no-ops; edited output or changed name-table provenance
produces separate candidates and comparison reports. Existing Critter imports
retain their schema and content identity. Normal builds regenerate compiled
code, not artwork. Original archives are preserved; generated game data stays
private and ignored.

## Verified coverage and remaining gaps

The local original Monster archive has 514 ART files across 32 species. All
184 Monster NPC prototypes pass the existing complete PRO parser to exact EOF.
All 184 decoded identities resolve to the same source files as the independent
original-rule census. Of their requested presentations, 174 select physically
stored frame/direction/palette data. Ten request absent palettes: nine elemental
variants and DeathKnight prototype 28470's palette 3. Strict imports reject
those selections; the later [verified slot-zero policy](ELEMENTAL_ARTWORK.md)
supports all ten through an explicit declaration, giving 184 supported source
display selections without fabricating stored palettes.
Six archived files use reserved animation/weapon selectors outside this bounded
numeric decoder; counting files does not establish selector coverage.

The audit found 172 existing canonical legacy atlas paths and twelve absent
elemental paths. Legacy lowercasing loses the uppercase Fire/Water/Air source
prefix during conversion. Four AirElemental legacy descriptors also retain
no-weapon Stand rather than the verified missing-art Default fallback. The
later [elemental recovery](ELEMENTAL_ARTWORK.md) installs the reviewed canonical
Stand/Walk atlases and four guarded weapon-only prototype overrides, keeping
modder edits and original archives intact. Bulk palette migration remains open.

Independent Python/RLE and Pillow checks match all 512 palette/direction/frame
projections across 40 exported PNG sheets: 384 LesserMummy projections and 128
AirElemental projections. Original colors, transparent indices, geometry,
hotspots and motion match. Native `smoke:monster-art` loads four selected
presentations through the ordinary Sprite loader, including distinct Mummy
palettes/directions and two Air frames. It checks source pixels and geometry,
leaves player/world state unchanged, and disposes the presentation sprites.

```sh
OPENARCANUM_DATA_PATH=./local-data/test-results/2026-10-14-monster-art/data \
  npm run smoke:monster-art -- --show --game-lifecycle
```

UniqueNpc, general Scenery/Container/Portal identity mapping, bulk palette
migration, dynamic recoloring and combat remain open.
Native proof here concerns the isolated imported artwork, not an original
Monster encounter, NPC AI change or campaign-completion claim.

Validated on 2026-10-14: **913 Node tests**, production builds and strict TS7
checks pass (523 authored files plus 2,399 private script modules). Native
Monster, trailer, Critter, palette and action-frame checks, complete Bates
gameplay/checkpoints, desktop startup and session lifecycle pass with no runtime
errors or failed resource requests. The shared Monster/trailer scenarios were
rerun after adding explicit palette, direction and atlas-key assertions.
Renderer pixel checks report `glError: 0`; the native Monster screenshot was
inspected. Final reports and exact source hashes are under
`local-data/test-results/2026-10-14-monster-art/verification-summary.json`.
