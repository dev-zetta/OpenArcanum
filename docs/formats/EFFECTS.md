# Original effect rules

`rules/effect.mes` contains ordinary MES ID/text pairs. Its text has a separate
grammar, implemented by [OriginalEffectRules](../../@openarcanum/agate/src/shared/character/OriginalEffectRules.ts).
The executable's loader at `004E99F0` allocates six zeroed tables of 400 records
and loads present MES IDs 50 through 399. Missing rows remain empty. A record
is 88 bytes: a count, seven attribute IDs, seven signed values and seven
operator words. The supplied file's comment about five entries is stale;
retail row 66 contains seven stat changes.

## Categories and identities

The parser returns named arrays. Each change retains the original category's
numeric attribute ID; IDs from different categories are separate namespaces.

| Array         | Attributes | Original symbol-pointer table | Runtime table pointer |
| ------------- | ---------: | ----------------------------- | --------------------- |
| `stats`       |         28 | `005B9BA8`                    | `00603AC8`            |
| `basicSkills` |         12 | `005B9C18`                    | `00603AD4`            |
| `techSkills`  |          4 | `005B9C48`                    | `00603AD0`            |
| `resistances` |          5 | `005B9C58`                    | `00603AC4`            |
| `expertise`   |          8 | `005B9C6C`                    | `00603ACC`            |
| `special`     |         10 | `005B9C8C`                    | `00603AD8`            |

For example, `heal` is basic skill 10. `crithitchance` and `critfailchance`
are special attributes 3 and 5. The latter table is initialized from this
file; its pointer resides in uninitialized executable data, so reading zero
from the executable file does not establish a neutral gameplay modifier.

## Text grammar

Native parser `004E9C20` separates tokens using only ASCII space and comma.
Symbols compare without ASCII case. Tabs and newlines are not delimiters.
An owned example is `st +3, heal +2, crithitchance +10%`.

| Text         | Operator word | Meaning               |
| ------------ | ------------: | --------------------- |
| `+n`, `-n`   |             0 | Addition              |
| `*n`         |             1 | Multiplication        |
| `/n`         |             2 | Division              |
| `min n`      |             3 | Lower bound           |
| `max n`      |             4 | Upper bound           |
| `+n%`, `-n%` |             5 | Percentage adjustment |

The native bound-token comparison ignores case, but its subsequent selector
checks for a lowercase second character `i`: `min` and `MiN` mean a lower
bound, while `MIN` and `mIN` mean an upper bound. The parser preserves this
verified quirk.

Repeated changes and their order are preserved within each category. Parsing
does not apply them. The existing [effect fold](../../@openarcanum/agate/src/shared/character/OriginalCritterResources.ts)
collects operator families before applying percentage, multiplication,
division, addition and bounds, using signed 32-bit arithmetic.

The modern parser accepts rows up to 4,096 characters, complete signed 32-bit
integer tokens and at most seven changes per category. It rejects unknown symbols, incomplete operands,
trailing junk and overflow instead of reproducing native error logging,
`atoi` recovery or out-of-bounds writes. `/0` parses; evaluating the resulting
division rejects the native arithmetic fault. Empty text is a valid empty
effect.

## Runtime scope and evidence

Resource-source admission still requires its reviewed actors and exact source
effect rows. It now derives stat and special changes from those verified rows
instead of maintaining a second hand-transcribed arithmetic table. This does
not expand actor admission, Heal skill execution or campaign coverage.
The [effect mutation and expertise kernels](../re/ORIGINAL_EFFECT_MUTATION.md)
now implement native installation/removal consequences and server-script host
dispatch. A separate Source PC owner now stores ordered mutable expertise
effects for retail manual IDs168..175. Its optional content declaration hashes
the original MES bytes and requires those exact eight +1 expertise rules.
World77 saves IDs and causes; protocol44 projects private expertise. Immutable
Source seeds stay unchanged. Other effect families, NPC mutations and learned
degree purchases remain outside this adapter.

The actual TS parser matches all 309 supplied retail rows (IDs 50–358), with
651 changes, against an independent model decoded from the executable. All
27 selected parser, arithmetic and source-resource regression cases pass,
including source maxima, rollback and restore. This is parsing and resource
integration coverage; it does not establish every effect's gameplay behavior.

The private primary evidence includes the original executable, loader/parser
C and assembly, symbol-pointer bytes and the original MES file. Retained
evidence is under `local-data/research/2026-10-26-effect-rules/attempt1/`, and
the actual-parser audit is in
`local-data/test-results/2026-10-26-effect-rules/attempt1/retail-parser-audit1.json`.
Retail rule text stays outside the public repository. Owned parser tests are
in [original-effect-rules.test.cts](../../@openarcanum/agate/tests/original-effect-rules.test.cts).

## Native damage effects: AnimEyeCandy

Damage visuals use `rules/AnimEyeCandy.mes`, initialized by `421B00` at native
list `5DE670`. They are distinct from CombatEyeCandy, WeaponEyeCandy, Script
EyeCandy and SpellEyeCandy. `4CDB30` supplies start0, fields1 and step1;
`4CDCD0` counts the contiguous present-row prefix before allocation. The
initial11 is not a native capacity limit. Present-empty rows count; the first
absent row stops loading. The bounded reader preserves later unaddressed rows
and rejects a prefix larger than its explicit256-entry intake ceiling.

The retail table has11 rows. Normal, fatigue, critical, undead, stoned and
large-blood variants use normal blending; poison/electrical/fire use additive
blending. The electrical row retains sound24105. The visual loader does not
grant audio playback. It validates10 distinct foreground ART files, physical
palettes, source Meta, every frame/atlas geometry and decoded indexed PNG
pixel. Requested palette1 remains distinct from physical fallback palette0.

The native row flags are `0xA1` for normal and `0xA9` for additive: supplied
scale, foreground, animates, plus additive translucency where selected. The
shared client definition now carries `blend: 'normal' | 'add'`; existing
healing/spell sources retain their prior additive path and silent24070 rule.

`433020` selects the damage row. It keeps processing, object/type and no-blood
gates, the reached local-PC `PC_FLAGS` read at fieldFD, critter/spell flags,
violence-filter policy, and physical-damage thresholds greater5, at10 and at15.
The original violence-filter default is ASCII`0`. `PC_FLAGS_FATE` is fieldFE;
it must not substitute for the reached FD read.

`4CCD20` constructs a descriptor. The damage caller then sets **word7=1**
(animate) and **word8=3** (positive duplicate-number parameter), at offsets1C/20.
These are not words11/12, which are optional output pointers. `4CCF70` uses
that request to register native goal45 for the normal foreground row; its
same-art duplicate check and first-empty seven-slot search remain separate.
The common-goal pointer table at `5B03D0` maps goal45 to header`5AAFD0`, with
four callbacks `431320`, `431340`, `4315B0`, `431A40`.

The converter/content brand and selection kernel are implemented. Native
allocation, common scheduler lifecycle, authoritative overlay words and public
damage presentation remain integration work. The existing selected salve
current-word profile grants no damage allocation permission.

### Native damage runtime

Goal 45 uses the complete table at `005AAFD0`: four active states and the
separate `431B20` cleanup row at index 14. Begin (`4315B0`) searches current
foreground words again, reads the raw ART FPS, and writes frame zero. Updates
(`431340`) use the current word's frame count and action frame, which matters
when another continuation has reused the slot. Ordinary end (`431A40`) and root
cleanup both call the canonical setter. Scheduling retains native `+5` admission
and `trunc(1000/FPS) << 3` frame deadlines.

The version-2 source-overlay projection carries the separate eleven-definition
damage catalog and explicit per-lane namespace/definition IDs. Native IDs 0–10
remain inadmissible as SCR or spell selectors. The owned original-data one-shot
scene verifies five blood frames, transaction undo/retry, pause and cleanup;
active-animation persistence and original-game pixel comparison are not accepted.
