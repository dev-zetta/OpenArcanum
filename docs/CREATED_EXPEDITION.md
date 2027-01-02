# Created-character expedition

Character creation now feeds purchased skills in the two-map expedition. The
player starts with zero purchased ranks and five shared Character Points.
Creation can leave points unspent. Subsequent attribute and skill purchases
use the same budget, original key-stat limits and racial modifiers. Melee and
Dodge in the actual encounter read those values. The standalone travel module
retains its explicit authored combat profile.

One useful build allocates one point to Dexterity during creation, then buys
two Melee and two Dodge ranks. Human and Half-Ogre men then have effective
Melee/Dodge 8; Half-Orcs have 10 from racial bonuses. This is an example, not an
automatic purchase policy. The encounter awards 100 XP and the returned-relic
quest 200 XP. These rewards remain below level 2 and grant no new Character Point.

## Locally imported supplies

The optional potion expedition combines that owned world with four locally
imported [scripted potions](POTIONS.md). Its staging tool retains the exact PRO,
SCR, MES, ART and effect suppliers and compiled readable TypeScript module.
It authors two ground placements per map, merges both script manifests, and
supplies explicit owned inventory geometry, aptitude sectors and decay clock.
These are modern test placements, not recovered campaign locations or a shop.

After building scripts and preparing the local potion import, run from the
repository root:

```sh
node scripts/with-local-tmp.mts node scripts/import/stage-potion-expedition.mts \
  --potion-data local-data/workshops/healing-potions-attempt1/data
npm run start:potion-expedition
```

Default output is `local-data/workshops/potion-expedition`, ignored by Git and
containing private game data. Staging validates supplier hashes and content
catalogs, checks unchanged inputs, and refuses to overwrite an existing output.
`--output FRESH_DIRECTORY` creates a separate candidate for inspection; the
launcher selects the default directory. Normal builds do not restage data.
The tool requires a complete reviewed local potion import; it does not extract
archives or supply retail assets.

Source prototypes 10094/10155 are near the camp spawn, and 10154/10156 near the
expedition entrance. Use the ground-item controls, inventory target picker and
Use button. Source potion Use reads the same character ledger as combat:
racial points combine with purchased technology points before native integer
truncation. An Elf starts at aptitude 15; one technological rank gives 9. Learned
spells and general stat effects remain outside this profile.

## Authority and persistence

Accepting creation unlocks the world clock; waiting at the editor does not age
supplies. Travel preserves held-item allocation, parent and Inventory state.
Original held items retain their last physical map, LOCATION and offsets; their
holder determines where they can be used. A destination drop installs a new
ground map/pose and a two-day game-time decay event.

Mixed native/owned transfers maintain dense native list indices while preserving
the independent item grid cells. Source and destination normalization occurs
atomically; unsupported immutable rows reject before writes. Checkpoint slot
bounds count the genuine admitted competitors, including native items that do
not carry the legacy movable flag.

Save/load restores that distinction with the accepted character, ranks, gear,
quests, combat, RNG and script scheduler. Current checkpoints use schema 47,
rules v65 and protocol 14; changed module content has a new content identity.
The original merchant inventory profile remains separate. Potion shopping and
resupply, other starting profiles/backgrounds, learned spells, crafting degrees
and full campaign progression remain open.

## Verification

Redistributable tests use independently authored binary suppliers. They check
creation gating, racial/skill aptitude, cross-map Use/Drop, exact retained
allocations and same/fresh-host restore. Separate local runs use the actual
imported 30282 script and original suppliers. Native Electron checks cover
visible creation/skill controls, gear, combat, quest, travel, checkpoint load
and child-server teardown. These are distinct from a Wine gameplay comparison.

On 2026-10-18, **323 focused cases across 20 files** passed. The complete TS7
production build passed for 1,201 authored source/declaration files and 2,411
script modules (2,399 private retail conversions and 12 owned modules). The
final diagnostic harness was separately typechecked after its input/privacy
checks were updated. This selection does not represent the entire Node or
QUnit suite.

The actual-source server witness passed seven checks with a created Elf,
ordinary hostile wounds, two source potion uses, mixed gear transfers, the
300-XP expedition and same/fresh-host restore. Those wounds were one-point
deficits and healing clamped at maximum. This witness does not establish the
uncapped healing amounts; the preceding potion delivery records larger deficits.

The visible created-character run passed in 112.850 seconds, including all 73
confirmed trusted button clicks, four purchased ranks, completed combat/quest,
cross-map storage/drop/pickup, same-host rewind and fresh-host creation Load.
It preserved the four exact ground-potion type25 timers and the completed owned
callback. The separate actual-source potion UI regression passed in 23.709
seconds with 37 native intentions, ARMORY Put/Take, HP/fatigue healing, effect
pixels, pause/expiry and checkpoint restore. Both report zero application errors
or failed requests, and their server processes have exited.

These runs used the current display/default driver with explicit scheduling
switches and no software-rendering override. Mesa emitted its existing Vulkan
warning; the created-character run also emitted one Chromium latency-bookkeeping
diagnostic. These platform messages remain in the logs. A normal-scheduling
variant stalled before UI progress and was stopped; it is not accepted evidence.
No memory limits were increased. Scratch and logs remain in `local-tmp/`.

The final receipt rechecks both complete staged trees (9,044 and 1,459 files),
all 1,476 composition input byte hashes, accepted test/code hashes and native
build artifacts. Historical failures remain separate. Local receipt:
`local-data/test-results/2026-10-18-created-expedition/verification-attempt1.json`,
SHA256 `31872253d72fc97285126dbcc1b7eb64cb25b7688a48ee05a22ae4ec79b6ae03`.
