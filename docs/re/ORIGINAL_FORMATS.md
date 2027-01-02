# Original formats, enumerations and implementation audit

Audited on 2026-10-14 against the five locally supplied headers in
`../original_source/`, at engine baseline `3a20c0a`. **The implementation is
partially correct and deliberately incomplete.** Original object identities,
reviewed field ordering, prototype inheritance and selected artwork paths match
our samples. The historical converter also loses data and contains unsafe
sparse-array logic; the palette pipeline remains incomplete. Subsequent rendering work fixes named
effect paths and consumes action-frame metadata; [ART_IMPORT](../ART_IMPORT.md)
describes the new bounded reader and current limits. These are concrete issues to address before claiming general import
or campaign compatibility.

The original headers and game data stay outside this source publication. The
original audit delivery added documentation/tooling. The subsequent ART reader
and presentation work leaves assets and the historical C++ project unchanged;
it does not implement a retail network/save codec.

Equipment audit (October 14): all 251 converted Armor prototypes omit inventory-art coverage; the legacy converter omits weapon damage and armor resistance arrays. The [equipment implementation](../EQUIPMENT.md) uses explicit owned declarations until source-correlated recovery restores these fields.

October 19: current projection retains unsigned `CURRENT_AID` as
`Visual.classes.current.rawId`, including dynamic Critter, Monster and UniqueNpc
descriptors. Their normalized resource selectors stay unchanged; normal `AID`
and inherited versus explicit-zero fields remain separate. The pure prone
kernel follows the recovered flag/type gates before reading current art, then
uses animation bits 6–10 only for art families 2, 12 and 13. Ten focused and 47
existing projection/ART cases pass. This does not introduce a mutable current-art
owner or enable source spell execution; existing data needs a fresh import.

The current projection also retains an explicit native `ITEM_PARENT` null on
all ten item families, including canonical prototypes. Both a null pointer and
a present ObjectID of kind null project to `Item.parent: null`; provenance
keeps their distinct encodings. Sparse instances inherit the prototype field.
A nonnull GUID still requires the complete region ownership join before it
can become a runtime owner path. Four encode/parse cases and the existing
57 current-art/projection cases pass together. This correction does not grant
ownership or change the original source records.

## Shared numeric field lookup (2026-11-18)

`originalObjectFieldDefinition(typeId, fieldId)` resolves immutable serialized
field definitions from the same schema used by the binary reader. The attack
input service uses this lookup for its integer and signed-array ports instead
of scanning sections on every read. Current values still come from the genuine
Source, Resource, Inventory and animation owners; the index holds no entities,
worlds or mutable values.

The lookup rejects fields belonging to another object type, section markers,
invalid numeric identities and computed fields such as `TYPE` (`0x14f`). It
returns `null` for absent definitions and retains the caller's storage checks;
it does not substitute a zero value or permit integer reads of handles/arrays.
The 271 distinct serialized definitions match the supplied `Obj.h` enum by
numeric ID and name. Tests cover every defined field and gap across all 18
types, independent combat field identities and immutable results.

This removes duplicated schema dispatch as preparation for independent Source
defender services. Player attacks still depend on the declared Native NPC's
execution and damage services; this change does not enable general attacks.

## Reference documents

| Reference                                                        | Coverage                                                                                                                                                                                        |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Complete numeric catalog](../formats/ENUMERATIONS.md)              | All 40 supplied enums / 1,958 members, including aliases, gaps, reserved values and sentinels; 127 object-like macros and five function-like macro names.                                       |
| [Objects](../formats/OBJECTS.md)                                    | Version-119 PRO/MOB/SEC object records, fields, masks, references, sparse arrays, inheritance, transient state and conversion gaps.                                                             |
| [Lossless readers](../formats/LOSSLESS_OBJECTS.md)                  | New complete 18-schema object and sequential SEC readers/encoders; byte-exact local verification and the boundary between structural coverage and runtime gameplay.                             |
| [Mobile save overlays](ORIGINAL_MOBILE_OVERLAYS.md)              | Headerless dynamic mobiles, deletion ObjectIDs, TYPE-dependent difference frames, ordered source-state application, allocation epochs, v3 source admission and remaining native bootstrap work. |
| [Object references](ORIGINAL_REFERENCES.md)                      | Byte-preserving conversion, permanent-ID cache, own-field traversal, authority source-baseline bindings and remaining native allocation/event dependencies.                                     |
| [Original regions](ORIGINAL_REGIONS.md)                          | Source-backed ground/object/ART projection, reciprocal inventory-only loading, requested/physical artwork selection and original-map integration limits.                                        |
| [Prototypes](../formats/PROTOTYPES.md)                              | Basic selectors versus permanent IDs/descriptions, all definition banks and the 1,423-prototype identity comparison.                                                                            |
| [Artwork](../formats/ART.md)                                        | Art IDs and ordered selectors, sampled ART disk layout/RLE, palettes, roof mirroring, atlases and rendering gaps.                                                                               |
| [Multiplayer](../formats/NETWORK.md)                                | Original packet/subtype IDs and ABI limitations, variable payloads, status conventions, and the independent authority protocol.                                                                 |
| [Data pipeline](../formats/DATA_PIPELINE.md)                        | Which file families are actually decoded, inherited or selectively recovered by the active tools.                                                                                               |
| [Inventory recipes and stock refresh](ORIGINAL_STOCK_REFRESH.md) | Native decoded MES row parsing, prototype validators, ordered recipes/buy lists, saved timers and generation/lifecycle order; remaining real-world authority bindings.                          |

## What the supplied sources establish

| Header          | Lines | Declared information                                                                                                     | Information it does not supply                                                                                |
| --------------- | ----: | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `Art.h`         |   482 | Art categories, animation/body/weapon/direction/roof selectors, API limits, runtime views, draw/save flags and accessors | Full packed ID encoding, ART disk header, compression implementation, complete palette/blit behavior          |
| `Obj.h`         |   803 | Object version 119; 18 object kinds; 338 field enum entries; inheritance, sparse-array, reference and lifecycle APIs     | Primitive field map, object-ID definition/packing, complete serialization and flag masks                      |
| `proto.h`       | 1,244 | 1,142 Basic_Prototype enum members; prototype factories/lists, mapping APIs and NPC selector formula                     | Implementation of basic-to-permanent identity mapping, gameplay race/class orders or complete PRO disk layout |
| `MultiPlayer.h` |   283 | Session/runtime APIs, callbacks, preferences and control/message constants                                               | Transport framing, ABI dependencies and packet serialization implementation                                   |
| `mp_packets.h`  | 2,015 | Packet IDs, declared structs/unions, variable-tail conventions and several explicit bounds                               | Complete nested types, compiler packing, transport byte order or authentication/dispatch rules                |

The set is incomplete. `tig.h`, `ObjFieldStore.h`, `Obj.c`, `data.h`,
`location.h`, `script.h`, `stat.h`, `critter.h`, animation/dialogue/time-event
and matchmaker dependencies are absent. Header SHA-256 values and exact source
line numbers are in the numeric catalog. Declarations must not be mistaken for
serialized bytes: runtime pointers, callbacks, host `size_t`, and C padding
are not portable on-disk or wire formats.

The documents distinguish supplied declarations, supplemental reconstructed CE
implementation, historical C++ conversion, active TS code and observed records.
The CE checkout is pinned to `36cd712d135bfb76fa6d0ede6803d521a2b391f7`.
A sampled layout is described only to the extent demonstrated; unknown behavior
stays unknown. No new Wine gameplay or original multiplayer capture was used.

## Correctness and coverage result

| Area                            | Result                                                  | Evidence and boundary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header enum arithmetic          | **Verified for this set**                               | All 1,958 members resolved. A separate C11 compilation checks each value with `_Static_assert`, alongside all 120 resolved numeric macros; aliases and gaps survive. Numeric comments do not determine values.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Prototype identity/type         | **Verified envelope**                                   | All 1,423 converted prototypes match original version-119 PRO identities and object kinds. Basic selectors and current descriptions remain separate; five unique NPCs reuse descriptions. This does not certify every payload field.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Original object/sector layout   | **New lossless bounded readers**                        | All 18 schemas match the supplied field order/storage map. Local verification reconstructs 1,427 PROs, 7,421 MOBs and ten SECs containing 2,749 statics byte for byte. This supersedes the earlier eight-schema reader scope; runtime projection remains separate. See [evidence and limits](../formats/LOSSLESS_OBJECTS.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Mobile save-overlay layout      | **Source-state application and v3 startup admission**   | Immutable MD/MDY/DES readers feed ordered field changes, Extinct/deletion and new allocation epochs. Conversion and real authority startup use final fields without rewriting original hashes. The TS7 build and 208 related tests pass. Native VFS selection, handle restoration, Find/loaded bootstrap and Wine parity remain separate. See [verification](ORIGINAL_MOBILE_OVERLAYS.md#verification).                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Permanent object references     | **Kernels and authority source-baseline bindings**      | Native assembly confirms signed kind ordering, Windows GUID tuple comparison, signed position TEMP_ID/map tie breaks and failure changing only the 16-bit kind. Complete reference-field lists match the 18 shared schemas; the immutable containing-object pass preserves phase order and sparse slots. The authority binds exact selected allocations while retaining complete native mobile source identities separately. The build and 321 focused tests pass; real-data headless startup binds 10,474 references in the 7,417-record base aggregate. The separate MDY audit has 10,485 references in 7,423 active mobiles. Neither baseline binding nor source closure establishes native live cache membership, handle generations, positional fallback or queued Teleported refresh. See [scope](ORIGINAL_REFERENCES.md). |
| Prototype defaults/overrides    | **Matching model, partial representation**              | Missing versus explicit empty overrides are retained in reviewed readers and TS proxies. Already discarded fields cannot be recovered by inheritance; this is not a lossless original object store.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ART frame/palette layout        | **Bounded reader and atlas exporter added**             | 13,540 original records decode exactly; 437 opaque trailing-data variants require explicit preservation. Strict defaults remain. PNG export preserves palette slots/directions within explicit bounds. See [coverage](../ART_IMPORT.md) and [original loader boundary](../ART_TRAILERS.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Palette selection               | **Implemented for declared atlases; migration pending** | New metadata declares physical palette slots and optional verified slot-zero fallback, retaining requested selectors and caching the actual slot. Strict defaults remain. Legacy exports still contain only palette 0; unconverted resources retain that display until reimported. Roof/tile integration remains separate. See [fallback scope](../ELEMENTAL_ARTWORK.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Original action frame           | **Presentation fixed**                                  | Validated metadata now drives bounded per-playback notifications, including skipped/wrapped frames. Authoritative combat timing remains unfinished; see [current contract](../ART_IMPORT.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Historical Elf art metadata     | **37 male descriptors repaired locally**                | A bounded original-ID resolver retains all three body bits and separates requested/resolved fields. Original-correlated repair changes only the artwork race on 36 NPCs and PC 16091; female Elf normalization remains Human female. Other body/gender producer inconsistencies remain open. See [scope and native evidence](../CRITTER_ARTWORK.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Monster ART identities          | **Bounded imports and reviewed elemental repair**       | Separate five-bit species/three-bit armor selectors and private tables resolve all 184 current identities; explicit palette-zero fallback handles ten absent requested slots. Canonical elemental Stand/Walk atlases and four guarded Air weapon corrections are installed locally. Bulk migration remains open. See [identity coverage](../MONSTER_ARTWORK.md) and [repair](../ELEMENTAL_ARTWORK.md).                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Eye-candy resource paths        | **Named paths fixed**                                   | The generic loader now includes the effect name and validates the layer. Native original effect artwork is covered; complete effect gameplay remains unfinished.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Historical sparse arrays        | **Confirmed code defect**                               | Packed allocation is indexed by sparse logical slots and the bit mask resets every 31 entries. An owned 32-element vector reproduces misplacement. Current bounded TS readers use explicit keys; no new legacy crash was claimed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Original ownership/scripts      | **Confirmed conversion loss, partially recovered**      | Legacy JSON omits membership/parents and attachments. Current recovery repairs reviewed subsets; absence in historical JSON cannot mean empty inventory or no script.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| SCR metadata flags              | **PE-verified ordinary load path**                      | The native loader consumes an eight-byte default header and a 56-byte code header. Record offset `0x28` maps to SCR byte 48; instructions start at byte 64 with stride 132. The converter matches these positions. Direct-pointer mode, file/VFS and complete native cache behavior remain separate. See [loader evidence](ORIGINAL_FOLLOWER_SECTOR_SCRIPTS.md#invocation-gates-and-supported-scope).                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Runtime enums                   | **Intentional names, importer hazard**                  | npm `enum` values are powers of two, not original ordinals; some labels/categories are folded. Current binary readers use explicit ordinal maps. No active defect follows merely from different runtime values.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Original multiplayer            | **Not implemented**                                     | Protocol 3 is a server-authoritative replacement. Original headers do not establish a safe retail wire codec or ABI. No protocol-3 defect was confirmed by the comparison.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Complete file/gameplay coverage | **Unfinished**                                          | Structural PRO/MOB/SEC and overlay readers do not establish complete ART imports, application of original differences/saves, remaining script operations, runtime object behaviors, combat or campaign state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

The priority is to extend the bounded import layer with explicit original
ordinals, tagged IDs, field types, sparse keys and unknown-bit preservation,
then investigate remaining body/gender metadata and migrate resources to complete
palette atlases with reviewed mappings. Original Critter-ID import, the verified
male Elf repair, bounded atlas generation, declared palette
selection, effect paths and presentation action-frame consumption are now
implemented. Keep raw import data separate from the engine's reviewed playable
projection. A parser consuming bytes, an enum matching, and a gameplay feature
working are three separate kinds of evidence.

## Object overlay source fields

`OriginalObjectOverlays.cts` now captures detached source evidence for base
fields6 `OVERLAY_FORE`,7 `OVERLAY_BACK` and8 `UNDERLAY`. The serialized `a4`
denotes four-byte elements; the renderer/setter scans seven, seven and four
slots respectively. Whole-field instance presence selects the instance array
instead of the prototype array. A selected null pointer or missing sparse
element resolves to literal0; only `0xFFFFFFFF` denotes an empty effect slot.
Extra sparse entries and mask words remain in provenance and content identity.

Ten tests use independently authored v119 PRO/MOB/static stream bytes, covering
inheritance, null/hole/sentinel distinctions, source spans, unsigned words,
cross-type physical-layout joins, malformed storage and detached lifetime.
Formats/converter compilation and test typechecking pass. The envelope does
not authenticate the caller's raw supplier bytes or grant a live actor,
mutable field owner, renderer capability or cancellation permission. Source
overlay/underlay ownership and persistence belong to the engine; the selected
current-word owner is described in [item spells](ORIGINAL_ITEM_SPELLS.md#selected-source-overlay-words).

## EyeCandy ART words

`OriginalEyeCandyArt.cts` implements the family14 constructor and bounded
layer, scale, rotation and frame operations from the supplied executable.
The packed word is `E0000000 | number<<19 | frame<<12 | rotation<<9 |
translucent<<8 | layer<<6 | palette<<4 | scale<<1`. Native ART373, requested
palette1, scale100% (code4), additive blending and target rotation4 produce
foreground `0xEBA80918` and background `0xEBA80958`. Runtime spell-effect
identity902 is a separate table address. A single physical ART rotation0 or
palette fallback0 does not erase the requested native word selectors.

Seven literal-word cases cover independent masks, reserved bits, constructor
bounds and metadata-bound frame wrap. The modern API rejects negative selector
values; its frame API permits only -1 for the last verified frame, whereas the
original treats every negative frame request as last. Native metadata lookup
failure and animation scheduling are outside this pure codec.

The genuine `OriginalSpellEyeCandyContent` capability privately retains the
selected150/2 constructor facts from the same verified raw MES row. Twelve
content tests cover this binding, physical/requested palette distinctions,
source identity, foreign copies and disposal. These facts do not grant an
actor slot, mutable overlay storage or retail spell execution.

The original autoscale path reads the target's current AID. Two additional
whole-function Ghidra exports verify the packed selectors: `00503EA0` returns
`(aid >>> 24) & 7` for family2 and zero otherwise; `00503F20` returns
`(aid >>> 23) & 31` for family12 and zero otherwise. Each body is33 bytes,
verified inside its exact48-byte PE window. These are AID selectors, not reads
of modern character stats. In the reached `004CCF70` AB80 branch, selected
PC `0x28002000` takes body0 and computed scale3, while the selected NPC's
instance AID `0xD0302000` is family13 and retains computed scale4. Its prototype
`0x2A002000` does not replace that instance word. Explicit requested scale
other than4 overrides the computed value. These arithmetic facts do not
authenticate a current actor, implement native resource loading or establish
rendered scale parity. The private export and original-project postguards are
recorded under `local-data/research/spell-engine-2026-10-18/original-eye-candy-autoscale-primary-attempt1/`.

The retained `00443620` drawing path uses the separate native percentage table
`[50, 63, 75, 87, 100, 130, 160, 200]` at `005A548C`. Code3 therefore combines
87% with the actor's percentage, while code4 preserves it. This drawing table
differs from the MES parser's scale table. Scale does not change the selected
EyeCandy filename or require another atlas. Carrying that per-play scale to
the client remains separate work; the existing spell902 catalog projects100%.

## Reproduce the enumeration audit

From the repository root, with the private headers present:

```sh
npm run audit:original-headers -- --source ../original_source \
  --json local-data/research/original-headers/catalog.json \
  --markdown docs/formats/ENUMERATIONS.md
node --test --test-isolation=none ember-electron/tests/original-header-audit.test.cts
```

The tool uses a restricted integer-expression parser; it never executes header
text or invokes a preprocessor. It handles implicit numbering, aliases,
parentheses, integer suffixes, octal and supported arithmetic/bitwise operators.
Comments and physical line continuations preserve source locations. Seven
noninteger/external macros remain explicitly unresolved: the RGB constructor,
a string path, four dependent TIG-event expressions, and the dialogue bound.
Function-like macro values are not guessed. It is a parser for these supplied
headers, not a full C preprocessor or target-ABI emulator; it does not resolve
conditional compilation or C integer promotion/overflow generally.

Validation for this documentation/tool delivery: 201 focused tests passed, including
all six header-audit cases and existing object recovery, roofs, lighting, engine
runtime and script-conversion checks. Strict TS7 checks pass for the new tooling
and tests. The sample scripts and independent C assertions also pass. The game
and native UI were not changed or rerun for this audit.

Regenerating the Markdown is explicit; normal builds do not require the private
headers. The regression test checks deterministic catalog regeneration when
those headers are available, and its owned parsing tests run without them.
Source-only consumers can read the generated factual tables without possessing
the headers.

Ignored evidence under `local-data/research/original-headers/` records the
catalog, independent compiler check, original/converted prototype comparison,
repeatable ART sample/census checks and object sample/field-order checks. No raw
header, ART palette/pixel payload, MOB/PRO content or original executable is
added to Git.
