# Learned technological disciplines

An explicit `rules/TechnicalDisciplines.json` profile enables learning for the
admitted original Source PC16086. The character panel shows all eight disciplines,
current degree, the next Intelligence requirement and a one-Character-Point Learn
button. Learning runs on the authoritative server, including singleplayer's local
server. The client waits for the private acknowledgement before updating values.

This is the learning and expertise foundation for crafting. Schematic acquisition,
ingredient selection/consumption, item production, respec, NPC learning and created
character discipline profiles remain unfinished.

## Content and saved state

```json
{
  "format": "openarcanum-technical-disciplines",
  "version": 1,
  "profile": "original-source-pc16086-technical-disciplines-v1",
  "actorId": "16086.json",
  "baseline": [0, 0, 0, 0, 0, 0, 0, 0]
}
```

This profile requires the existing neutral progression, original skill-point rules,
original Source catalog and original expertise-effect content. The engine checks
the eight baseline cells against the actual PC prototype's `CRITTER_TECH_IDX`
indices17..24. Merely adding a JSON file cannot attest a Source actor or its stats.
The file participates in content identity. It is absent in existing owned workshop
profiles, which retain their current character views and purchase paths.

The stable order is Herbology, Chemistry, Electrical, Explosives, Gunsmithy,
Mechanical, Smithy and Therapeutics. Native IDs0..7 select cells; display labels
never select stored state. Each purchase appends a discipline event to the same
ordered history used by attributes, skills and quest rewards. It debits one CP,
adds one raw Technology Point (clamped to210) and increases just that discipline.
Checkpoint validation replays the history, including the Intelligence and budget
at each purchase. It rejects fabricated degree, CP or Technology Point balances.

World78, protocol45 and rules154 reject previous development checkpoints. Native20,
item-birth3 and the ordered expertise-effect format remain unchanged. There is no
second CP or Technology Point bank in the effects owner. Immutable original cells
remain construction evidence; runtime progression supplies their current overlay.

## Original behavior and transaction boundary

Targeted local Ghidra exports of the supplied executable established these rules:

| Degree | Intelligence required | Base Expertise | CP cost / Technology Points added |
| -----: | --------------------: | -------------: | --------------------------------: |
|      1 |                     5 |             10 |                             1 / 1 |
|      2 |                     8 |             20 |                             1 / 1 |
|      3 |                    11 |             35 |                             1 / 1 |
|      4 |                    13 |             50 |                             1 / 1 |
|      5 |                    15 |             65 |                             1 / 1 |
|      6 |                    17 |             80 |                             1 / 1 |
|      7 |                    19 |            100 |                             1 / 1 |

`004AFEC0` increments a degree; `004AFF90` writes its cell; `004B00A0` and
`004B0110` read cost and Intelligence tables. The actual UI purchase at `00589A20`
checks available CP, calls the increment and debits CP only after success.
`004B00B0` computes expertise from current degrees plus ordered original effects;
the existing manuals continue adding their saved insertion-time Intelligence.
Resource aptitude reads use the current canonical Technology Point count.

The native raw-stat writer `004B0980` refreshes equipment for Technology Points.
`00465530` looks up each worn slot1000..1008 afresh, enables its temporary equipment
mode, calls `00467E80` for light consequences, invokes the item's Wield Off25 and
Wield On24 hooks, then restores the mode. Native refresh occurs before the degree
write and CP debit. A future general hook adapter must preserve that ordering.

The first profile supports empty worn slots and attested empty hooks on non-light
items. The Source starting items are carried, not automatically equipped. Worn
light flags and executable Wield hooks reject the whole purchase: their complete
native consequences and intermediate stat visibility require further work. The
atomic CP/TP/degree candidate is equivalent only within this supported domain.
The loop kernel has fresh-slot and ordering tests; those are separate from a
real-scene witness of nonempty equipment consequences.

Purchases join the existing ScriptEngine transaction and genuine Source owners.
All private character and inventory projections are prepared while undo remains
available. A late fault rolls back; successful publication sends private degrees,
CP, Technology Points and expertise together. Stale, paused, unavailable and
non-owner commands cannot spend points. An uncertain client acknowledgement
triggers one character/inventory reread and never repeats a learning intention.

## Verification scope

Owned kernel tests cover all56 degree/Intelligence transitions, native costs,
expertise tables, mixed ordered histories, transactional undo and strict data
boundaries. Client tests cover private acknowledgements, inconsistent balances,
lost acknowledgements, cancellation and teardown. The native UI exercises the
eight rows, pending state and server-provided gates.

The opt-in `authority-source-technical-degrees.test.cts` uses private original
data, an actual Source world, the original item scripts and public local-network
commands. It checks each discipline independently, mixed skills/degree budgets,
Intelligence11, manual stacking and fresh-server saves. Higher-Intelligence cases
fund their CP through a controlled invocation of recovered original completion
entry1891:4: quest1103 selects the actual tier25 award of8500 XP at difficulty1.
Ordinary book Use reaches accepted state2 without XP in this fixture; the complete
quest-item/mission route is not witnessed. The harness holds elapsed command time
at zero so repeated learning/rewind cases do not also test unrelated NPC births.
Its local reports distinguish real-scene evidence from owned fixtures and static
Ghidra evidence. No Wine parity or general crafting completion is claimed.

Run one named Source scenario per fresh process with `--test-name-pattern`, as
required by `AGENTS.md`. The combined fixture exceeded its512MiB test heap after
repeated checkpoint graphs; that failed run is retained, not counted as a pass.
Individual discipline, mixed, manual and fresh-restore scenarios keep the same
heap, semi-space and data limits. This qualifies those bounded cases, not a long
repeated-restore memory or performance benchmark.
