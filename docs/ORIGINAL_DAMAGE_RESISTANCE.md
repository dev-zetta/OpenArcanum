# Original damage resistance

The server now implements the complete original `43D6D0` resistance query in
`server/combat/OriginalDamageResistance.ts`. The existing Source NPC fire
planner uses this shared query. This is a prerequisite for general NPC damage;
it does not yet enable an NPC hit-point damage writer.

## Calculation and ordering

Resistance identities retain the original numeric values:

| ID  | Resistance |
| --- | ---------- |
| 0   | Normal     |
| 1   | Fire       |
| 2   | Electrical |
| 3   | Poison     |
| 4   | Magic      |

The query reads the target's base `RESISTANCE_IDX` cell first. For a PC or NPC,
it then queries every native worn slot from **1000 through 1008**, retaining the
first inventory match before checking its object type. Each Armor match adds
the ordinary adjustment and, when permitted, the separately adjusted magic
value. Repeated matches retain their original repeated contributions.

The native restriction argument controls whether positive item complexity
requires the `464370` magic permission check. An unrestricted query skips that
check. The `461590` item adjustment still runs when the raw magic value is zero;
its reached stat dependencies must not be skipped just because the arithmetic
result appears predictable.

Poison then adds `(effective Constitution - 4) * 5` when the wrapped signed32
bonus is positive. Ordered resistance effects (`4EA9C0`) fold afterward. For an
NPC, the original ignored `45F730` status query still performs its reached type
and flag reads. It does not add a resistance bonus. The final result clamps to
0 through 95. Noncritters skip equipment, Constitution, effects and NPC status,
and clamp their base value directly. Addition and multiplication use the
original signed32 wrap behavior.

Damage calculation separately requests resistance IDs `[0, 3, 2, 1, 0]` for its
five channels (`4B6860`); these channel positions are not the resistance enum.
Zero-valued damage channels still have their original reached resistance reads.

## Runtime integration

`AuthorityResources.readSourceNpcResistanceSource` supplies detached base and
ordered effect terms from an admitted original NPC. It checks the genuine
allocation, original catalog, current registry and initial component/prototype
projection. It also joins the current Script transaction when one is supplied.
Equipment and effective Constitution have their own current owners and remain
separate, lazy reads in the calculation.

Health-only fixtures without the original resistance projection retain their
existing health role. Adding an equal projection later cannot grant resistance
access. Replaced projection accessors are rejected before invocation. A caught
read failure poisons its transaction, so repairing a projection afterward cannot
commit earlier staged RNG or state changes.

`AuthorityOriginalNpcPlannerInputs` retains its current Human17106 and
HalfOgre17262 admission and equipment checks. It now calls this query for Fire
instead of maintaining a separate sum. This does not broaden its movement,
combat, equipment or mutation permissions.

## Verification

Ghidra exports of `43D6D0`, NPC post-damage dispatch `4A84F0`, HP percentage
`4AB400`, Resting scheduling `45EAB0`, Fatigue scheduling `45E820` and leader
queries `45DDA0`/`45DE00` were checked against the protected original executable.
The ignored `45F730` query and item adjustment reuse previously recovered
original routines.

A real original-data server scene queries the declared Source archer
`C7509037-6022-4F5C-80D9-7E1C40B6E1C0` through the actual Source input and
Resource owners. Its worn Armor8118 contributes 12 Normal resistance. Its
effective Constitution10 contributes 30 Poison resistance. The five results
are **`[12, 0, 0, 30, 0]`**, and remain identical after public save/load. HP,
fatigue, RNG and Resource state remain unchanged; the server tears down cleanly.
This is a server witness, without new Wine, GPU or pixel acceptance.

The private scene and primary exports remain under ignored `local-data/`.
Automated tests cover native ordering, sparse/null cells, magic gating, signed
overflow, noncritter laziness, world/allocation isolation, projection lifetimes,
transaction rollback and the existing planner integration.

## Remaining NPC damage work

General NPC damage must implement its authoritative mutation and original
consequences together: TakingDamage23/default suppression, all reached HP/FT
setters and notifications, NPC Resting/Fatigue timers, critical statuses,
poison, item effects, kill credit, death and decay. Surviving NPC damage also
enters `4A84F0` maintenance and AI reactions. Those calls cannot be replaced by
an empty callback or by the healthy-NPC planning slice.

The shared [original recovery decision sequence](ORIGINAL_NPC_RECOVERY.md) now
drives heartbeat recovery checks. Its reached item/spell effects and the full
post-hit damage writer remain separate implementation work.

The previously verified zero-length bow critical-miss projectile retires at
its starting tile and does not enter crossing damage. It remains a cleanup
witness, rather than a substitute for NPC damage coverage. See
[original critical effects](ORIGINAL_CRITICAL_EFFECTS.md).
