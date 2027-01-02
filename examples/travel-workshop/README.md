# Travel workshop

A small GPL-3.0-or-later world tests an expedition and a return with real persistent objects. Start it with `npm run start:travel`. All art, scripts, maps and encounter rules are owned content. This is a development fixture; original world-map travel, random encounters and a complete campaign remain later work.

Travel camp has an armory, storage box, guide, patroller and two doors. Accept the guide’s relic quest, take and equip the armory gear, and spend the five starting character points to raise Strength to 10 and Dexterity to 11. The scripted door refuses its first use, hides the guide and schedules a private message on the shared world clock. Its next use restores the guide and permits the default door action.

Two nearby sign-shaped waystones demonstrate script relocation. Use the wet
clearing waystone at `[3,4]` to teleport to `[12,10]`; use the dry camp waystone
at `[12,9]` to return to `[3,5]`. Both invoke the readable `travel:relocation`
script and send a private message. They use ordinary teleport API calls and do
not write terrain or discovery state themselves. The existing scripted door
keeps its original behavior.

The byte sources in `byte-source.cts` give camp one wet cell at `[12,10]` and
make the expedition terrain wet. The server samples those SEC/tile-name bytes
after real relocation, so the destination Wading change is visible before
another walking step. The two townmaps use owned grayscale placeholder BMPs
and native-layout TMI geometry to demonstrate private cell discovery. They are
development artwork, not retail map images or a claim of original-game pixel
parity. Open the townmap before and after relocation, then save and rewind a
checkpoint to check the retained discovery and terrain state.

The independently authored MapList/JMP suppliers in `byte-source.cts` also
provide three [source-backed jump tiles](../../docs/re/ORIGINAL_JUMP_POINTS.md):

| Source map and runtime tile | Destination                     |
| --------------------------- | ------------------------------- |
| Camp `[3,1]`                | Expedition `[3,9]`              |
| Expedition `[3,10]`         | Camp `[3,2]`                    |
| Camp `[1,10]`               | Current map, wet camp `[12,10]` |

The complete MapList uses keys **5000/5001**, corresponding to runtime map IDs
**1/2**. The third JMP retains native destination **-1** for the current map;
it is not a script MapList operand. Source coordinates are transposed once
from the on-disk original axes. Nonzero flags and padding remain raw bytes
without an invented activation meaning. `rules/OriginalJumpPoints.json` pins
the complete suppliers under `source/jumps/`. The existing authored eastern
and western exits and both scripted waystones keep their distinct locations.
The visible Electron jump scenario verifies the current-map jump, cross-map
round trip, waystone Use and checkpoint rewind; see the
[verification scope](../../docs/re/ORIGINAL_JUMP_POINTS.md#native-evidence-and-verification).

Walking onto the eastern exit tile travels to the ochre expedition map. Open its door, defeat the guardian, take the relic and walk onto the western return tile. The guardian awards 100 XP once; showing the relic to the restored camp guide awards 200 XP once. The relic remains yours and can be moved into camp storage or dropped on either map. Object source IDs retain their authored origin even after the owner and current map change.

The server retains both maps, actor, objects, ownership, equipment, progression, combat state, scripts and their scheduler in one session. An observer sees the active map. A world checkpoint restores the active map and consequences on both maps atomically. Travel is triggered by declared authored or source-backed tiles and never restarts the host or creates an equivalent inventory.

Regenerate source data and the four deterministic archives with `node examples/travel-workshop/generate.cts`. Script sources live in `scripts/`; normal project builds compile them into ignored runtime modules. This generator reuses only selected graphics from the owned inventory and combat generators in memory.
