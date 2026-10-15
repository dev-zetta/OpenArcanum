# Authoritative world travel

The owned [Travel workshop](../examples/travel-workshop/README.md) connects two maps in one running server and client session. Start it with `npm run start:travel`; `npm run smoke:travel -- --show --game-lifecycle` exercises ordinary controls, the expedition, return and checkpoint restoration. The optional `OPENARCANUM_DATA_PATH=local-data/recovered-bates-world-2026-10-14 npm run smoke:original-travel -- --show --game-lifecycle` checks the separately recovered private Bates world.

The controlled actor, ECS manager, immutable object identities, inventory, equipment, progression, quests, combat ledger and ScriptEngine survive travel. Each map retains its own geometry and AI state. Inactive-map patrols and the shared script scheduler continue on the world clock; pause freezes them. Returning never reloads an equivalent copy of an inventory or resets a map.

## Authoring exits and scripts

`rules/Travel.json` declares an entry map, map directory IDs, their original MapList keys and tile exits. A tile exit has an immutable ID, source map/location, destination map/location, label and `activation: "tile"`. Moving onto the source tile activates it. The Travel panel submits its advertised exit ID and the actor walks there; clients cannot choose a landing coordinate. Arrival tiles should differ from return exit tiles to avoid an automatic bounce.

Coordinates in authored rules and modern TypeScript use runtime `[x, y]`. A trusted server script may stage a teleport:

```ts
ctx.game.teleport(ctx.triggerer!, 'Travel expedition', [2, 5]);
return flow.skipDefault();
```

Original SCR `teleport` uses a numeric MapList key and original coordinates. The compatibility adapter resolves that key and reverses original coordinates once. MapList key 4998 (the original operand producing map -1) requests the current map. Missing maps, blocked landings and unsupported targets fault before the transaction commits. Only the controlled player is supported in this first slice. The first pending teleport wins, following the original local-PC pending-request behavior.

Scenery with a recovered Use attachment is now an interaction target, allowing original stairs to run their script. This slice requires explicit `SkipDefault` for Scenery, since a generic retail Scenery default action has not been implemented. A later unsupported operation discards the staged teleport, Off writes, state changes and messages together.

## Ownership and persistence

One reciprocal world ownership ledger covers the declared maps. A real item can be carried from one map into a container on another. Supported portable Generic objects can be dropped and picked up on either map; their original source ID, prototype and `invLocation` remain fixed while their current ground map changes. Invisible held objects retain their authored home geometry. Public item projections include only the active floor objects; the requesting owner receives inventory contents privately.

Checkpoints require **schema 16** and rules **v22**. `mapId` identifies the saved active map. Door, ownership, quest, equipment, progression, combat, script and opted-in `originalSocial` records cover the whole world. Multi-map ownership rows include `groundMapId` (null when held); AI state is `{version: 1, maps: [{mapId, state}]}`. Dynamic original followers use AI v5, while ordinary authored AI retains v4. Candidate geometry, NPC positions, reservations, restored Off/life state, party/reaction/flag agreement and actor placement are checked before a synchronous commit. Earlier schemas and rule versions are incompatible.

Protocol remains **3**. Travel-world snapshots add `mapEpoch`, the fixed map registry and active exit/Scenery targets. Every travel-world command includes the current epoch; stale-map intentions consume their command ID and fail with `STALE_MAP`. Travel and checkpoint load rotate map and script epochs, clearing stale private capabilities and presentation events. Single-map protocol shapes remain unchanged.

The client caches declared maps and objects, moves the same actor, retires old render roots/lights/roofs and rebuilds active presentation. Texture/prototype caches and the socket remain shared. Inputs are locked while the destination is being activated. Asynchronous sprite/private-read results are checked against the current generation and epoch.

The [live original Sogg slice](DIALOGUE_QUESTS.md#original-sogg-conversation)
supports local recruitment and same-map Follow/Wait, but active original
followers currently block travel. Both authored exits and original script
teleports reject before committing map, inventory, social or AI changes.
Arrival formation, cross-map Follow and restoration across a follower transfer
remain unfinished; an existing follower is never silently left behind or
replaced. The owned Travel workshop's player/item transitions retain their
existing behavior.

## Atomic placement and follower transfer groundwork

`preparePartyPlacement` stages the same PC/NPC instances, their map/coordinates,
tile buckets and sector registries together. It clones each affected registry
once, removes all origins before adding destinations, and preserves unrelated
entries and exact rollback descriptors. Preparation, apply and rollback reject
stale identities or changed registry contents; no legacy movement/event hooks
run during the commit. Formation and candidate collision remain host policy. Distinct destinations
are the default; validated checkpoints explicitly permit overlapping
nonblocking corpses/Off actors after authoritative collision/life validation.

All checkpoint loads now use one such batch for the player and opted-in NPCs.
AI restores validate the externally placed instances before changing brains.
This fixes separately prepared sector-map clones losing the player's membership
when both the PC and Sogg restore across the same sector boundary. The actual
original-region witness saves both actors in the adjacent sector and verifies
fresh-host reciprocal registration, waiting state and character purchases.
No checkpoint layout changed; schema 16 / rules v22 remain current.

`AuthorityAi.prepareFollowerTransfers` adds a batch registry transaction for
several existing followers, including same-map relocation. It captures each
participating service once, cancels transferred navigation, preserves immutable
home/identity and untouched tasks, and leaves service clocks for the normal tick.
The single-follower API delegates to it. These are internal foundations:
world-wide catalog wiring, safe arrival formation, migrated save partitions and
client relocation still need implementation. Active-follower travel guards
remain enabled.

## Original evidence and limits

Read-only inspection of the supplied original executable and module data establishes the travel path; no retail executable, script code, symbols or recovered map payloads are distributed here. Ghidra evidence is retained privately under `local-data/research/travel-2026-10-14/`.

- Original `map_process_jumppoint` at `0x4101D0` looks up an exact tile and queues a teleport. A JMP record is 32 bytes after the signed count. The supplied module has 81 registered maps and 45 jump records; all registered map PRP/JMP files were inspected.
- Original script teleport subtracts 4999 from the MapList key to obtain the runtime map ID. The local MapList keys 5011/5012 identify Bates Mansion levels 1/2.
- Bates level 2's JMP table is empty. Its stairs are Scenery prototype 4039 with Use slot 1 bound to script 01267, which teleports the triggerer with operands `(5011, 104, 92)` and suppresses the default action. The converted destination is `[92, 104]` on level 1. Script 01266 returns with `(5012, 99, 91)`, runtime `[91, 99]`.
- The recovered original 01267/01266 modules and actual Scenery Use bindings now run headlessly through both maps, reaching those exact coordinates and restoring a level-1 checkpoint after returning to level 2. Actor, ownership, ScriptEngine and content identity are retained. The native Electron witness also clicks both original stairs, saves on level 1, returns to level 2 and loads back into level 1 while retaining the socket and all 58 original item instances. Both map render roots and NPC artwork are checked, and observer/reload/fresh-host cleanup passes. Level-1 geometry comes from a correlated historical conversion; a complete new retail geometry conversion is not claimed. One legacy candle-stand descriptor requested northeast from a single-rotation ART. Source SEC/ART, matching North atlas geometry and original executable pixel-table aliasing establish its private North projection; the runtime does not silently invent missing directions.
- Original teleport processing also moves inventory and followers, changes map resources and notifies events. The retained world ledger covers supported owned inventory; complete retail follower placement and recursive inventory transport have not been reproduced.

This is a bounded, eagerly loaded local world (up to 64 declared maps and 4,096 sectors), not a streaming MMORPG world service. Overland travel/time, random encounters, map discovery, whole-campaign attachments/dialogue, followers crossing maps, NPC teleportation, destination search and full retail teleport flags/fades remain open. Original evidence for a binary layout or operand does not establish end-to-end campaign compatibility.
