# Travel workshop

A small GPL-3.0-or-later world tests an expedition and a return with real persistent objects. Start it with `npm run start:travel`. All art, scripts, maps and encounter rules are owned content. This is a development fixture; original world-map travel, random encounters and a complete campaign remain later work.

Travel camp has an armory, storage box, guide, patroller and two doors. Accept the guide’s relic quest, take and equip the armory gear, and spend the five starting character points to raise Strength to 10 and Dexterity to 11. The scripted door refuses its first use, hides the guide and schedules a private message on the shared world clock. Its next use restores the guide and permits the default door action.

Walking onto the eastern exit tile travels to the ochre expedition map. Open its door, defeat the guardian, take the relic and walk onto the western return tile. The guardian awards 100 XP once; showing the relic to the restored camp guide awards 200 XP once. The relic remains yours and can be moved into camp storage or dropped on either map. Object source IDs retain their authored origin even after the owner and current map change.

The server retains both maps, actor, objects, ownership, equipment, progression, combat state, scripts and their scheduler in one session. An observer sees the active map. A world checkpoint restores the active map and consequences on both maps atomically. Travel is triggered by authored tiles and never restarts the host or creates an equivalent inventory.

Regenerate source data and the four deterministic archives with `node examples/travel-workshop/generate.cts`. Script sources live in `scripts/`; normal project builds compile them into ignored runtime modules. This generator reuses only selected graphics from the owned inventory and combat generators in memory.
