# Character creation

The authority supports the original eight playable races, twelve legal race/gender combinations, five starting Character Points, racial and female modifiers, age, reachable attribute caps and primary-derived statistics. A creation-enabled world waits for the owner's accepted build before advancing simulation. The creation workshop also opts into [sixteen skill-rank purchases](CHARACTER_SKILLS.md): created attributes and purchased Melee/Dodge drive actual combat. The optional private [created expedition](CREATED_EXPEDITION.md) combines this progression with source-backed potions and current racial aptitude. Complete backgrounds, learned spells and schematic degrees remain open parts of the original Character Editor.

`rules/Creation.json` opts an authored module into creation. It supplies its own portrait and appearance catalog; the original race rules live in `shared/character/CharacterCreation.ts`. The redistributable `examples/creation-workshop` uses generated artwork and portraits. Neither those images nor the owned catalog claim to reproduce the original game's silhouettes or portrait selection.

## Original rules

Native identities are retained: **Female = 0, Male = 1**, and races use IDs 0 through 7 in the table below. All eight raw primary attributes start at 8, level at 1, XP at 0 and Character Points at 5. Female characters additionally receive Strength −1 and Constitution +1.

| Race ID | Race      | Female available | Racial primary modifiers          | Raw and final caps above 20 | Starting age |
| ------- | --------- | ---------------- | --------------------------------- | --------------------------- | ------------ |
| 0       | Human     | Yes              | None                              | None                        | 20           |
| 1       | Dwarf     | No               | ST +1, DX −1, CN +1, CH −1        | ST 21, CN 21                | 100          |
| 2       | Elf       | Yes              | ST −1, DX +1, CN −2, BE +1, WP +1 | DX 21, BE 21, WP 21         | 200          |
| 3       | Half-Elf  | Yes              | DX +1, CN −1, BE +1               | DX 21, BE 21                | 35           |
| 4       | Gnome     | No               | CN −2, WP +2                      | WP 22                       | 90           |
| 5       | Halfling  | No               | ST −3, DX +2                      | DX 22                       | 50           |
| 6       | Half-Orc  | Yes              | ST +1, CN +1, BE −2, CH −2        | ST 21, CN 21                | 15           |
| 7       | Half-Ogre | No               | ST +4, BE −1, IN −4               | ST 24                       | 20           |

Other primary caps are 20. Purchases and innate modifiers are separate. One purchased raw point costs one Character Point; the effective value is `clamp(raw + race + gender, 1, racialCap)`. The raw setter also stops at the racial cap. Consequently, the reachable effective cap is `min(racialCap, racialCap + modifiers)`: Human female ST reaches 19, Halfling ST reaches 17, and Half-Ogre IN reaches 16. A Half-Orc female can purchase raw ST 21 and reach effective ST 21. The original Half-Elf Beauty cap is 21.

The creation draft may spend zero through five points. Removing a draft purchase refunds that draft point; race and gender effects are never refund currency. Accepting the build records it once. Subsequent advancement appends ordered attribute and, in a skill-enabled module, skill purchase events, keeping the accepted creation allocation separate. The original full editor also prevents refunds below its entry snapshot and blocks reductions required by purchased skills, spells and degrees. Its complete editing and refund systems remain outside this slice.

| Race      | Non-primary racial effects                                                  |
| --------- | --------------------------------------------------------------------------- |
| Human     | None                                                                        |
| Dwarf     | Repair, Firearms, Pick Locks and Disarm Traps +2 each; technology points +3 |
| Elf       | The same four technology skills −2 each; magick points +3                   |
| Half-Elf  | The same four technology skills −1 each; magick points +1                   |
| Gnome     | Haggle +2; bad-reaction adjustment +10                                      |
| Halfling  | Prowling +2, Dodge +1, critical-hit chance +5 percentage points             |
| Half-Orc  | Melee +2, Dodge +2, poison resistance +10                                   |
| Half-Ogre | Normal-damage resistance +10, Prowling −2                                   |

Skill deltas are original raw 0–20 skill units, rather than purchased ranks. The original calculation adds them after multiplying purchased ranks by four, clamps to 0–20, then applies the key-stat cap. The combat kernel consumes racial Melee, Dodge, normal resistance and critical-hit chance. Other effects are retained as traits for their future systems; this does not imply that those systems are playable.

Original aptitude uses signed integer truncation: `trunc((50 * magickPoints − 55 * technologyPoints) / 10)`. Thus the initial aptitude is Dwarf −16, Elf +15 and Half-Elf +5. Poison resistance is `clamp(max(0, 5 * (effectiveCN − 4)) + racialBonus, 0, 95)`. Heal rate derives from effective Constitution and has original minimum 1. Racial age does not consume Character Points.

## Authority and persistence

Only the owner may read private creation choices, preview a build or accept it. `preview-character` does not mutate world state. `create-character` requires the current world revision and map epoch, validates the exact build, then commits it on the existing player entity and service ledgers. Names use a modern policy of 1–40 trimmed characters with no control characters; this intentionally differs from the original 23-byte editor limit. Names, portraits, allocations, attribute balances and purchased skill ranks remain private; the public snapshot carries the resulting appearance and creation-required state.

Before acceptance, movement, travel, combat, equipment, inventory, purchases, saving, pausing and the game clock are gated. Character and creation reads, previews, acceptance and loading an existing checkpoint remain available. Failed acceptance rolls back the staged build before publishing. Acceptance is one-time for the current character; it provides no in-world race/gender/name editing command.

Current checkpoints require **schema 47 / rules v65**. They save the accepted build together with effective attributes and ordered quest, encounter, attribute-purchase and skill-purchase events. Loading replays those events from the raw creation allocation and fixed content rules, rebuilding purchased ranks and the raw technology-point counter for skill-enabled modules. It rejects inconsistent budgets, attributes, skills, race/portrait combinations and reward histories. Loading preserves the existing actor, inventory, equipment, quests, scripts and world services, and supports a fresh host. Earlier checkpoint schemas and rules are intentionally incompatible; the optional private expedition's supplier identities also bind its saves to that content.

## Source and executable evidence

The source audit used the supplied original headers/data and the supplemental `dutch/arcanum-ce` checkout at commit `36cd712d135bfb76fa6d0ede6803d521a2b391f7`. Uncertain creation rules were checked directly against the supplied reference executable, SHA-256 `a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.

| Original location                                     | Verified contract                                                                         |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `rules/effect.mes` entries 64–71 and 330              | Eight racial effects and female modifier; identical in the supplied ZIP and reference DAT |
| `stat.c`, 0x4B0980 / 0x4B0FD0                         | Raw setter and race-dependent cap branches                                                |
| Executable 0x5B5194 / 0x5B5204 / 0x5B5274 / 0x5B52E4  | Minimum, maximum, default and point-cost tables                                           |
| Executable 0x4B1040 and jump table 0x4B1074           | Half-Elf checks both Beauty and Dexterity for cap 21                                      |
| `stat.c`, 0x4B0740 / 0x4B08DE                         | Primary-derived statistics and signed aptitude arithmetic                                 |
| `skill.c`, 0x4C5EB0 / 0x4C5F70                        | Raw skill effects followed by key-stat limits                                             |
| `mainmenu_ui.c`, 0x5453A0 / 0x545550; table 0x5C5170  | Female restrictions and custom-creation body selection                                    |
| `mainmenu_ui.c`, 0x5446F0                             | Custom creation begins with basic prototype 16066                                         |
| `object.c`, 0x441C70; TIG setters 0x503ED0 / 0x503FE0 | Race/gender selection rewrites both AID and CURRENT_AID body/gender fields                |
| `charedit_ui.c`, 0x55A5C0                             | Purchases/refunds are constrained by the editor-entry raw baseline                        |

The original custom-creation body table is Human 0, Dwarf 1, Elf 4, Half-Elf 4, Gnome 2, Halfling 2, Half-Orc 0, Half-Ogre 3. Original pregenerated Half-Elves may have Human art; they do not establish the custom-creation mapping. Selecting a race calls the table-driven setter, replacing the prefab's body bits. Later artwork normalization can alias a body for particular gender/outfit combinations, independently of raw character identity.

Executable checks identified material differences from the supplemental source: its Half-Elf cap omits Beauty 21, its creation Half-Elf body table says Human instead of original Elf, and its minimum tables say heal rate 0 / age 20 instead of original 1 / 0. The implementation follows the original executable for these contracts.

Private, reproducible evidence is kept under `local-data/research/character-creation-2026-10-14`: `check-creation.py`, `executable-proof.json`, `race-rules.json`, Ghidra exports and a complete background audit. Retail descriptions, portraits and table payloads remain private.

## Remaining coverage

Background **0** is the only supported selection. The supplied background table contains 79 records, including 12 NPC histories and 67 PC records with 65 distinct names. Full background support requires effect arithmetic, eligibility, gold and repeated starting-prototype grants, selection reversal, and special runtime branches such as environmental aptitude, item restrictions, follower training, dark sight and dumb dialogue. Exposing only the static bonuses would be incomplete. Starting economy and the original shopping phase are also pending.

The focused rules tests cover all original modifiers, genders, ages, raw/reachable caps, non-primary traits and budget rejection. Authority tests accept all twelve builds without replacing the actor, exercise pending-clock/command gates and failed-commit rollback, complete an actual cross-map relic quest, purchase Strength 21, reject inconsistent checkpoint histories and load the same identity on a fresh host. Native creation tests additionally cover the actual owned client/UI and generated body artwork; these are distinct from a reference-game runtime acceptance test.

## Historical delivery verification (2026-10-14)

The following results belong to the 2026-10-14 creation delivery. That delivery's TS7 checks covered 576 authored source/declaration files and compiled 2,399 local original scripts plus six owned script modules. Its complete Node suite passed 1,103 tests; native application UI checks passed 114 cases / 985 assertions. Its production builds and renderer pixel checks passed on Linux with SwiftShader/WebGL2. Current expedition scope and verification are recorded separately in [Created expedition](CREATED_EXPEDITION.md).

Those owned native witnesses created a Half-Ogre man and Half-Orc woman with contrasting effective statistics and actual body artwork. Each executed 66 native click/type inputs (selectors used ordinary DOM change events), completed combat and the relic quest for 300 XP, crossed maps with five real item identities, saved, changed state and restored it. Each then reloaded the document, started a distinct blank host, used the creation screen's Load button and recovered the same accepted identity, allocation, items, equipment, quest and door ledgers. Observer privacy, child cleanup, current artwork and readable inventory rows were checked. Unexpected disconnect handling remained enabled; the renderer closed synchronously during intentional document unload.

Owned travel/Workshop and original Bates/stair regressions also passed in that delivery. The original stair witness retained 58 item instances and checked that the map-loading overlay and checkpoint busy state were absent before its final rendered capture. Its final native reports recorded no gameplay errors or failed asset requests. Private reports, screenshots and reproducible executable checks are under `local-data/test-results/2026-10-14-creation`; their scope excludes a Wine character-editor runtime comparison and complete original creation/campaign compatibility.
