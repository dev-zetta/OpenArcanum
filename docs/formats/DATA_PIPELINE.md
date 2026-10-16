# File families and the active data pipeline

The supplied headers cover object/art APIs and multiplayer declarations. They
are not a complete specification of all Arcanum resource files. This matrix
identifies what was actually compared and where decoding occurs today.

| Family | Original data | Current path | Audit result / limit |
| --- | --- | --- | --- |
| DAT archives | Container for original game resources | Earlier C++ `archive_dat.*`; current workflows use local extracted ZIPs | No DAT header/implementation was supplied or newly certified by this audit. The active game does not consume a retail DAT directly. |
| PRO | Original version-119 prototype object, own numeric permanent identity and all applicable fields | Legacy C++ conversion to component JSON; reviewed TS inventory/script readers read original subsets | All 1,423 original identity/type headers match converted metadata; reviewed complete-record field schemas match. No general lossless TS PRO converter/writer. See [prototypes](PROTOTYPES.md) and [objects](OBJECTS.md). |
| MOB | Original version-119 normal object with prototype reference, its own identity and explicit override masks | Legacy C++ conversion, then bounded TS ownership/script recovery | All 53 Bates standalone MOBs in each supplied archive decode exactly through the supported reader. Dropped data, unsupported kinds and generic sparse/reference defects remain documented. |
| SEC | Sector wrapper around lights, tiles, roof cells, scripts and static object records | Historical conversion plus [roof/light recovery](../../@openarcanum/agate/tools/recover-sector-roofs.cts) and [static-script reader](../../@openarcanum/asset-converter/lib/src/scripts/SectorScriptBindings.cts) | Static types and current marker versions are bounded; source axes are reversed once at the conversion boundary. No sector header was supplied, so this is supplemental implementation/sample evidence. |
| MapList / PRP / JMP | Original map registry, 24-byte properties and count + 32-byte jump records | Bounded [OriginalMap reader](../../@openarcanum/asset-converter/lib/src/maps/OriginalMap.cts), separate declared-world travel rules | 81 registries/PRP/JMP files, 45 jumps; every JMP reconstructs exactly. Original numeric map identities and coordinate reversal verified against the supplied executable. Actual Bates stair scripts run headlessly both ways; complete campaign exits/followers remain open. See [map formats](MAPS.md) and [runtime travel](../TRAVEL.md). |
| ART | Type-dependent packed art IDs refer to separate palette-index animation files | Legacy C++ conversion, bounded TS reader/PNG importer, Critter/Monster ID resolvers and Pixi atlas drawing | Reader: 13,540 exact records / 437 opaque tails requiring explicit preservation; all 13,977 reconstruct byte-exact. Export: all present slots/directions within bounds, including all 437 tail-bearing records. Original-ID import and guarded male Elf metadata repair are implemented for the reviewed slice. Monster identities resolve all 184 NPCs; explicit slot-zero fallback handles ten absent requested palettes, and reviewed elemental Stand/Walk paths plus four Air overrides are installed locally. Other ID families, bulk mapping/migration, gender cases and combat timing remain open. See [artwork](ART.md), [import](../ART_IMPORT.md), [trailers](../ART_TRAILERS.md), [Critter](../CRITTER_ARTWORK.md) and [Monster identities](../MONSTER_ARTWORK.md) and [elemental recovery](../ELEMENTAL_ARTWORK.md). |
| SCR | Binary script instructions, arguments and control flow | [BinaryScript](../../@openarcanum/asset-converter/lib/src/scripts/BinaryScript.cts), editable TS conversion and server/client ScriptEngine | Existing local import covers 2,399 scripts and strict TS7 compilation. Parsing/conversion does not imply every operation works. These five headers do not define the SCR instruction format; [scripting](../SCRIPTING.md) describes separate evidence and supported execution. |
| DLG | Dialogue lines and expressions | Dependency indexing and bounded owned dialogue runtime | 709 local dependencies are indexed; full original expressions/campaign dialogue execution remain unfinished. No DLG format declaration was supplied in this set. |
| MES / rules | Text records, descriptions, flags and rule tables | [TS converter](../../@openarcanum/asset-converter/lib/src/converters/GlobalConverter.cts), named script symbols and strict reviewed rule loaders | Rule families have their own parsers. An AI packet is an `ai_params` record with 17 integers, not an original multiplayer packet. The five headers do not certify every rule table. |
| Original differences/saves | Original object difference streams plus complete saved world state | No retail save codec; modern authority checkpoints instead | Object-difference APIs appear in Obj.h; disk details need implementation evidence. Current schema25/rules v31 checkpoints include currency births/quantities/caches and world AI wrapper2 (original6/authored4). They are disposable modern engine files, not original save compatibility. |
| Original network packets | C-tagged packets/unions with nested ABI dependencies and variable tails | No original codec; Socket.IO authority protocol7 replaces it | Full enum reference is available; framing/packing/interoperability remain unverified. See [network](NETWORK.md). |
| Converted JSON/ZIP/atlases | Component documents, indexed texture atlases and module/rule overlays | [AssetLoader](../../@openarcanum/agate/src/shared/assets/AssetLoader.ts), [Prototype](../../@openarcanum/agate/src/shared/entity/Prototype.ts), [Spritesheet](../../@openarcanum/agate/src/client/isometric/Spritesheet.ts) | Modern intermediate formats. A filename, enum string or successful load cannot prove the source field was preserved correctly. |

Original values should enter an explicit import model before being normalized
for gameplay. Preserve version, original object/type/field identity, source
hash, record bounds, tagged references, sparse logical keys and unknown raw
bits. Normalize coordinates and names at a single documented boundary. A
runtime enum or JavaScript object layout is not a serialized-format definition.

The present engine trusts locally compiled script modules, verifies their
manifest/content identity, and exposes only approved authoritative gameplay
operations. That execution policy is independent of whether the source binary
was parsed successfully. Likewise, original packet declarations describe an
older network design; co-op/MMORPG work should extend current typed intentions
and world ownership rather than replicate arbitrary original field setters.

Original `CRITTER_GOLD` is a cached object handle, distinct from the integer
quantity on a Gold object. Full-region projection preserves absent versus
explicit null values and resolves nonnull GUIDs through the original ownership
graph into `Critter.goldId`. The original load postprocess resolves stored
references without scanning inventory to rebuild a null cache. Contradictory,
missing, destroyed or foreign cached targets reject under the stricter import
policy. See [currency evidence and runtime scope](../BARTER.md).

The same census now retains `CRITTER_ARROWS`, `CRITTER_BULLETS`,
`CRITTER_POWER_CELLS` and `CRITTER_FUEL` as `Critter.arrowsId`, `bulletsId`,
`powerCellsId` and `fuelId`. `NPC_SUBSTITUTE_INVENTORY` becomes
`Npc.substituteInventoryId`. Absent and explicit null values remain distinct;
nonnull references require retained Ammo/Container targets and loaded geometry.
These references do not imply ownership. In particular, a native generated NPC
can retain its seed's Ammo handle while owning a separately copied Ammo child.
Neither the converter nor the copy service remaps that handle by assumption;
see [original generators](../ORIGINAL_GENERATORS.md).
