# Prototype identities and inheritance

Audited against the supplied `original_source/proto.h` (1,244 lines),
`Obj.h`, the current engine and local original/converted prototype archives on
2026-10-14. The numeric [Basic_Prototype catalog](ENUMERATIONS.md#basic_prototype)
includes all explicit members, aliases and sentinels.

## Three identities that must stay distinct

| Identity                                         | Purpose                                                                         | Example                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `Basic_Prototype`                                | Named basic definition selected by original prototype APIs                      | `bp_ammo_arrow = 7038`                                                                |
| Serialized prototype ObjectID                    | Permanent identity referenced by normal objects and used in prototype filenames | The corresponding arrow prototype is ID `7058`                                        |
| `obj_f_description` / converted `Base.descIndex` | Description-text identity; it can be shared by distinct prototypes              | The arrow uses description `7038`; several unique NPCs share generic NPC descriptions |

The supplied header declares `proto_basic_prototype`, `proto_basic_to_type`,
`proto_type_to_basic`, validity lookup and a generic-prototype accessor. It does
not define their implementation. Supplemental local CE `src/game/proto.c`,
commit `36cd712d135bfb76fa6d0ede6803d521a2b391f7`, lines 481–500, maps the basic
selector to a serialized prototype identity by adding 20. That rule was checked
against **all 1,423 original PRO headers** and matching converted documents;
it must not be generalized to every object's current description field.

The archive check found:

- All 1,423 converted `Base.prototype` values equal their numeric filename.
- Each matches the original PRO's permanent numeric ObjectID and object type.
- Each original header has object version 119, prototype identity kind -1,
  permanent identity kind 1, and the expected type ordinal.
- All 1,423 serialized IDs minus 20 fall in the header's basic definition ranges
  below; monster and unique-NPC banks serialize as object type Npc.
- 1,418 converted descriptions equal serialized ID minus 20. Five original
  unique-NPC definitions instead reuse description 17081 or 17082. The IDs
  27329, 27330, 27331, 27339 and 27340 remain distinct and are not corrupt merely
  because those descriptions repeat.

This is a complete **header/identity comparison**, not a complete decode or
correctness proof for every prototype payload field. The ignored report is
`local-data/research/original-headers/prototype-check.json`; it records each
original entry/hash, header and converted identity.

## Basic definition banks

These are half-open **basic selector ranges**, not direct filenames. Start
members are aliases for the first definition where declared. End markers and
`bp_max = 28473` are not definitions. Use the full catalog for names within a
bank; do not manufacture a contiguous global range across the gaps.

| Bank           | Start | End exclusive | Definition count | Serialized object type |
| -------------- | ----: | ------------: | ---------------: | ---------------------- |
| wall           |  1000 |          1008 |                8 | Wall                   |
| portal         |  2008 |          2023 |               15 | Portal                 |
| container      |  3023 |          3061 |               38 | Container              |
| scenery        |  4006 |          4051 |               45 | Scenery                |
| projectile     |  5028 |          5029 |                1 | Projectile             |
| weapon         |  6029 |          6179 |              150 | Weapon                 |
| ammo           |  7038 |          7042 |                4 | Ammo                   |
| armor          |  8042 |          8293 |              251 | Armor                  |
| gold           |  9056 |          9057 |                1 | Gold                   |
| food           | 10057 |         10145 |               88 | Food                   |
| scroll         | 11059 |         11143 |               84 | Scroll                 |
| key            | 12060 |         12063 |                3 | Key                    |
| key_ring       | 13061 |         13062 |                1 | Keyring                |
| written        | 14062 |         14130 |               68 | Written                |
| generic        | 15065 |         15213 |              148 | Generic                |
| pc             | 16066 |         16079 |               13 | Pc                     |
| npc            | 17067 |         17317 |              250 | Npc                    |
| trap           | 26000 |         26008 |                8 | Trap                   |
| other_critters | 27309 |         27394 |               85 | Npc                    |
| monsters       | 28310 |         28472 |              162 | Npc                    |

The NPC bank contains 242 race/class/gender combinations followed by eight
named NPC definitions. `bp_npc_proto(race,class,gender)` computes
`bp_npc_start + race * class_max * gender_max + class * gender_max + gender`.
`class_max`, `gender_max`, and the original gameplay race/class/gender enums
come from absent included headers. The supplied comment describes a 2×11×11
bank, but this audit does not treat an art-body enum or TS runtime enum as the
missing gameplay race/class order.

`proto_list_t` is an in-memory `size_t count` plus `Obj_Handle* list`; it is not
a packed PRO file prefix. It describes an allocated list managed through the
original API. `size_t` and pointers must not be serialized using the host's
native width.

## Current converter and engine comparison

[Manager.loadPrototypes](../../@openarcanum/agate/src/shared/entity/Manager.ts#L164)
indexes converted documents by numeric filename as a string, then
[Manager.newEntity](../../@openarcanum/agate/src/shared/entity/Manager.ts#L186)
looks up the instance's `Base.prototype`. This correctly preserves permanent
prototype identity without assuming that description text IDs are unique.
A missing referenced prototype fails loading rather than selecting a nearby
bank entry.

[Prototype](../../@openarcanum/agate/src/shared/entity/Prototype.ts) provides
component/property inheritance. Missing instance properties inherit prototype
values; explicit instance data remains an override. It handles settable value
objects such as flags, locations and waypoint lists separately from plain
records. Recent pool handling unwraps old proxies, preventing reuse from
publishing through a previous instance. The [prototype runtime tests](../../@openarcanum/agate/tests/engine-runtime.test.cts)
and [owned module tests](../../@openarcanum/agate/tests/workshop-module.test.cts)
cover nested overrides, flags, waypoint lists and pooled NPC identity.

This is a partial gameplay representation, rather than a lossless object store.
Unknown components are logged and skipped, and conversion has already discarded
some fields before inheritance can see them. The [object audit](OBJECTS.md)
describes scripts, sparse arrays and ownership data loss. Reconstructing defaults
cannot recover discarded explicit overrides.

The active TS converter has no complete generic PRO writer/reader, no basic
prototype factory, and no implementation of all original duplication/referenced
inventory semantics. The binary static-script reader handles only its reviewed
static object families and rejects unsupported ones. Broad PRO/MOB conversion
and round-trip writing remain separate work. An ordinal catalog does not imply
those APIs or gameplay behaviors have been implemented.
