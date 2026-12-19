# Original object fields and serialization audit

This audit compares the privately supplied `original_source/Obj.h` with the
current TypeScript recovery tools, the earlier C++ converter and local original
records. It documents the original object model and the limits of our current
importers. The supplied header is not included in this repository. Numeric enum
members are listed in [ENUMERATIONS.md](ENUMERATIONS.md); prototype identities
are discussed separately in [PROTOTYPES.md](PROTOTYPES.md).

## Evidence levels

- **Header declaration:** the supplied `Obj.h`, identified by the source hash
  in the enum catalog. Source line references below refer to that private file.
- **Supplemental implementation:** local `arcanum-ce` commit
  `36cd712d135bfb76fa6d0ede6803d521a2b391f7`, under
  `repositories/dutch/arcanum-ce/src/game`. Its reconstructed code helps explain
  packing, but is not the missing original `Obj.c`.
- **Record observation:** original PRO/MOB/SEC bytes read locally and checked
  against record boundaries. Successful decoding validates those records and
  the fields exercised by them, not every object kind or retail revision.

The supplied five headers do **not** include `Obj.c`, `ObjFieldStore.h`, the
definition of `Obj_ID`, or the object flag-mask definitions. `Obj.h:25–29,59–65`
explicitly puts primitive field types and indexed-field setup in the missing
implementation. Names such as `_idx`, `_flags` or `_i64as_1` are useful clues;
they do not independently specify an on-disk codec.

## Object kinds and field identity

`OBJ_VERSION` is **119 / 0x77** (`Obj.h:21`). `Obj_Type` has 18 kinds, numbered
0–17, followed by a count sentinel; `obj_type_none` is -1 (`Obj.h:30–51`).

| Ordinal | Kind                                                                     | Original field sections       |
| ------: | ------------------------------------------------------------------------ | ----------------------------- |
|       0 | Wall                                                                     | Common + wall                 |
|       1 | Portal                                                                   | Common + portal               |
|       2 | Container                                                                | Common + container            |
|       3 | Scenery                                                                  | Common + scenery              |
|       4 | Projectile                                                               | Common + projectile           |
|    5–14 | Weapon, Ammo, Armor, Gold, Food, Scroll, Key, Key ring, Written, Generic | Common + item + specific kind |
|      15 | PC                                                                       | Common + critter + PC         |
|      16 | NPC                                                                      | Common + critter + NPC        |
|      17 | Trap                                                                     | Common + trap                 |

A projectile is not an item. The original mobile-kind predicate also includes
containers and all items, besides projectiles and critters (`Obj.h:53–56`).
The modern ECS's `EntityUtils.isDynamic()` means membership in a runtime update
group; its narrower critter/projectile test is not an implementation of that
original serialization predicate.

The `Obj_Field` enum contains 338 named entries, including section markers,
sentinels and derived fields. There are 271 actual normal fields distributed
among the kind sections, plus 19 transient fields. An object has only its
applicable sections, rather than all 271 fields. In particular:

- `_begin` and `_end` entries consume enum values but are **not stored fields**
  (`Obj.h:66–76`). Common fields occupy enum IDs 1–36. `scripts_idx` is ID 32,
  but it is common-section override bit 31, not bit 32.
- Presence masks index actual fields within each applicable section. A common
  section needs two 32-bit words; unused tail bits are not additional fields.
- `obj_f_total_normal` is 313, transient markers are 314 and 334, and the
  derived read-only `type` and `prototype_handle` fields are 335 and 336.
  These are not extra normal payload entries (`Obj.h:457–497`).

The current [MOB/PRO recovery schemas](../../@openarcanum/agate/tools/recover-inventories.cts)
and [static SEC schemas](../../@openarcanum/asset-converter/lib/src/scripts/SectorScriptBindings.cts)
exclude the section markers. The field-name order of all eight supported
MOB/PRO kinds was compared with the supplied enum and matches. This does not
establish every primitive width from the header alone.

The engine's `Enums.Entity` uses the npm `enum` package's default powers of two:
for example, Wall is 1 and NPC is 65536. Those values are **not Obj_Type
ordinals**. Existing converted documents carry kind names, and the binary
recovery tools use explicit ordinal maps. No current binary-decoding defect was
found from this numeric difference. A future binary importer must continue to
use a separate original ordinal catalog.

## Prototypes, overrides and transient state

Prototypes own every field applicable to their kind and cannot themselves have
prototypes. A normal object references a prototype and stores only overridden
fields (`Obj.h:513–520`). A missing override inherits; an explicitly stored
empty array or null reference is not the same as a missing override.

The current recovery tools preserve this distinction: prototype fields are
decoded in full, instance fields follow their masks, and effective values merge
prototype defaults with explicit instance values. Static script recovery keeps
`undefined` for inherited attachments and `null` for an explicit empty field.
The ECS [Prototype](../../@openarcanum/agate/src/shared/entity/Prototype.ts)
implements inheritance over the converted component document. Its component
proxies are a modern representation, not a retail object serializer.

Transient rendering, palette, light/shadow handles, temporary IDs and find-node
state are excluded from saved normal fields. They do not inherit from a
prototype and are reset for loaded/created objects; internal flags have an
explicit exception (`Obj.h:459–489`). The header does not authorize persisting
these process-local values as permanent object references.

The original difference-file API applies changes to an already loaded normal
object and preserves the modified-field set for later writes
(`Obj.h:613–631`). The current authority's checkpoints are a versioned modern
format. They do not implement original `.dif` interoperability. Supplemental
CE `obj.c:1314–1440` shows a separate difference stream with markers
`0x12344321` and `0x23455432`; these markers are not declared in the supplied
header or part of current checkpoint files.

## Observed original record envelope

The following little-endian layout is supported by the supplemental CE
implementation and the locally decoded records, rather than by `Obj.h` alone.
CE references: `obj.c:1233–1252,2892–3078`, `obj_id.h:6–32`.

|  Offset |    Bytes | PRO                                                       | Normal MOB / object inside SEC                        |
| ------: | -------: | --------------------------------------------------------- | ----------------------------------------------------- |
|       0 |        4 | Version 119                                               | Version 119                                           |
|       4 |       24 | Blocked prototype-parent identity, kind -1                | Prototype identity, kind 1                            |
|      28 |       24 | This prototype's identity, kind 1                         | This object's identity                                |
|      52 |        4 | Object kind ordinal                                       | Object kind ordinal                                   |
|      56 |        2 | Not present                                               | Number of overridden fields                           |
| 56 / 58 | Variable | Per-section mask words, followed by all applicable fields | Per-section mask words, followed by overridden fields |

SEC has its own surrounding lights, tiles, roofs, script sections and object
count/footer. These offsets are relative to each object record, not the start
of the SEC file. The current static parser checks its enclosing boundaries and
rejects unsupported kinds and override bits.

The reconstructed serialized object ID is 24 bytes: a signed 16-bit kind at
offset 0, padding through offset 7, and a 16-byte payload at offset 8. The
payload may contain:

| Kind | Meaning in supplemental implementation       | Current recovery handling                                                |
| ---: | -------------------------------------------- | ------------------------------------------------------------------------ |
|   -2 | Runtime handle                               | Rejected as a persisted recovery identity                                |
|   -1 | Blocked / prototype-parent sentinel          | Accepted only where a PRO header requires it                             |
|    0 | Null                                         | Preserved; static objects need not have GUIDs                            |
|    1 | Prototype number                             | Preserved in prototype references                                        |
|    2 | GUID                                         | Decoded with Windows GUID byte ordering                                  |
|    3 | Position: 64-bit location, temporary ID, map | Decoded by MOB/PRO field reader; not accepted as a standalone MOB's GUID |

The static SEC identity decoder currently accepts null/GUID object identities
only. It fails explicitly on other kinds. That is a bounded importer contract,
not proof that other identity kinds cannot occur in other maps.

The header makes the runtime/persistent distinction clear even without the
binary definition: handles change between runs; object-reference fields must
be converted to stable IDs before saving and resolved after loading
(`Obj.h:568–583,655–685`). Asking `obj_get_id()` can generate a previously absent
permanent ID (`Obj.h:748–754`). Reference conversion therefore needs an object
identity table and load ordering; a random UUID per import cannot replace
original identity. Current authority references use stable converted
`sourcePath` identities and explicitly recovered ownership links.

## Fields, sparse arrays and flags

The observed encoding distinguishes an absent **instance override**, an empty
stored value, and a present value. Signed 32-bit scalar fields have four direct
bytes. The supported 64-bit/reference/array fields first store a one-byte
presence marker. A zero presence marker consumes no value payload. A present
reference has a complete 24-byte object ID, not only its GUID payload.

A present sizeable array contains a 12-byte header (element size, stored
element count, historical bitset ID), the **packed** element payload, then a
word count and 32-bit words identifying logical keys. The historical bitset ID
does not replace the following serialized bitset. Logical keys are obtained
from set bits in ascending order; element count is not the largest key plus
one. Supplemental references: `obj_private.c:657–760,1403–1446,1604–1616` and
`sa.c:110–137,164–205,427–437`.

This matches the supplied header's sparse rumor array, quest-ID indexing,
sizeable-array count/removal API and noncompacting object-array accessors
(`Obj.h:397–403,702–728`). Treating all arrays as dense would change identities
such as script attachment slots and inventory slots.

Important semantic distinctions declared in the header include:

- Container/critter inventory arrays hold object references, whereas a key
  ring array holds **key IDs**, not object handles (`Obj.h:150–156,317,368–376`).
- Inventory source is a generation/optional respawn rule, not the live
  inventory array (`Obj.h:152–156,370–374`).
- Script and quest arrays have dedicated accessors, not a generic integer
  accessor (`Obj.h:712–721`). A supported script attachment record is 12 bytes
  in the observed implementation: flags, four byte counters and script number.
  Its binary size is not specified by the missing `Script_Data` definition.
- NPC waypoint list, current index and day/night standpoints are separate
  fields (`Obj.h:428–431`). The header does not define patrol arrival distance,
  timing, or the meaning of `npc_wait`. Those require implementation evidence;
  see [AI.md](../AI.md) for the bounded verified patrol adapter.
- `critter_teleport_map` has an explicit warning to use the original helper
  in gameplay (`Obj.h:378`). Reading a raw import value for validation is not
  evidence that the helper's runtime semantics are implemented.

Object flag-mask values are absent from the five supplied headers. They are available
in supplemental CE `obj_flags.h` and the earlier converter's
`entity/flags/*.hpp`. They belong to separate families: base, spell, portal,
container, critter, NPC and item flags are not interchangeable. For example,
supplemental base Off is `0x2`, Inventory is `0x1000`, and portal Locked is
`0x1`. Current ECS flags are named sets. This is suitable for runtime checks,
but a future round-trip importer must also preserve unknown raw bits and their
family. The header alone cannot certify the current complete mask catalog.

Original coordinates also need an explicit boundary: existing converted maps
reverse original X/Y once. The SEC recovery correlator deliberately performs
that one conversion. Waypoints and standpoints must follow the same convention;
they must not be reversed again after component loading.

## Sample validation performed for this audit

On 2026-10-14 the existing strict recovery parser consumed all **53** standalone
Bates Mansion Lev 2 MOB records to their exact end in both local source
archives. It also decoded selected original PRO records in the older private
`my_projects/OpenArcanumCpp/Data/#UNPACKED.zip`; the newer
`local-data/unpacked_data.zip` has no original `proto/` entries.

| Original PRO in `#UNPACKED/proto/` | Bytes | Kind | Prototype ID |
| ---------------------------------- | ----: | ---: | -----------: |
| `003044 - Container.pro`           |   398 |    2 |         3044 |
| `015148 - Generic.pro`             |   464 |   14 |        15148 |
| `017094 - NPC.pro`                 |   952 |   16 |        17094 |

All three have version 119 and header identity kinds -1 then 1. One additional
PRO per each of the eight supported recovery kinds was decoded to compare
field ordering with `Obj.h`; every comparison matched.

Two useful MOB witnesses are the Bates chest ending `E505FDAB` (188 bytes,
prototype 3044, two inventory object IDs at slots 0 and 1) and guard ending
`E505FDB4` (884 bytes, prototype 17094, three script records at logical slots
9, 19 and 22). The guard's script payload is 36 packed bytes even though its
highest logical slot is 22. These records and their proprietary payloads remain
private. This audit did not run a new original-game interaction oracle.

The ignored repeatable proof is
`local-data/research/original-headers/object-check.json`. Running
`node local-data/research/original-headers/check-objects.mts` regenerates it from
the local inputs. It records source and archive hashes, all 106 MOB entry
hashes/EOF checks, the selected PROs, eight schema comparisons and a safe owned
legacy-array index reproduction. It contains no original binary payloads.

## NPC generator fields: later executable verification

The header identifies `obj_f_npc_generator_data` (301 / `0x12D`), but does not
declare its bit layout. Read-only original executable exports `0x4BA500` and
`0x4BA620` verify this packed unsigned 32-bit value:

| Bits  | Value                                            |
| ----- | ------------------------------------------------ |
| 0–6   | Current total generated                          |
| 7–13  | Maximum total                                    |
| 14–18 | Maximum concurrent                               |
| 19–26 | Generator ID, indexing a 256-entry runtime table |
| 27–31 | Generator flags                                  |

Decoded flag masks 1/2 permit day/night generation; 4 suppresses generation while
the source rectangle intersects the screen; 8 permits all missing concurrent
objects in one attempt; 16 ignores the total limit. Current concurrent count is
stored separately in runtime-table bits 0–4; bit `0x80` disables that generator.
NPC flag bits 21–23 select the timer rate. The verified rate3 entry is one hour
of game time. This table is world state, not another object-field array.

`0x4BA790` checks capacity, disabled/day/night/screen policy and total limits
before requesting copies. For maximum-concurrent1, `0x4BA910` copies at the seed
location without its random-displacement branch. Copy initialization
`0x442260` adds Dynamic; `0x4BA720` clears Generator, Off and Invulnerable on the
copy; the generator then adds Generated. The original seed stays intact.
`0x4421A0` replaces the copy's day/night standpoints with its birth location.

MOB overrides must be applied **before** deciding what to copy. The observed
Gaylin MOB has seven immediate items even though its PRO defaults are empty.
`0x406010` recursively duplicates immediate inventory objects and rewrites
their parent handles. The substitute-stock reference is outside that list and
is retained. Cached Ammo and other copied references require their actual
post-initialization rules; they must not be cleared or repaired by assumption.
The public merchant profile now validates this effective seven-item source
closure. General generator scheduling, child allocation, script attachment
copies, saved birth state and client presentation remain integration work.

Private evidence is retained under
`local-data/research/original-merchant-runtime-2026-10-15`. These facts extend the
original header audit; they do not constitute a witnessed playable generator.

## Verified gaps and proposed corrections

These are audit results, not changes made in this delivery. Priorities describe
future importer work; known bounded runtime behavior remains explicit.

| Priority                               | Finding and evidence                                                                                                                                                                                                                                                                                                                                                                                        | Proposed correction                                                                                                                                                                                                                                                          |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High for general conversion            | Legacy C++ container/critter loaders discard inventory lists; critter followers are also skipped. `Source/Converter/agate/arcanum/entity/specific/entity_container.cpp:81–89`, `entity_critter.cpp:203–227`. Item parent is read at `entity_item.cpp:69–71` but absent from its JSON export at 247–308. The Bates chest and guard have actual membership in the original bytes.                             | Export typed IDs, sparse slots and reciprocal parent links generically. Keep current recovery overlays as provenance-checked adapters until then; never infer empty ownership from omitted data.                                                                             |
| High before reusing legacy array code  | `entity_base.cpp:442–468` allocates packed element-count bytes but advances its destination by sparse logical holes. It also resets the mask every **31 elements**, rather than advancing 32-bit words by logical key. A direct safe emulation sends a dense 32-element vector's last value to slot 63; the observed three-script guard vector needs logical slots 9,19,22 despite a packed count of three. | Use packed values plus explicit logical keys, as current TS readers do. If a flat array is requested, allocate from a validated maximum key and zero its holes. The audit does not claim an observed crash in the old converter; some call sites use oversized skip buffers. |
| High for complete scripting            | Legacy `entity_base.cpp:749–751` discards `scripts_idx`. Absence in old JSON therefore cannot prove script-free behavior.                                                                                                                                                                                                                                                                                   | Retain original attachment records and explicit empty overrides in the main conversion pipeline. Current MOB/SEC/prototype script recovery already repairs the supported slice separately.                                                                                   |
| Medium for original inventory coverage | Legacy `specific/entity_keyring.cpp:50–52,89–98` drops ring contents and emits no ring data. The engine component registry omits Keyring, Food and Scroll. Full MOB/PRO recovery supports eight kinds and refuses Key/Keyring/PC. A separate [PC artwork prefix reader](../CRITTER_ARTWORK.md) reads only the first current-art field and does not enable PC inventory/body decoding.                       | Add each missing kind with its correct field schema and semantics; ring entries are integer key IDs. Preserve conservative rejection until the relevant behavior is implemented.                                                                                             |
| Medium before legacy reference reuse   | Legacy `entity_base.cpp:475–495` recognizes only a GUID object reference and returns failure for present prototype/position IDs; callers such as `entity_item.cpp:69–71` do not check that result.                                                                                                                                                                                                          | Preserve a tagged ID union, validate the complete reference and propagate unsupported/malformed-value errors. Current TS MOB/PRO field decoding already retains null/prototype/GUID/position forms.                                                                          |

All legacy C++ references above are relative to
`my_projects/OpenArcanumCpp/` in the local workspace. Current TypeScript paths
are linked earlier in this document. The supplied header establishes the object
model, field identities and lifecycle; complete binary coverage, all flag
values, full gameplay semantics and original save/network interoperability
remain separate verification work.
