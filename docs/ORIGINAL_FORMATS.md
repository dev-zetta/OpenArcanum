# Original formats, enumerations and implementation audit

Audited on 2026-10-14 against the five locally supplied headers in
`../original_source/`, at engine baseline `3a20c0a`. **The implementation is
partially correct and deliberately incomplete.** Original object identities,
reviewed field ordering, prototype inheritance and selected artwork paths match
our samples. The historical converter also loses data and contains unsafe
sparse-array logic; the current renderer loses palettes and ignores action-frame
metadata. These are concrete issues to address before claiming general import
or campaign compatibility.

The original headers and game data stay outside this source publication. This
delivery adds documentation and an audit utility; it does not regenerate assets,
change gameplay, repair the historical C++ project, or implement a retail codec.

## Reference documents

| Reference | Coverage |
| --- | --- |
| [Complete numeric catalog](formats/ENUMERATIONS.md) | All 40 supplied enums / 1,958 members, including aliases, gaps, reserved values and sentinels; 127 object-like macros and five function-like macro names. |
| [Objects](formats/OBJECTS.md) | Version-119 PRO/MOB/SEC object records, fields, masks, references, sparse arrays, inheritance, transient state and conversion gaps. |
| [Prototypes](formats/PROTOTYPES.md) | Basic selectors versus permanent IDs/descriptions, all definition banks and the 1,423-prototype identity comparison. |
| [Artwork](formats/ART.md) | Art IDs and ordered selectors, sampled ART disk layout/RLE, palettes, roof mirroring, atlases and rendering gaps. |
| [Multiplayer](formats/NETWORK.md) | Original packet/subtype IDs and ABI limitations, variable payloads, status conventions, and the independent authority protocol. |
| [Data pipeline](formats/DATA_PIPELINE.md) | Which file families are actually decoded, inherited or selectively recovered by the active tools. |

## What the supplied sources establish

| Header | Lines | Declared information | Information it does not supply |
| --- | ---: | --- | --- |
| `Art.h` | 482 | Art categories, animation/body/weapon/direction/roof selectors, API limits, runtime views, draw/save flags and accessors | Full packed ID encoding, ART disk header, compression implementation, complete palette/blit behavior |
| `Obj.h` | 803 | Object version 119; 18 object kinds; 338 field enum entries; inheritance, sparse-array, reference and lifecycle APIs | Primitive field map, object-ID definition/packing, complete serialization and flag masks |
| `proto.h` | 1,244 | 1,142 Basic_Prototype enum members; prototype factories/lists, mapping APIs and NPC selector formula | Implementation of basic-to-permanent identity mapping, gameplay race/class orders or complete PRO disk layout |
| `MultiPlayer.h` | 283 | Session/runtime APIs, callbacks, preferences and control/message constants | Transport framing, ABI dependencies and packet serialization implementation |
| `mp_packets.h` | 2,015 | Packet IDs, declared structs/unions, variable-tail conventions and several explicit bounds | Complete nested types, compiler packing, transport byte order or authentication/dispatch rules |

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

| Area | Result | Evidence and boundary |
| --- | --- | --- |
| Header enum arithmetic | **Verified for this set** | All 1,958 members resolved. A separate C11 compilation checks each value with `_Static_assert`, alongside all 120 resolved numeric macros; aliases and gaps survive. Numeric comments do not determine values. |
| Prototype identity/type | **Verified envelope** | All 1,423 converted prototypes match original version-119 PRO identities and object kinds. Basic selectors and current descriptions remain separate; five unique NPCs reuse descriptions. This does not certify every payload field. |
| Reviewed object field order | **Matching, bounded** | Eight supported MOB/PRO schemas match supplied Obj_Field order; markers are excluded. Fifty-three Bates MOBs in each of two local archives and selected full PROs decode to exact boundaries. Other kinds/contexts remain unsupported. |
| Prototype defaults/overrides | **Matching model, partial representation** | Missing versus explicit empty overrides are retained in reviewed readers and TS proxies. Already discarded fields cannot be recovered by inheritance; this is not a lossless original object store. |
| ART frame/palette layout | **Witnessed samples** | Five original ARTs decode all frame payloads to exact pixel counts/EOF. Signed hotspots, index-zero transparency and nine-frame/mirrored roofs agree with the supported pipeline. This is not exhaustive ART coverage. |
| Palette selection | **Confirmed defect** | Legacy export selects palette 0 and the runtime forces variant 0. All 46,564 local atlas Stage.json entries use that directory despite four source palettes in sampled critters. |
| Original action frame | **Confirmed defect** | Metadata is retained by conversion but the runtime sets triggerFrame to 1. Original and converted examples contain other values. Combat execution remains unfinished. |
| Historical Elf art metadata | **Confirmed decoder inconsistency** | Filename selection reads three race bits; legacy JSON uses a two-bit bitfield. Elf can become Human in metadata. Existing assets need an explicit audit/reimport. |
| Eye-candy resource paths | **Confirmed generic-loader defect** | The runtime path omits the effect name, while converted resources use `EyeCandy/<effect>/<layer>/...`. Complete effect gameplay remains unfinished. |
| Historical sparse arrays | **Confirmed code defect** | Packed allocation is indexed by sparse logical slots and the bit mask resets every 31 entries. An owned 32-element vector reproduces misplacement. Current bounded TS readers use explicit keys; no new legacy crash was claimed. |
| Original ownership/scripts | **Confirmed conversion loss, partially recovered** | Legacy JSON omits membership/parents and attachments. Current recovery repairs reviewed subsets; absence in historical JSON cannot mean empty inventory or no script. |
| Runtime enums | **Intentional names, importer hazard** | npm `enum` values are powers of two, not original ordinals; some labels/categories are folded. Current binary readers use explicit ordinal maps. No active defect follows merely from different runtime values. |
| Original multiplayer | **Not implemented** | Protocol 3 is a server-authoritative replacement. Original headers do not establish a safe retail wire codec or ABI. No protocol-3 defect was confirmed by the comparison. |
| Complete file/gameplay coverage | **Unfinished** | General PRO/MOB/ART round trips, original differences/saves, remaining script operations, object families, combat and campaign state are outside the verified slices. |

The priority is to build a strict lossless import layer with explicit original
ordinals, tagged IDs, field types, sparse keys and unknown-bit preservation;
then repair palette/race metadata, effect paths and action-frame consumption with real sample
checks. Keep raw import data separate from the engine's reviewed playable
projection. A parser consuming bytes, an enum matching, and a gameplay feature
working are three separate kinds of evidence.

## Reproduce the enumeration audit

From the repository root, with the private headers present:

```sh
npm run audit:original-headers -- --source ../original_source \
  --json local-data/research/original-headers/catalog.json \
  --markdown docs/formats/ENUMERATIONS.md
node --test --test-isolation=none ember-electron/original-header-audit.test.cts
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
