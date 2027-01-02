# Authoritative world travel

The owned [Travel workshop](../examples/travel-workshop/README.md) connects two maps in one running server and client session. Start it with `npm run start:travel`; `npm run smoke:travel -- --show --game-lifecycle` exercises ordinary controls, the expedition, return and checkpoint restoration. The optional `OPENARCANUM_DATA_PATH=local-data/recovered-bates-world-2026-10-14 npm run smoke:original-travel -- --show --game-lifecycle` checks the separately recovered private Bates world.

The controlled actor, ECS manager, immutable object identities, inventory, equipment, progression, quests, combat ledger and ScriptEngine survive travel. Each map retains its own geometry and AI state. Inactive-map patrols and the shared script scheduler continue on the world clock; pause freezes them. Returning never reloads an equivalent copy of an inventory or resets a map.

## Authoring exits and scripts

`rules/Travel.json` declares an entry map, map directory IDs, their original MapList keys and tile exits. A tile exit has an immutable ID, source map/location, destination map/location, label and `activation: "tile"`. Moving onto the source tile activates it. The Travel panel submits its advertised exit ID and the actor walks there; clients cannot choose a landing coordinate. Arrival tiles should differ from return exit tiles to avoid an automatic bounce.

[Original `map.jmp` suppliers](re/ORIGINAL_JUMP_POINTS.md) can also declare exits.
The authority reserves the first matching source row before tile/sector/follower
callbacks and completes party travel afterward. Native runtime destination IDs
and the current-map sentinel `-1` remain distinct from SCR's MapList operands.
Complete source intake includes empty tables and uncovered destinations;
only loaded geometry becomes an advertised target.

Coordinates in authored rules and modern TypeScript use runtime `[x, y]`. A trusted server script may stage a teleport:

```ts
ctx.game.teleport(ctx.triggerer!, 'Travel expedition', [2, 5]);
return flow.skipDefault();
```

Original SCR `teleport` uses a numeric MapList key and original coordinates. The compatibility adapter resolves that key and reverses original coordinates once. MapList key 4998 (the original operand producing map -1) requests the current map. Missing maps, blocked landings and unsupported targets fault before the transaction commits. The controlled player and its supported active original followers travel together. The first pending teleport wins, following the original local-PC pending-request behavior.

Scenery with a recovered Use attachment is now an interaction target, allowing original stairs to run their script. This slice requires explicit `SkipDefault` for Scenery, since a generic retail Scenery default action has not been implemented. A later unsupported operation discards the staged teleport, Off writes, state changes and messages together.

### Same-map scripts with native PC movement

The Shrouded Hills melee profile supports same-map script teleports for the
idle, centered player. Physical placement, the private motion location and
Ground reference order commit together. The standing animation word, stable
reference handle and active map and Script epochs survive the move. Applying a
script while a player action is queued fails before placement.

The native melee preset also supports the Shrouded Hills–Panarii temple
round trip. A cross-map script commits physical placement, the native pose,
map activation and the overlay publication epoch together. The original NPC
keeps its town animation and AI binding. Overlay lanes are published for the
active map, and delivery queued under the old epoch is retired. Loading a
paused, idle temple checkpoint restores the player inside the temple and
keeps the town encounter available on return. [Electron replay](ALPHA_SOURCE_IMPORT.md#save-and-restart-the-desktop-travel-route)

Run the headless replay on the [imported melee world](ALPHA_SOURCE_IMPORT.md#add-the-verified-shrouded-hills-melee-encounter).
It invokes an owned script against the imported world, exercises rollback, and
uses the network client to walk after the same-map teleport. The cross-map
part checks activation and rollback, the player’s temple overlay roster, and
restoring a temple checkpoint while the authority is in town.

```sh
export OPENARCANUM_ALPHA_NATIVE_WORLD=/absolute/path/to/melee-world
node scripts/with-local-tmp.mts prlimit --data=8589934592:8589934592 -- \
  node --max-old-space-size=512 --max-semi-space-size=8 \
  --test --test-isolation=none --test-name-pattern='^native alpha script relocation' \
  @openarcanum/agate/tests/authority-relocation-integration.test.cts
```

## Ownership and persistence

One reciprocal world ownership ledger covers the declared maps. A real item can be carried from one map into a container on another. Supported portable Generic objects can be dropped and picked up on either map; their original source ID, prototype and `invLocation` remain fixed while their current ground map changes. Invisible held objects retain their authored home geometry. Public item projections include only the active floor objects; the requesting owner receives inventory contents privately.

Checkpoints require **schema 45** and rules **v62**, ending in `object-terrain-runtime-references-source-ground-order-light-population-townmap-notes-skill-purchases-script-health-recovery-v63`. The private live object-reference registry restores alongside ownership and lifecycle metadata. `mapId` identifies the saved active map. Door, ownership, quest, equipment, progression, combat, script and opted-in `originalSocial` records cover the whole world. Multi-map ownership rows include `groundMapId` (null when held); ground-capable items also retain their actual map, LOCATION and offsets in private `nativePose`, including while held. Pickup preserves that pose rather than moving the object back to its initial source position. AI state is always `{version: 2, maps: [{mapId, state}]}`, including single-map worlds. Dynamic original followers and ordinary authored AI use separately versioned state. Candidate geometry, NPC positions, reservations, restored Off/life state, party/reaction/flag agreement and actor placement are checked before a synchronous commit. Earlier schemas and rule versions are incompatible. Object references, source ordering and opted-in population lighting share the final-world transaction; earlier verification receipts retain their original scope and version.

Travel-world snapshots add `mapEpoch`, the fixed map registry and active exit/Scenery targets. Every travel-world command includes the current epoch; stale-map intentions consume their command ID and fail with `STALE_MAP`. Map activation and checkpoint load rotate map and script epochs, retiring stale private capabilities and presentation events. Newly committed source-jump messages are published under the destination epoch. Every snapshot includes a complete `managedNpcs` roster containing only stable object IDs, current map IDs and poses; party ownership and dialogue remain private. The current protocol version is defined in [AuthorityProtocol.ts](../@openarcanum/agate/src/shared/AuthorityProtocol.ts).

The client caches declared maps and objects, moves the same actor, retires old render roots/lights/roofs and rebuilds active presentation. Texture/prototype caches and the socket remain shared. Inputs are locked while the destination is being activated. Asynchronous sprite/private-read results are checked against the current generation and epoch.

The [live original Sogg slice](DIALOGUE_QUESTS.md#original-sogg-conversation)
now travels through original temple stairs while retaining the same NPC,
components, source identity and held armor. Following members travel; waiting
members and their subtrees stay behind. Recruitment/Wait/dismiss effects and a
script teleport in one draft use the final pending membership, with one AI
registry transaction. Same-map teleports also place the whole active party and
cancel its old navigation.

Arrivals use a deterministic bounded cardinal search from the player's landing,
reserving a distinct connected walkable tile for each supported follower. The
whole transition fails if any arrival is unavailable. Collision includes pending
Off writes, other NPCs, closed doors and foreign movement reservations; departing
party occupancy and reservations are excluded. Waiting/dismissed migrants retain
their current map across save/load and fresh clients. The replica validates the
complete roster and all active projections before relocating its retained
instances, including tile/sector registries and sprite parents.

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
Current checkpoints retain a complete world AI partition. Restoring can assign an existing dynamic NPC to a different map before its service registry is committed.

`AuthorityAi.prepareFollowerTransfers` adds a batch registry transaction for
several existing followers, including same-map relocation. It captures each
participating service once, cancels transferred navigation, preserves immutable
home/identity and untouched tasks, and leaves service clocks for the normal tick.
The single-follower API delegates to it. World restore and pending social/travel
transactions validate a complete unique NPC partition, then place the PC and NPCs
in one batch before atomically changing all affected AI services. Authored AI
remains pinned to its original map; dynamic NPCs can remain elsewhere after Wait
or dismissal. Untouched tasks and per-map clocks survive ordinary travel.

## Original evidence and limits

Read-only inspection of the supplied original executable and module data establishes the travel path; no retail executable, script code, symbols or recovered map payloads are distributed here. Ghidra evidence is retained privately under `local-data/research/travel-2026-10-14/`.

- Original `map_process_jumppoint` at `0x4101D0` looks up an exact tile and queues a teleport. A JMP record is 32 bytes after the signed count. The supplied module has 81 registered maps and 45 jump records; all registered map PRP/JMP files were inspected.
- Original script teleport subtracts 4999 from the MapList key to obtain the runtime map ID. The local MapList keys 5011/5012 identify Bates Mansion levels 1/2.
- Bates level 2's JMP table is empty. Its stairs are Scenery prototype 4039 with Use slot 1 bound to script 01267, which teleports the triggerer with operands `(5011, 104, 92)` and suppresses the default action. The converted destination is `[92, 104]` on level 1. Script 01266 returns with `(5012, 99, 91)`, runtime `[91, 99]`.
- The recovered original 01267/01266 modules and actual Scenery Use bindings now run headlessly through both maps, reaching those exact coordinates and restoring a level-1 checkpoint after returning to level 2. Actor, ownership, ScriptEngine and content identity are retained. The native Electron witness also clicks both original stairs, saves on level 1, returns to level 2 and loads back into level 1 while retaining the socket and all 58 original item instances. Both map render roots and NPC artwork are checked, and observer/reload/fresh-host cleanup passes. Level-1 geometry comes from a correlated historical conversion; a complete new retail geometry conversion is not claimed. One legacy candle-stand descriptor requested northeast from a single-rotation ART. Source SEC/ART, matching North atlas geometry and original executable pixel-table aliasing establish its private North projection; the runtime does not silently invent missing directions.
- Original teleport processing also moves inventory and followers, changes map resources and notifies events. The retained world ledger covers supported owned inventory; complete retail follower placement and recursive inventory transport have not been reproduced.

This is a bounded, eagerly loaded local world (up to 64 declared maps and 4,096 sectors), not a streaming MMORPG world service. Overland travel/time, random encounters, overland map discovery, whole-campaign attachments/dialogue, broader follower profiles, NPC teleportation, full native destination search and retail teleport flags/fades remain open. Original evidence for a binary layout or operand does not establish end-to-end campaign compatibility.

Follower-transfer inspection of the supplied executable (private read-only
Ghidra evidence under `local-data/research/follower-travel-2026-10-15/teleport-primary/`)
verified 22 functions and 25 instruction witnesses. Native transfer recursively
selects active followers, excludes waiting subtrees and first waits direct
unconscious followers. Cross-map transfer serializes stable ObjectIDs into new
runtime allocations and gives transferred objects, including held inventory,
one shared arrival coordinate. No distinct formation search was recovered.
Our retained instances, separate safe arrivals, fixed invisible held coordinates
and complete rollback are explicit modern engine policies. Original arrival
scripts/AI timing and Wine behavior parity remain unverified. The current live
profile supports direct followers of the controlled PC; nested NPC-led party AI,
unconscious follower waiting during transfer, follower combat and
other recruitment profiles remain future work.

## Earlier follower delivery validation

These totals describe that delivery's recorded source snapshot. Current JMP
verification is recorded in [original jump points](re/ORIGINAL_JUMP_POINTS.md).

The complete Node regression suite passes **1,525 tests**. New owned cases
cover multiple travellers, waiting subtrees, connected/blocked arrivals,
pending join/Wait/dismiss plus teleport, same-map relocation, exact rollback,
replay/cancellation, malformed world partitions, migrated pending-door restore,
stale projection rejection and inactive-map rendering. TS7 7.0.2 checks all
644 authored source/declaration files and compiles all 2,399 private retail
scripts; the rendered UI suite passes 116 cases / 1,000 assertions.

The private source host witness exercises normal CH8 refusal and CH9 purchase,
recruitment, original SCR1321/1322 temple travel, fresh following restore,
Wait/alone return, fresh inactive waiting restore, Unwait/dismissal and fresh
inactive dismissed restore with original held armor ownership unchanged.
The native Linux witness uses the real stairs sprites and ordinary controls,
checks retained rendering/sector membership and verifies both fresh restores
without application errors, failed resource requests or privacy violations.
The owned creation/combat/inventory/travel/checkpoint scenario also passes.
Evidence remains private under `local-data/test-results/2026-10-15-follower-travel/`.
