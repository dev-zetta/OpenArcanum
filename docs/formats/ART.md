# ART IDs, animation files, and converted sprites

Audit date: 2026-10-14. This document describes the current conversion/rendering contract and its limits. It does not claim that all original drawing behavior is implemented. Subsequent [ART reader, atlas and presentation work](../ART_IMPORT.md) addresses action frames, named effect paths and declared palette selection. [Critter identities](../CRITTER_ARTWORK.md) add bounded ID/filename resolution and the verified male Elf repair. Bulk migration and other body/gender inconsistencies remain open.

## Native PC motion and attack content

`scripts/import-pc-motion.mts` imports the reviewed human male underwear PC 16086
profile from a local ART archive and a separately supplied native PC prototype:

```sh
npm run local -- node scripts/import-pc-motion.mts \
  local-data/unpacked_data.zip /path/to/16086.pro local-data/imports/pc-motion-v6
```

Build the converter first if its compiled atlas reader is absent. This command
does not execute or regenerate game scripts. Its output is a private content
bundle to review and incorporate into module data, not a complete module.
Identical imports do nothing; edited output is preserved and a changed import
is placed in a separate candidate with `Comparison.json`.

The v6 `rules/OriginalPcMotion.json` includes Walk, Run, combat Stand, Stunned,
four death animations, ordinary Stand, Attack (20) and AttackLow (21). It retains
the native prototype hash, original `missing.dat`, original ART bytes, resolved
file identities, metadata and every palette/rotation atlas. The supplied
`Art.h` ordered enums distinguish weapon 0 (no weapon) from weapon 1 (unarmed
combat); the renderer names them `Unarmed` and `Default`, respectively.
No equipment selector is cleared merely to find a different artwork file.

`OriginalPcMotionContent` independently validates the bytes through the active
authority content capture. Attack lookups accept only the captured body,
weapon, palette and valid frames; arbitrary or disposed handles fail. Original
action frames must address a stored frame. These immutable metadata/delta
reads grant no attack execution, pose mutation or damage permission.

On the supplied data, `hmmuwxbu.ART` is Attack (15 FPS, 9 frames, action frame 6)
and `hmmuwxbv.ART` is AttackLow (13 FPS, 7 frames, action frame 5). All 32 palette/rotation
stages per strike are checked against source pixels. A full 3,420-entity World
load and warm save/load passed; native player strike execution remains open.

## Evidence and scope

The local `original_source/Art.h` was read in full, lines 1–482. It declares the TIG art API, ordered enums, limits and draw flags. **It does not declare the disk ART header or a complete packed ART-ID layout.** Its `TIG_Anim_Data`, `TIG_Frame_Data` and `TIG_Art_Blit_Data` are runtime API structures; their pointers, buffer IDs and current color depth must not be interpreted as disk fields.

The separate local C++ project supplies the historical file reader and ID conversion:

- `my_projects/OpenArcanumCpp/Source/Converter/agate/arcanum/format_art.hpp:26–60`: disk-oriented header/frame records and animation flags.
- `.../art_png_convert.cpp:52–183,252–416`: the converter invoked by `resource_converter.cpp:53–54`; it produces GIF atlases despite its class name.
- `.../artid.cpp` and `.../artid_types.hpp`: type-dependent IDs and the JSON resource projection. Some of these declarations disagree with each other, as recorded below.
- The active [roof/light recovery tool](../../@openarcanum/agate/tools/recover-sector-roofs.cts), [sprite loader](../../@openarcanum/agate/src/client/Sprite.ts), [atlas reader](../../@openarcanum/agate/src/client/isometric/Spritesheet.ts), [roof layer](../../@openarcanum/agate/src/client/RoofLayer.ts) and [lighting layer](../../@openarcanum/agate/src/client/LightLayer.ts).

The local original archive contains **13,977 ART entries**. Five representative members were read completely, their frame tables parsed, and each frame payload decoded with the historical RLE rules. All five ended at the exact file boundary and every decoded frame matched `width * height`. This establishes the layout for those samples, not every ART flag combination. No game files or original headers are redistributed here.

| Original archive member | Flags | FPS | Palette slots present | Frames per stored rotation | Stored rotations | Action frame | Payload result |
| --- | ---: | ---: | --- | ---: | ---: | ---: | --- |
| `art/roof/BB1.ART` | `0x01` | 8 | 0 | 9 | 1 | 8 | 9 RLE frames; exact EOF |
| `art/light/Disk1x1.art` | `0x01` | 8 | 0 | 1 | 1 | 0 | 1 RLE frame; exact EOF |
| `art/critter/efm/efmbnsad.ART` | `0x02` | 10 | 0,1,2,3 | 10 | 8 | 9 | 80 RLE frames; exact EOF |
| `art/critter/hmf/hmfbnsad.ART` | `0x02` | 10 | 0,1,2,3 | 10 | 8 | 9 | 80 RLE frames; exact EOF |
| `art/critter/dfm/dfmbnsad.ART` | `0x02` | 10 | 0,1,2,3 | 10 | 8 | 9 | 80 RLE frames; exact EOF |

The three critter samples contain nonzero per-frame motion offsets. Their first frame hotspots/offsets are respectively `(30,71)/(0,-4)`, `(25,62)/(0,-4)` and `(20,48)/(0,-3)`. The roof sample's first hotspot is `(-95,0)`: hotspots are signed and can lie outside an image.

## Original identity and runtime names

An original art ID is a 32-bit value in game data, distinct from the bytes inside an ART animation file. `0xffffffff` is the empty-art sentinel. The type occupies the high nibble in the local C++ ID implementation and the active roof/light recovery code.

| Original type ordinal | Header category | Current resource path family |
| ---: | --- | --- |
| 0 | Tile | `Tile/...` |
| 1 | Wall | `Wall/...` |
| 2 | Critter | `Critter/...` |
| 3 | Portal | `Portal/...` |
| 4 | Scenery | `Scenery/...` |
| 5 | Interface | Separate GUI assets; absent from `Gfx.Types` |
| 6 | Item | `Item/...` |
| 7 | Container | `Container/...` |
| 8 | Internal | TIG internal art; absent from `Gfx.Types` |
| 9 | Light | `Light/...` |
| 10 | Roof | `Roof/...` |
| 11 | Facade | `Facade/...` |
| 12 | Monster | `Monster/...` |
| 13 | Unique NPC | `UniqueNpc/...` |
| 14 | Eye candy | `EyeCandy/...` |

**Do not use TS enum numeric values as these ordinals.** [Gfx.ts](../../@openarcanum/agate/src/shared/enums/Gfx.ts#L6) changes ordering and omits two categories. Its `new Enum([...])` uses the installed npm `enum` package's default values `1,2,4,...`, verified with local Node. [entity/Enums.ts](../../@openarcanum/agate/src/shared/entity/Enums.ts) does the same. Current resource loading predominantly uses string keys; these are internal named enums, not binary decoders.

The original header limits include four palettes, eight rotations/random variants, 16 tile point combinations, 64 tile bases, two genders and a nominal 512 art numbers. These are API limits, not a universal field layout: item, wall, facade and light identity have their own accessors and restrictions.

Selected packed fields supported by local implementations are:

| ID family | Fields, with bit 0 least significant | Evidence / qualification |
| --- | --- | --- |
| Roof | type 28–31; number 19–27; stored frame 14–18; hidden/fill bit 13; faded bit 12; palette 4–5; horizontal flip bit 0 | `decodeRoofId`; original header calls bit-13 behavior “hidden”, while the recovery/CE naming is “fill”. Preserve the raw bit until behavior is established for a feature. |
| Light | type 28–31; number 19–27; frame 12–18; rotation 9–11; shadow rotation/index 4–8; shadow bit 0 | `decodeLightId`. A shadow rotation can address 32 values; it must not be reduced to the eight ordinary direction labels. |
| Critter | type 28–31; gender 27; race/body 24–26; armor 20–23; shield 19; frame 14–18; rotation 11–13; animation 6–10; palette 4–5; weapon 0–3 | `artid.cpp:getCritterRace/getCritterArmor/...` and local TIG implementation `art.c:tig_art_critter_id_create`. Historical `ACritterArtId` incorrectly splits the race into two bits plus an unknown bit. |
| Monster | type 28–31 (12); species 23–27; armor 20–22; shield 19; frame 14–18; rotation 11–13; animation 6–10; palette 4–5; weapon 0–3 | `MonsterArtId.cts` follows the original constructor/getters and normalization. Source codes/missing masks come from private tables. See [identity coverage and limits](../MONSTER_ARTWORK.md). |
| Wall damage | left `0x400`; right `0x80` | Explicit macros in `Art.h:93–94`; historical converter uses these as `flag1/flag2` while resolving wall filenames/sides. |
| Portal damage | `0x200` | Explicit macro in `Art.h:96`; preservation is not an implementation of damaged-door behavior. |

This table deliberately does not turn every old C++ bitfield into a verified binary specification. Compiler-dependent bitfield declarations, unknown fields and declarations without sampled consumers need separate verification.

## Roofs and ordered artwork selectors

The header's roof enum describes **13 logical pieces backed by nine stored frames**. The four right-side pieces reuse mirrored left-side frames:

| Logical piece | Name | Stored frame | Mirrored |
| ---: | --- | ---: | --- |
| 0 | Left corner | 0 | No |
| 1 | Bottom-left edge | 1 | No |
| 2 | Top-left edge | 2 | No |
| 3 | Inner-left corner | 3 | No |
| 4 | Bottom corner | 4 | No |
| 5 | Inner-bottom corner | 5 | No |
| 6 | Inner-top corner | 6 | No |
| 7 | Top corner | 7 | No |
| 8 | Base | 8 | No |
| 9 | Right corner | 0 | Yes |
| 10 | Bottom-right edge | 1 | Yes |
| 11 | Top-right edge | 2 | Yes |
| 12 | Inner-right corner | 3 | Yes |

The recovery tool retains `rawId`, logical `piece`, flip, palette bits, fill and fade. It verifies converted roof frame dimensions and signed hotspots against the original ART, rather than inferring them from atlas coordinates. The roof renderer covers 4×4 ground cells, transposes the original SEC axes once, uses piece-specific coverage and directional flood boundaries, and treats mirrored roof hotspots specially. It implements player-driven roof hiding and covered-interior visibility. This is not a complete implementation of every original roof state accessor.

Other ordered enums must also remain distinct from their normalized names:

- `Art.h` wall segment 2 is `LeftCornerPlain`. The legacy converter deliberately maps this to Base and decrements subsequent segment indices before selecting `Utils::WallFullTypes` (`artid.cpp:979–988`). Its absence from the TS `WallType` list is therefore not evidence of an accidental one-position shift in the current string asset paths. An importer still needs the explicit original-to-runtime mapping.
- The five original critter body categories are humanoid, dwarf, gnome/halfling, half-ogre and elf. `Gfx.Race` instead lists Human, Dwarf, Gnome, Halfling and Elf; the old resource producer emits `HalfOgre`. Do not infer a body mapping from that TS list.
- Original direction ordinals run up, up-right, right, down-right, down, down-left, left, up-left. The conversion uses North through NorthWest labels. Reversed map axes and screen projection remain separate from this label translation.
- Animation slots include explicitly unused values. TS labels such as `KickLow`, `Disassemble` and `Unknown4` are conversion-era names at those positions, not proof that the original header assigns those semantics. Stand remains slot 0, Walk 1, StealthWalk 3, Run 6, Attack 20 and AttackLow 21.
- Item image selectors have four original meanings: isometric, inventory, paper doll and schematic. Runtime Ground/Inventory/Paper/Schematic names preserve this distinction; equipment behavior is separate.

## Coverage of all 16 header enums

This matrix covers every `typedef enum` in `Art.h`, including types with no current consumer. Counts below exclude `_max` sentinels and distinguish aliases from distinct values. A matching name table establishes asset-name translation, not original gameplay behavior. The legacy tables checked here are in `entity/entity_utils.hpp`; current TS definitions are in [entity/Enums.ts](../../@openarcanum/agate/src/shared/entity/Enums.ts) and [Gfx.ts](../../@openarcanum/agate/src/shared/enums/Gfx.ts).

| Header enum / selectors | Legacy conversion and current consumer | Coverage / remaining qualification |
| --- | --- | --- |
| `TIG_Art_List` — 15 types | `AArtId::AType/getName/toJson`; `Gfx.Types` and `GfxPathBuilder` dispatch named resource families. | Partial named coverage: Interface is separate GUI art; Internal is absent. TS flag values/order are not original type IDs. |
| `TIG_Roof_Segment` — 13 logical pieces | `ARoofType`; active `decodeRoofId` and `RoofLayer` consume the nine frames plus four mirrored pieces documented above. | Implemented piece mapping/coverage for the recovered slice. Hidden/fill/fade accessor behavior is not fully reproduced. |
| `TIG_Wall_Segment` — 46 selectors | `AWallType` retains the header sequence; `artid.cpp:979–988` projects it through the 45-name `WallFullTypes` table; TS `WallType` has those 45 normalized names. | Partial, explicit folding/clamping. Plain-corner handling and original selector 1 also projecting to Base need a real original-ID/filename witness before claiming the whole mapping correct. No automatic TS numeric ordinal conversion is valid. |
| `TIG_Art_Race` — 5 art body categories | The bounded Critter decoder uses explicit original body masks/tables and separate normalized render fields. Legacy string tables and Gfx paths remain distinct from original ordinal values. | The male Elf two-bit defect has a guarded local repair. Female/plate normalization and other unresolved legacy producer cases must not be corrected by blindly copying raw body bits. Gameplay race remains separate; see [identity contract](../CRITTER_ARTWORK.md). |
| `TIG_Art_Specie` — 32 species | Header order matches the legacy `MonsterTable`/`MonsterTableNames` species sequence after descriptive renaming; all 32 `MonsterTableNames` strings exactly match TS `MonsterSpecie` order. `GfxPathBuilder` loads Monster by `data.name`. | [Numeric Monster imports](../MONSTER_ARTWORK.md) read species23–27/armor20–22 and private tables. All 184 current identities resolve; explicit palette-zero fallback and [elemental recovery](../ELEMENTAL_ARTWORK.md) address the ten missing palettes, canonical atlas paths and four Air descriptors. Bulk migration remains open. Separate TS `Monster` has alternate spellings, including `Ord` at the Orc slot; do not substitute it for the converter table. Original species size/portal capability lookup behavior is not implemented. |
| `TIG_Art_Size` — Small/Normal/Large | C++ `ASizeType` repeats the three names. No conversion accessor or active TS art-size enum/lookup was found. Armor SizeSmall/SizeLarge flags are separate data. | Unimplemented art-body/species size classification. Do not infer original size from texture dimensions or from the armor flags. |
| `TIG_Art_Armor` — 9 armor selectors | Legacy `ArmorTableNames` and TS `Armor` match exactly for the nine ordinary names plus extra `NoArmor`; Gfx paths consume armor strings. | Named artwork supported. `NoArmor` is the conversion's `xx` filename marker, **not** header armor ordinal 9: that value is the header sentinel. Original armor eligibility/equipment behavior is outside this mapping. |
| `TIG_Art_Shield` — 2 states | Legacy `ShieldTableNames` and `getCritterShieldStateName` emit None/Shield; `Gfx.Shield` and critter/monster/unique-NPC path fields consume those names. Entity `Shield` instead uses ShieldNone/ShieldAttached. | Two-state artwork naming covered; enum numeric representations remain separate. Shield equipment/combat behavior is not established by this art selector. |
| `TIG_Art_Anim` — 26 slots | Legacy `AnimationTableNames` and TS `Animation` match exactly in all 26 positions; sprite path and frame playback consume animation names. | Partial semantic coverage: unused header slots have conversion-era names. Presentation now consumes action-frame metadata; authoritative timing and movement offsets remain open. |
| `TIG_Art_Weapon` — 15 slots | Legacy `WeaponTableNames` and TS `Weapon` match exactly in 15 positions; Gfx paths consume weapon names. | Named paths covered, with semantic differences: header no-weapon/unarmed become Unarmed/Default, two-handed sword becomes Longsword, and unused slots become Unknown names. `getWeaponTypeName` additionally aliases Unknown2/Unknown3 to TechGun; do not claim complete original slot semantics from string-table equality. |
| `TIG_Art_Item_Image` — 4 images | Legacy `ItemDiplayTypeName` and TS `ItemDisplay` exactly match Ground/Inventory/Paper/Schematic; Item paths use `display`. | Verified named translation from isometric/inventory/paper-doll/schematic. This does not implement equipment or schematics. |
| `TIG_Art_Rotation` — 8 rotations | Legacy `getDirectionName`, exported direction directories and TS `Direction` use North through NorthWest; `Sprite` selects stages. | Eight-direction names covered. Tile/Wall/Portal atlases intentionally use North in the sprite accessor; original per-type ID/frame conventions and mirrored geometry still need their explicit adapters. |
| `TIG_Art_Scenery_Category` — 23 categories | Legacy `getSceneryTypeName` emits the same 23 names in TS `Scenery`, including TreeLarge/Plant/MachineLarge/LightSource/Bed normalization; Gfx paths use category/name. | Named art categories covered; category-specific object behavior and light-source behavior are separate. No ordinal use of npm enum values is valid. |
| `TIG_Art_Eye_Candy` — 3 layers | Legacy `EyeCandyLayerFullNames` and TS `EyeCandyLayer` share Foreground/Background/Underlay; legacy adds a fourth Invalid sentinel. `convertEyeCandyArt` maps `_f/_b/_u` suffixes. | Named paths include effect and layer and reject invalid input. The [reviewed potion effects](../POTIONS.md) now load original ART into bounded foreground/background slots with additive blending, source palette fallback and full final-frame lifetimes. Underlay, complete goal persistence and original-game raster parity remain unfinished. |
| `TIG_Art_Eye_Candy_Scale` — 8 distinct scales | Header aliases min/scale0 and normal/scale4, with max/scale7. Legacy `AEyeCandyArtId/toJson` does not expose a named scale; TS has no corresponding scale enum/decoder. | Unimplemented original scale mapping. `Visual.render.scale` is a generic optional field, not evidence of mapping scale indices 0–7 to original drawing behavior. |
| `TIG_Art_Container_Type` — 8 categories | Legacy `getContainerTypeName` and TS `Container` share JunkPile/Chest/Barrel/Bag/Box/Furniture/Bookstand/Misc; Gfx paths consume category/name. | Named artwork categories covered. Current container ownership/locks are authoritative features elsewhere; their presence does not implement every original art frame/state rule. |

The exact legacy-to-TS table comparisons were run locally for MonsterSpecie (32), Armor (10 including the non-header marker), Weapon (15), Animation (26), ItemDisplay (4), and EyeCandyLayer (three shared names plus the legacy Invalid sentinel). Scenery and container getter assignments were read against their TS lists. No claim of complete original species-size or eye-candy-scale behavior follows from this coverage.

## Demonstrated ART file layout

The following little-endian layout comes from `format_art.hpp`, the invoked converter, and the complete sample decodes above. It is **not** obtained by dumping the public API structs in `Art.h`.

| File offset | Size | Observed / reader field |
| ---: | ---: | --- |
| 0 | 4 | Animation flags |
| 4 | 4 | FPS |
| 8 | 4 | Bits per pixel; supplemental TIG reader requires 8. Legacy C++ mislabeled this word `rotationCount`. |
| 12 | 16 | Four palette presence/pointer-like words; nonzero entries identify stored palettes |
| 28 | 4 | Action frame |
| 32 | 4 | Frame count per stored rotation |
| 36 | 32 | Eight frame-info words |
| 68 | 32 | Eight per-rotation size words |
| 100 | 32 | Eight frame-data words |
| 132 | Variable | One 1,024-byte palette per present palette slot, in slot order |
| Following palettes | `28 * rotations * frames` | Contiguous frame records |
| Following frame records | Sum of stored sizes | Frame index-byte payloads in matching order |
| Following declared payloads | Optional opaque bytes | Preserved only with explicit `trailingData: 'preserve'`; strict decoding rejects. No trailer format is claimed. |

The pointer-like words are not followed as absolute file offsets by these readers. Their broader runtime meaning is not established by the header alone. The legacy converter counts present palette slots and renumbers them densely, losing original identities. The new reader preserves sparse slots, tested against a real `[0,2,3]` source and owned fixtures.

Each demonstrated disk frame record has seven 32-bit words: unsigned width, unsigned height, unsigned stored byte size, signed hotspot X/Y, and signed movement offset X/Y. The public `TIG_Frame_Data` has only six words because it omits stored payload size; its offsets are consequently different.

If stored size equals `width * height`, the converter treats the payload as raw palette indices. Otherwise it expands RLE: the low seven bits of a control byte are the run count; high bit set copies that many literal index bytes, otherwise the following index byte is repeated. The new bounded reader rejects truncation, zero runs, overflows and surplus/insufficient output. The initial five samples exercised compressed frames; the subsequent corpus check witnessed 712 raw frames. See [reader coverage and limits](../ART_IMPORT.md).

The later opt-in preservation check covers all 13,977 source records and 2,059
raw frames, retaining exact opaque trailers on 437 files. The original executable
closes after declared data rather than requiring EOF. This does not relax frame
decoding or establish the trailer's purpose; see [ART_TRAILERS](../ART_TRAILERS.md).

Palette words in the samples use B,G,R,zero bytes, equivalently `0x00RRGGBB` in a little-endian 32-bit integer. The converter expands colors and makes **palette index 0 transparent**. Its RGB is not fixed: sampled index-0 values include `0x000000ff` and `0x000b0bd2`. `TIG_ART_TRANSPARENT_COLOR` declares green for internal video buffers; that constant must not replace the source index transparency rule. Palette recoloring and runtime palette callbacks remain separate features.

## Flag namespaces and rendering coverage

Animation flags match the historical file reader's six low bits:

| Bit | Header flag | Current handling |
| ---: | --- | --- |
| `0x01` | Single rotation | Reader stores one stage; the bpp word at offset 8 still equals 8. Roof metadata recovery requires this flag. |
| `0x02` | Move | Converter writes `animated:true` and preserves frame `delta`; runtime world motion currently comes from authoritative tile segments. This flag does not mean “all animated artwork”. |
| `0x04` | Font | Declared; no general ART-font import/render path established in the active asset converter. |
| `0x08` | Facade | Converter marks Facade; header requires SingleRotation too. General facade walkability/art behavior is incomplete. |
| `0x10` | Eye candy | Converter marks EyeCandy; complete type/scale/translucency behavior is not implemented. |
| `0x20` | Light | Converter preserves a `light` metadata marker; static lighting has its own restricted renderer. |

`TIG_ART_SAVE_*` bits control an exporter and are not animation flags. `TAB_*` bits control a blit invocation and are not fields to read from an ART file. Blit flags cover X/Y flipping, original/override palettes, add/subtract/multiply blending, several alpha modes, constant/array/lerped color, stipple and scratch-buffer state. Current Pixi atlas drawing and static illumination do not implement the complete TIG blitter contract.

Static lighting uses recovered original mask images, signed hotspots, original RGB bytes and screen-pixel offsets; its additive mask contributions are multiplied with artwork. [LightLayer.ts:123–149](../../@openarcanum/agate/src/client/LightLayer.ts#L123) explicitly excludes original shadow behavior, animated masks, dark lights, ambient-following flags, the original sample grid and wall gradients. Unsupported nonzero-flag lights are skipped and reported. Declared ART shadow bits or eight-stage atlases do not establish those behaviors as supported.

## Converted atlas contract and confirmed gaps

Normal converted resources use `Gfx/2D/<family-specific path>/<palette>/<direction>/Stage.json` and `Sprite.gif` (or explicitly marked PNG), plus `Meta.json`. The atlas's numeric trailing frame key selects an image rectangle. `center` carries signed ART hotspots and becomes the Pixi texture's default anchor; it is not atlas packing trim. `delta` carries per-frame motion and is retained in the metadata, but is not currently used as root motion. Rotated/trimmed atlas rectangles are atlas packing features, separate from ART rotation/stage selection.

Most active graphics are inherited from the C++ conversion and recovered selectively by tools. The strict TS reader now preserves palettes/frame data, and an explicit importer generates bounded indexed PNG atlases with every present slot. Reviewed resources have independent pixel verification; bulk migration is unfinished. The following records the original audit findings and their current status:

| Priority | Finding and concrete evidence | Proposed correction / acceptance evidence |
| --- | --- | --- |
| Export/selection implemented; bulk migration open | Legacy `art_png_convert.cpp:252` exports only palette 0; local `Gfx.zip` contains 46,564 `Stage.json` entries under slot 0. | The new exporter preserves all present IDs. [Sprite](../../@openarcanum/agate/src/client/Sprite.ts) honors inherited `variant` or explicit `palette`, with missing slots rejected by default or resolved to physical 0 under a verified explicit declaration. Cache identities use the actual slot. Native Elf colors, sparse rejection and sixteen elemental/DeathKnight Stand/Walk variants are witnessed. Legacy resources, roof bookkeeping and the global tile atlas retain slot 0 pending their explicit migration. |
| Resolved for presentation; authoritative action timing remains open | The converter writes `Meta.triggerFrame`, but the audited Sprite implementation hardcoded trigger frame 1. Sampled originals use action frame 9, and converted Elf/Barbarian/Axe/Attack metadata contains trigger frame 7. | Now consumes validated metadata, crossing skipped/wrapped frames with bounded presentation-only callbacks; see [current contract](../ART_IMPORT.md#runtime-action-frames-and-replacement). Authoritative combat effects remain unfinished. |
| Male Elf defect repaired; other body cases open | Historical `ACritterArtId` splits body bit 26 into `u1`. The correct original body getter reads three bits. | The new decoder preserves raw selectors and resolves filename fields separately. A guarded original-PRO comparison repairs 37 male Elf descriptors, with native source-pixel evidence. Female Elf Human fallback is preserved; 54 other nonhuman female legacy descriptors need separate investigation. |
| Resolved for named resource loading | The audited path builder omitted `data.name`, while legacy conversion writes `<name>/<layer>`, confirmed by 652 local eye-candy atlases. | [GfxPathBuilder](../../@openarcanum/agate/src/shared/assets/GfxPathBuilder.ts) now includes and validates the effect name and layer. Existing BoxDestroy artwork resolves; original scale/translucency semantics remain unfinished. |
| Explicit feature gap | Per-frame motion offsets are exported to `delta` (`art_png_convert.cpp:328–333`), but the atlas reader's attempted handling is commented out; authoritative locomotion currently interpolates tile segments. Real samples have nonzero offsets. | Keep visual root motion separate from authoritative collision; decide how original offsets affect each animation and verify a complete original walk cycle before adding movement effects. |
| Semantic cleanup | `Gfx.Types`, `Gfx.Race`, `WallType` and Animation names are not direct copies of original ordered enums. Their npm numeric values are flags, and some labels/folded categories differ deliberately. | Maintain explicit binary ordinal tables independent of named runtime enums; test mappings at import boundaries. Do not “fix” list order without checking existing string paths. |

Further unimplemented areas include dynamic palette recoloring/blending, complete wall damage/corner rules, all eye-candy scale/layer/translucency rules, facade tile/walkability behavior, original ART font handling, general filename/art-ID mapping and bulk migration. Bounded explicit atlas import, strict reader coverage and rejected trailing-data variants are documented in [ART_IMPORT](../ART_IMPORT.md). Header declarations alone do not demonstrate the remaining features working.
