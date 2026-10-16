# OpenArcanum

An independent engine reimplementation of **Arcanum: Of Steamworks and Magick Obscura**, built with Electron, the AGate engine, Ember and PixiJS. Project-owned JavaScript has been migrated to **TypeScript 7** across the application, engine, converter, authored GUI, tooling and tests. Upstream libraries and generated compatibility files retain their JavaScript formats. Flow is no longer required.

**Work in progress. Active development resumed on October 11, 2026.** This repository continues the 2018 JavaScript rewrite of the original OpenArcanum / ArcanumAlive project, now migrated to TypeScript 7. It is a source-only publication; no complete playable release or end-to-end campaign compatibility is claimed.

## Current state

Status on **October 16, 2026**: protocol 7, checkpoint schema 27 and calendar-social-campaign-merchant-v33
rules. Generated NPCs now join saved party, reaction and flag ledgers additively;
AI scheduling reads that shared flag state. [Original campaign state](docs/ORIGINAL_CAMPAIGN.md)
now adds transactional story, quests, rumors, areas, training and quest XP, with
strict source admission and saved reward receipts. The full unchanged Gaylin
dialogue compiles all 191 rows. Training, healing and story service trees now run through required transactional host capabilities; the original merchant still needs full runtime admission. Saved, source-approved item identification and explicit NPC Gold-recipient enrollment are implemented.
Current-source headless checks pass natural NPC birth, distant AI callbacks and retained
restoration. Strict TS7 builds and regression checks pass.
Native generator/Sogg and rendered UI acceptance are recorded separately below. Interior merchant visibility and trading remain unfinished.

The current Electron, Ember and PixiJS toolchain can run the bundled [inventory workshop](examples/inventory-workshop/README.md) without retail assets. Launch it with `npm run start:workshop`. The owned room includes an animated character, a stationary guide, a separate patroller, five crates and three doors, including an editable scripted door.

Inspect the first crate to take or return its token. The second holds a standalone key for the locked door and third crate. Take the key, use the door and retrieve the **Workshop keepsake**. Put the key away and both locks require it again. Take All moves the entire supported set atomically; an unsupported item rejects the whole batch.

Pick up the **Workshop pebble** at `(4, 7)` through its artwork or the Ground items panel. Talk to the **Workshop guide** at `(9, 8)`, accept **A closer look**, and show the carried pebble. Completion preserves it and grants **2,100 XP**, reaching **level 2** and granting one more Character Point.

The actor starts with five points. In **Character**, increase any of the eight base attributes for one point per increment, up to 20. Spend the five starting points, finish the quest and spend its new point. Attributes, journal and progression survive checkpoints. The folded derived preview shows the neutral profile's calculated values, and carrying capacity is enforced for this profile. Retail combat coverage, movement speed, other point purchases and stacks remain unfinished.

The new armory at `(2, 3)` holds a sword, a two-handed axe, leather armor and a shield. Take them, then equip, replace or unequip from **Your inventory**. **Draw weapons** changes the character's Stand/Walk appearance. The server computes armor class and the original low-Strength weapon penalty; low Strength permits equipping. Loadouts and stance survive checkpoints. See [equipment](docs/EQUIPMENT.md) for the authored profile and remaining retail rules.

The separate [Combat workshop](examples/combat-workshop/README.md) runs with `npm run start:combat`. Equip the armory gear, draw a weapon, approach the opponent and attack from the Combat panel. The server resolves hits, Dodge, HP/fatigue, critical chances, recovery and once-only encounter XP; the hybrid AI pursues and strikes through the same service. Pause and checkpoints preserve pending attacks and RNG. Original formulas are combined with an explicitly owned critical-outcome profile; see [combat coverage and gaps](docs/COMBAT.md).

The [Travel workshop](examples/travel-workshop/README.md) runs with `npm run start:travel`. It connects camp and expedition in the same server/client session, retaining real actor/item instances, equipment, quests, combat consequences, timers and each map's AI. Return with the guardian's relic, move it into camp storage or drop it on either map, and restore a checkpoint across maps. Original Scenery Use scripts can stage verified numeric-map teleports. Current checkpoints require schema 27 / rules v33; see [travel coverage and remaining work](docs/TRAVEL.md).

The [Character creation workshop](examples/creation-workshop/README.md) runs with `npm run start:creation`. Choose among the original eight races and twelve legal race/gender combinations, name your character, select an owned portrait and allocate up to five starting points. The server validates the build and supplies previews, then uses the accepted character for the same quest, equipment, combat and map-travel loop. Racial/gender effects, reachable attribute caps, name, portrait and purchases survive world checkpoints; six owned body families render the chosen physical identity. Backgrounds, starting money/items, skill/spell/technology purchases and original presets remain unfinished. See [creation rules and executable evidence](docs/CHARACTER_CREATION.md).

With compatible locally converted data, **Start local map** launches a private headless server and connects the desktop client to **Bates Mansion Lev 2**. The server validates click-to-walk commands against its own converted geometry and advances the controlled actor independently of rendering. Clicking a supported door makes the actor approach and toggle it; server snapshots update its collision and original open/closed artwork. **Save checkpoint** and **Load checkpoint** retain the actor's position and managed door states in one local slot. Supported containers can be approached and inspected using recovered original ownership; contents are sent privately to the controlling player. Floors, collision and objects align; recovered roofs hide above the indoor player, and static lighting uses original masks and ground-sampled character/prop colors while keeping fire effects bright. This small checkpoint is under active development; the original campaign remains unfinished.

Original Sogg can now accompany the player through Shrouded Hills temple stairs.
Waiting or dismissed followers remain on their current map, including after a
fresh server/client load. Transfers preserve instance and inventory identity,
use safe connected arrivals, and roll back together on faults. Protocol 7 and
schema 27 / rules v33 include the complete managed NPC world partition; see
[travel and its remaining limits](docs/TRAVEL.md).

Original SCR files now import into editable, named TypeScript functions through the [scripting SDK and workflow](docs/SCRIPTING.md). The local archive's 2,399 scripts compile with TS7; runtime support remains a bounded kernel. A verified Bates guard heartbeat runs on the server, and a separate owned scripted door exercises veto/default behavior, saved state, idle scheduling and dynamically loaded client messages. Retail-derived TS and symbol catalogs remain private local data.

[Original inventory and barter work](docs/BARTER.md) now includes native icon
footprints, source insertion order and saved Gold grid positions independently
of inventory list indices. Reviewed merchant facts preserve Gaylin's effects
and require a real generator-copy lineage; the hidden seed remains hidden.
An opt-in [`rules/OriginalStartup.json` binding](docs/ORIGINAL_INITIALIZATION.md)
now creates the reviewed Human male/background 0 character's real 400 Gold and
carried suit before fixed ownership is captured. Source-checked templates and
raw ART metadata supply grid/weight facts; only the PC Gold cache is managed.
The immutable schema25 startup marker prevents regrant on load. This path
rejects `Creation.json`; full creation inventory, other backgrounds/tool grants,
interior Gaylin visibility, full merchant dialogue and purchases remain ahead.

Generated copies join the saved social ledgers without replacing source actors
or Sogg. Their reaction memory and NPC flags restore through the same candidate
world registry as their ownership and scripts. Native AI saves its schedule and
reads the live shared flags; inventory maintenance uses the same staged writer.
Prepared copied-dialogue target registration is implemented, while Gaylin's full
training, quest, healing and trading program still needs capability admission.
The [original trade-reaction kernel](docs/ORIGINAL_TRADE_REACTION.md) preserves
source thresholds and arithmetic without creating a purchase session.

An explicit [`rules/OriginalMerchantInventory.json`
binding](docs/ORIGINAL_MERCHANT_OPEN.md) now checks all 28 stock items and seven
copied NPC items against native bytes, complete runtime documents and original
inventory ART. The real authority-world check preserves the locked stock,
1,143-Gold source pile, PC funds and existing ownership; source content stays
private. Named source items now retain native grid, identification and lifecycle
state. Full shop admission, automatic refresh, private trade sessions and
purchases remain unfinished.

The optional [inventory recipe binding](docs/ORIGINAL_STOCK_REFRESH.md) loads the
46-entry Herbalist recipe, all 39 original item prototypes and decoded ART
footprints. Real authority checks cover shared Gold/item commits, fixed-item
destruction, same/fresh checkpoint restoration and exact-instance rewind/replay.
Native drops preserve overlapping items. Ordinary held transfer now preserves
location and offsets through native removal, hooks and insertion in one script
transaction. Source-backed stock insertion uses the Container's 960-cell ART
grid and accepts real Gold without a critter cache. Automatic restocking still
needs creation side effects and the viewport/vicinity adapter before rendered
and Wine acceptance; purchase sessions remain unfinished.

Source opt-ins now bind the [module calendar](docs/ORIGINAL_GENERATORS.md#saved-module-calendar)
to the original 1885/3 p.m. origin and the single saved game clock. Schema 29 /
rules v36 retain its native day/millisecond pair atomically with world and item state.
The expanded private map separately binds installed VFS metadata and archive-editor
MOB provenance; 13 reviewed recipe owners preserve their original stock/flags
without executing recipes or granting transfers. [Archive/loose overlays](docs/INVENTORY_RECOVERY.md#current-source-admission-and-overlays)
share deterministic discovery and load behavior. A [bounded native NPC AI path](docs/ORIGINAL_GENERATORS.md#bounded-native-npc-ai)
now stages real heartbeat/flag/RNG/deadline changes and resets retained future
copies on rewind. Strict source/world guards reject unsupported physical changes.
The current-source headless witness passes natural birth, distant recurrence,
pause and retained same/fresh-host restoration. The separate earlier near-route
witness is partial; [verification scope](docs/ORIGINAL_GENERATORS.md#current-verification-scope)
records its harness failure. The reviewed opt-in now passes native pause,
restoration and privacy checks; full merchant interaction remains unfinished.

The [original dialogue and party foundations](docs/ORIGINAL_DIALOGUE_AND_PARTY.md)
now support a bounded [live Sogg conversation](docs/DIALOGUE_QUESTS.md#original-sogg-conversation)
with privately imported source SCR 1644, override 2102 and original DLG/MES text.
The source PC starts at Charisma 8; after Sogg refuses, an ordinary Character
Point purchase raises it to 9 and enables the original recruitment reply.
Wait, Unwait, dismissal and rejoining update authoritative membership, reaction
memory and the same NPC's source Follow behavior. Owner-only replies and Close
commit through the script transaction; idle wait expiry uses the saved clock.
An actual-source headless witness covers recruitment, walking and same/fresh-host
restoration with accelerated approaches and time. Native Linux acceptance also
passes, including rendered source walking and private dialogue. The complete
1,655-test regression suite, 116 UI cases and production build pass; focused
follow-up tests cover mixed-owner sessions and expired Close capabilities.
Checkpoint restoration now places the player and opted-in NPCs atomically,
preserving sector membership even when both restore across the same boundary
and allowing validated nonblocking corpses; see [placement and transfer groundwork](docs/TRAVEL.md#atomic-placement-and-follower-transfer-groundwork).
Original [Follow, Spread Out and Stay Close](docs/ORIGINAL_FOLLOWERS.md) now use
explicit source scheduling and recovered Walk/Run frame motion. Pending goals,
paths, frame deadlines and sub-tile offsets survive schema27/rules v33 checkpoints.
Barter, the NPC sheet, follower combat, legitimate wine acquisition and its full
playable dialogue route remain unfinished. Bounded scripted item destruction
now has a verified [lifecycle implementation](docs/ITEM_LIFECYCLE.md).

The [original-region pipeline](docs/ORIGINAL_REGIONS.md) stages real Shrouded
Hills and Panarii temple sectors from original PRP/SEC/MOB/PRO records, retaining
ownership and script attachments. The private live-Sogg candidate adds the
actual adjacent sector so the source NPC has a legal first movement step.
Exact source artwork replaces legacy path guesses, and inventory-only loading
retains held items outside loaded terrain. The preceding region delivery checks
the original temple Use-script round trip and same/fresh-host ownership restore.
Complete campaign simulation remains unfinished; generated retail content stays private.

The first [hybrid NPC AI slice](docs/AI.md) uses Utility selection and small
behavior trees for the owned patroller's return-to-post, patrol and waits.
The server owns its movement, collision, cancellation and saved task progress.
Protocol 7 and checkpoint schema 27 / rules v33 include opted-in NPC state.
The same pre-owned patroller now accepts private owner-only Follow, Wait and
Patrol orders, with saved order/spacing behavior. Companion validation passes automated and native Linux checks.
The bounded original Sogg recruitment and source-motion slice uses AI state v6; full follower
behavior, retail combat and original AI fidelity remain ahead.
[AI research](docs/AI_RESEARCH.md) explains the choice.

With the reviewed private waypoint catalog installed, the two original Bates
guards now patrol their recovered routes, including blocked waypoint tiles
with a three-tile arrival radius. Their original heartbeat still controls
permission and house-purchase removal. See [original patrols](docs/AI.md#reviewed-original-waypoint-patrols).
Full original agendas, faction hostility and retail combat coverage remain unfinished.

The separate [Perception workshop](examples/perception-workshop/README.md) adds
owned tile line of sight, wall/closed-door occlusion and remembered-position
investigation after sight is lost. Run `npm run start:perception` without retail
assets. The sentinel can search and return without reading an unseen player's
new position. Automated tests and native Linux checks pass; original
Perception, stealth and hostility remain unfinished.

The sentinel now accepts owner-only Follow/Wait/Patrol orders and can open
supported ordinary doors when its authored AI packet permits it. Unlock and
Use hooks execute with NPC identities and transactional rollback. Current
checkpoints use schema 27 / rules v33. The preceding NPC door delivery passed
automated and native Linux checks; see [NPC door traversal](docs/AI.md#npc-door-traversal).

| Area | Present in the source | Work remaining |
| --- | --- | --- |
| Application and rendering | Nine Bates Mansion sectors, 386 map entities and a controlled actor; recovered roof visibility and static mask lighting | Roof edge fading, light animation/shadows and original wall gradients, other maps and full visual fidelity. |
| User interface | Character, inventory, dialogue, map and other window code | Connect and test each interface against complete gameplay behavior. |
| Assets | Conversion code, loaders and a reproducible owned workshop with generated artwork | Restore a documented, complete conversion pipeline and validate its output against original game data. |
| Gameplay | Server-owned movement, pause/resume, door use, private inventory transfers, matching-key access, authored ground pickup/drop, the owned guide quest and bounded original Sogg dialogue/recruitment, persistent journal and social state, atomic XP/level rewards, eight base-attribute purchases and neutral derived previews; opt-in patrol/return AI, private owned-companion orders, same-instance Sogg Follow/Wait, owned perception/investigation, mundane melee, eight-race character creation and checkpoints for supported states | Original movement costs, complete lock rules, full original NPC AI, nested follower travel and unconscious transfer, remaining combat systems, complete original dialogue/quests/script coverage, backgrounds/presets and broader starting inventory, other Character Point purchases, derived gameplay effects, equipment/stack/weight rules and complete campaign persistence. |
| Networking and tools | Versioned loopback commands/snapshots, actor ownership, replay rejection, read-only observers, an Electron-owned headless child and atomic local checkpoint storage | Multiple controlled players, campaign co-op, public hosting, complete lifecycle/platform validation and authoring workflows. |

Real Gold now uses inventory objects, cached character references and saved
quantities/births inside authoritative script transactions. The
[owned currency workshop](examples/economy-workshop/README.md), launched with
`npm run start:economy`, exercises grants, transfers, full-pile spending and
checkpoint restoration. [Barter pricing and settlement](docs/BARTER.md) have
source-backed kernels and a reviewed native inventory-grid service. The live
default-PC startup binding is implemented; generated merchant dialogue and
private purchase sessions remain unfinished. Current checkpoints require
schema 27 / rules v33. [Original generator integration](docs/ORIGINAL_GENERATORS.md)
includes a strict source opt-in, authoritative eight-object birth transactions,
retained save/rewind identities and protocol 7 client replicas. The reviewed
private opt-in passed bounded headless and native acceptance in the preceding
generated-social delivery (schema 25 / rules v31).
Installed VFS metadata now has explicit provenance; unsupported native branches
must fault rather than simulate a completed merchant.
The campaign delivery's strict production build checks **735 authored TS7 files**,
**2,399 original scripts** and **eight owned modules**. Its real-source headless
check passes quest XP, rollback, seven invalid-checkpoint cases, same/fresh-host
restore and an owned idle timer on the original world. All 343 runtime inputs
and 18,390 fixture files remain unchanged. This check uses the trusted campaign
facade and an owned diagnostic callback; it does not establish a playable retail
quest route or Wine parity. All **2,288 Node tests** pass in the campaign delivery.
All **118 rendered UI cases / 1,017 assertions** pass with no application or request errors.
The current headless receipt matches **341 source inputs**, preserves all 18,380
private fixture files and verifies the real 400 Gold/carried-suit startup, natural
birth, distant recurrence, pause and retained same/fresh-host restoration.

Final native acceptance passes **95 inputs**, **829 observer snapshots**, four
restores and exact moving/waiting/dismissed AI/calendar/social restoration, with no
application, asset-request or privacy errors and a stopped child host. All 166
observed commands resolve; load acknowledgements take **1.63–1.68 seconds**.
Linear metadata preflights preserve guards and improve the separately profiled
source restore from about 10.6 to 1.7 seconds without changing client timeouts.
The exact source atlas attaches, and the roof correctly hides the NPC from the
outdoor player. A visible interior frame awaits ordinary entry; complete merchant
dialogue, purchases and original Wine parity remain unfinished.

## Direction

The renewed design is an **MMORPG-oriented, server-authoritative engine**. The first singleplayer foundation starts a local server and connects the normal client through a versioned protocol. Co-op and dedicated hosting will extend that same boundary. Private campaign co-op comes first; persistent community worlds and higher populations follow measured results. Windows, Linux and macOS clients, supported headless hosting and versioned mod APIs are targets.

Read the [game pitch](docs/GAME_PITCH.md) and [feature roadmap](docs/FEATURE_ROADMAP.md) for the roleplaying promise, 47 feature families, current gaps and acceptance milestones. The local server controls one actor's movement and narrow door and inventory interactions. Take, Take All and Put require fresh private inspection, supported whole Generic/standalone Key behavior and explicitly known actor ownership. [Key-authorized doors and containers](docs/KEYS.md) check actual possession before approach and on arrival; container inspection and each transfer check again. Access preserves the key and lock flag. Key access requires an explicit authored support declaration because the historical converter discarded original script references. Original Bates locks and unknown actor inventory remain intact.

[Scripted item destruction](docs/ITEM_LIFECYCLE.md) adds transactional Destroy/RemoveItem hooks, stable saved tombstones and an owned workshop recycler. Source wine is verified through a bounded kernel witness; its normal acquisition/dialogue route remains unfinished.

[Original barter foundations](docs/BARTER.md) now implement verified pricing,
ordered whole-item transfers, draft-scoped gold settlement and reviewed native
grid insertion. Real Gold allocation, persistence and the bounded default-PC
[startup binding](docs/ORIGINAL_INITIALIZATION.md) are implemented. Broader
creation profiles and private merchant sessions remain under development.

Current schema 27 / rules v33 checkpoints store position, managed door poses, verified ownership, supported ground placement, authored quest status and consistent character progression, including inventory gaps and a key-opened door after the key is put away. They also include opted-in NPC poses/tasks, script state, RNG, logical timers, the original social party/reaction/flag ledger, an immutable opt-in `originalStartup` marker, the module calendar and the new original campaign ledger. Older schemas and rule versions reject; development-save migrations are not maintained. A fixed reachable-key chain constrains which locked-container contents can move. Complete character statistics, original NPC/campaign simulation and broader calendar agendas still need persistence. A fresh host starts at the development spawn until **Load checkpoint** is selected. Lock picking, keyrings, party key sharing, stacks, junk piles, decay and original item scripts remain unfinished. [Ground pickup and dropping](docs/GROUND_ITEMS.md) support the explicitly authored whole Generic pebble; the token, keepsake and key keep their prior rules. [Dialogue and quests](docs/DIALOGUE_QUESTS.md) cover the owned guide and bounded original Sogg slice. [Progression](docs/PROGRESSION.md) uses reviewed XP thresholds and level-up point awards. [Attribute purchases](docs/ATTRIBUTES.md) support declared character profiles; backgrounds, remaining equipment effects, other point purchases, remaining script operations, full rewards and co-op conversation remain ahead. Door poses switch directly to the committed frame; original opening animation, playable co-op and complete campaign saves remain ahead.

The owned neutral-human character now has [server-enforced carrying capacity](docs/WEIGHT.md). An empty Strength-8 actor can carry the 4,000-stone Workshop ballast; taking another stone rejects atomically. A Strength purchase raises capacity to 4,500. Private inventory shows weight and encumbrance; Take, Take All and Pickup enforce the limit, and checkpoints validate it against the saved build. Original encumbrance speed/fatigue effects remain ahead.

**Pause** and **Resume** control the local server, preserving movement midway
through a tile and freezing world artwork while keeping the interface responsive.
An idle paused session can save or load its checkpoint. Pause is a transient host
policy; it is not stored in the checkpoint, and future multiplayer pause rules
remain separate work.

The [reference-game oracle](docs/ORACLE.md) runs a separate local copy of the supplied original under Wine, captures evidence, compares matched screenshots and analyzes executable copies with Ghidra. It also documents conversion of a locally supplied manual into searchable HTML and Markdown. Tools, original content and generated evidence stay in ignored local storage.

## Game data

**The original game's assets are not included.** The bundled workshop needs no original game data. Running original content requires your own copy of Arcanum and locally converted data. This repository does not yet provide a complete, validated process that turns an installation of the original game into a playable OpenArcanum installation.

The `asset-db` directory retains authored TypeScript client GUI definitions; proprietary game archives, converted artwork, music, maps and other retail data are excluded from this source-only repository. The source license does not grant rights to the original game or its assets.

Put compatible converted data in **`local-data/`**, which is ignored by Git, or set `OPENARCANUM_DATA_PATH`. The current scene requires `archives/Bates Mansion Lev 2.zip`, `archives/Prototypes.zip`, `archives/Gfx.zip`, `archives/Gfx-tiles.zip`, GUI images/metadata, MES tables and `16086.json`. Original DAT files cannot be used directly. See [local data and scene controls](docs/DEVELOPMENT.md#local-data-and-optional-integrations) for details.

Historical converted maps lost roof cells and light artwork IDs. A [local recovery helper](docs/DEVELOPMENT.md#recover-roofs-and-static-light-metadata) restores those records from original extracted SEC files without changing the source archives. Recovered data remains private under `local-data/`.

The old converter also omitted container inventory lists and item parents.
[Inventory recovery notes](docs/INVENTORY_RECOVERY.md) document validated original
MOB ownership records, the local recovery tool, private inspection and the narrow
owned transfer/save scenario. Original equipment and complete inventory rules
remain unfinished.

[Private item names](docs/ITEM_DISPLAY.md) resolve permitted system descriptions
with identification-aware fallback. The owned token displays as **Workshop token**;
module-specific names, key names and complete examination remain unfinished.

## Repository layout

| Path | Purpose |
| --- | --- |
| `app/` | Ember application, components, templates and UI integration. |
| `ember-electron/` | Electron main/preload, local resource protocols and startup checks. |
| `@openarcanum/agate/` | Local AGate engine package: rendering, entities, resources and supporting systems. |
| `@openarcanum/asset-converter/` | Partial MES/dialogue-message, spell-metadata and rule-table conversion tools. |
| `@openarcanum/asset-db/scripts/` | Authored TypeScript client GUI definitions; builds into ignored `compiled-scripts/`. |
| `docs/` | Pitch, feature roadmap, reference workflow, development notes and history. |
| `scripts/oracle/` | Source-only local Wine/Ghidra bootstrap, reference harness and manual conversion. |
| `examples/inventory-workshop/` | Owned map, objects, generated artwork and deterministic module generator. |
| `examples/perception-workshop/` | Isolated owned wall/door vision and last-seen investigation scenario. |

The [ART reader, atlas importer and presentation work](docs/ART_IMPORT.md) adds palette-preserving binary decoding, bounded PNG export, declared palette selection, named eye-candy paths and metadata-driven presentation callbacks. Bulk asset migration and full effect/combat behavior remain unfinished.

[Original Critter artwork identities](docs/CRITTER_ARTWORK.md) now support ID-based imports and a guarded repair for 37 male Elf prototype descriptors. Requested art fields remain separate from normalized render fields; gameplay race, modder overrides and the original female Elf fallback are preserved.

[Opaque ART trailer preservation](docs/ART_TRAILERS.md) adds an explicit import option matching the original loader's declared-frame boundary. Extra bytes stay separately preserved and hashed; strict decoding remains the default.

[Original Monster artwork imports](docs/MONSTER_ARTWORK.md) now decode the separate species/armor fields and use private source-name and missing-art tables. The 184-prototype audit separates valid source identities from missing palettes and legacy elemental atlas gaps.

[Elemental artwork recovery](docs/ELEMENTAL_ARTWORK.md) supplies the missing canonical atlases, repairs four AirElemental weapon descriptors and explicitly reproduces the original palette-zero fallback. Sixteen prototype variants are checked through inherited Stand/Walk presentation.

The [original format/header audit](docs/ORIGINAL_FORMATS.md) documents all 40 supplied enums, object and artwork layouts, prototype identities, multiplayer declarations and confirmed converter/runtime gaps.

See [DEVELOPMENT](docs/DEVELOPMENT.md) for development instructions, [HISTORY](docs/HISTORY.md) for the project timeline, [CHANGELOG](CHANGELOG.md) for changes, and [AUTHORS](AUTHORS.md) for credits.

## Development

Use `npm run local -- <command>` for disk-backed scratch instead of the host's
RAM-backed `/tmp`, for example `npm run local -- npm run build` or
`npm run local -- npm test`. The ignored `local-tmp/` folder is separate from
Ember's build `tmp/`; see [temporary-file setup](docs/DEVELOPMENT.md#disk-backed-temporary-files).

Use **Node.js 24.11 or newer in the Node 24 LTS line** and npm 11 or newer. The root lockfile covers the application, AGate and converter npm workspaces; separate installs inside the packages are unnecessary.

```sh
npm ci
npm run typecheck   # strict production checks plus separate fixture checks
npm run build       # check types; build engine, UI, host, converter and GUI
npm start           # rebuild and open Electron
npm run start:workshop # rebuild and run the owned inventory example; no retail assets
npm run start:perception # rebuild and run the isolated owned perception scene
# Or, after building:
npm run start:built

npm test            # engine, converter and local protocol regression tests
npm run test:ui     # QUnit UI tests inside Electron; builds development UI
npm run build       # restore production UI after UI tests
npm run smoke       # hidden Electron startup check; needs a graphical display
npm run smoke:renderer # synthetic atlas/shader pixel checks in Electron/WebGL
npm run smoke:game -- --show # scene, movement, doors, checkpoint save/load, containers and native input
npm run smoke:game -- --show --game-lifecycle # also check session/reload lifecycle
npm run smoke:workshop -- --show --game-lifecycle # owned module, private item inspection and native input
# Or run every validation step in the right order:
npm run check
```

The current stack is TypeScript 7.0.2, Electron 44.7, Ember/Ember CLI 7.3, PixiJS 8.22 and Vite 8.3. Babel remains on version 7 to satisfy the Ember build plugins. The [TypeScript migration notes](docs/DEVELOPMENT.md#typescript) describe strict production checking, deliberately malformed test fixtures, generated runtime output and upstream exceptions. Exact versions are pinned in [package.json](package.json) and [package-lock.json](package-lock.json).

The authority bundle also runs directly in Node without Electron or a display:

```sh
node @openarcanum/agate/dist/authority.cjs --data-path ./local-data \
  --map-id 'Bates Mansion Lev 2' --port 0
```

This development host always binds to `127.0.0.1`; port `0` selects a free port. See [local authority commands and protocol](docs/DEVELOPMENT.md#local-authority-checkpoint) for private session credentials, headless checks and current limitations.

A fresh source checkout can launch the workshop with `npm run start:workshop`; its checkpoint lives in ignored `local-data/saves/inventory-workshop.json`. Normal `npm start` selects the original-content scene and shows its data requirements when assets are missing. Set `OPENARCANUM_DATA_PATH` or edit `config.json` for that scene. Runtime paths resolve against the project directory, and the included GUI scripts use their own configured path. Finding the expected files does not establish that their contents are valid or that the campaign is playable.

See [DEVELOPMENT](docs/DEVELOPMENT.md) for setup, tests, known gameplay gaps and Electron compatibility mode, and [DEPENDENCIES](docs/DEPENDENCIES.md) for the upgrade decisions and remaining upstream advisories. The optional historical YouTube integration reads environment credentials; see `.env.example`.

The next implementation gates are reproducible content/reference scenarios, completing and hardening the local authority milestone, and a complete inventory/dialogue/encounter/save/travel slice. Preserve the Bates rendering regression while adding game rules behind the server boundary.

## History and archival links

The project began with an Object Pascal / DirectDraw prototype in late 2008, followed by C++ / Qt / Lua / OpenGL work in 2009. Development resumed in 2017; the JavaScript rewrite was publicly described in January 2018. The [author's retrospective](https://forums.arcanumclub.org/topic/11952-the-openarcanum-continues-after-5-year-break/) documents the earlier stages and related ArcanumAlive projects.

### Articles and development posts

| Date | Article |
| --- | --- |
| 2010-10-14 | [A few interesting things — Free Gamer](https://freegamer.blogspot.com/2010/10/few-interesting-things.html?m=0): independent coverage of ArcanumAlive / OpenArcanum and its Linux port. |
| 2011-05-14 | [Arcanum Co-Op, Engine Conversions, and more! — GOG](https://www.gog.com/forum/arcanum_of_steamworks_and_magick_obscura/arcanum_co_op_engine_conversions_and_more/page1): contemporary community overview. |
| 2017-07-14 | [The OpenArcanum continues after 5 year break — Arcanum Club](https://forums.arcanumclub.org/topic/11952-the-openarcanum-continues-after-5-year-break/): author retrospective and return to development. |
| 2018-01-29 | [OpenArcanum Project - This year! — Terra-Arcanum](https://terra-arcanum.com/forums/threads/openarcanum-project-this-year.23213/): JavaScript rewrite announcement, updated February 4. |
| 2018-11-21 | [OpenArcanum - A new UI on the way — Arcanum Club](https://forums.arcanumclub.org/topic/12031-openarcanum-a-new-ui-on-the-way/): second UI iteration. |

### Historical demos

| Date / date basis | Video |
| --- | --- |
| 2009-06-12, title | [ArcanumAlive Preview - 12.6.2009](https://www.youtube.com/watch?v=40OmKwXGO28) |
| July 2009, author timeline | [MultiArcanum - Preview video 1](https://www.youtube.com/watch?v=HTpTD2GOHUM) — related multiplayer campaign work. |
| 2009-11-29, title | [OpenArcanum - Preview 29.11.2009](https://www.youtube.com/watch?v=Vw9Pwz13QjA) |
| August 2012, author timeline | [Arcanum Multiplayer - Testing new features of MatchMaker2](https://www.youtube.com/watch?v=p_jJqyIzcUA) — related multiplayer tooling. |
| 2018-02-02, YouTube metadata | [OpenArcanum - Web UI tech preview](https://www.youtube.com/watch?v=JR0XN1dRaoU) |
| 2018-11-14, YouTube metadata | [OpenArcanum - UI v2 Preview](https://www.youtube.com/watch?v=y4hRS9s3w1Q) |

The early video links and titles come from the author's retrospective; their upload dates were not independently verified. The 2018 titles, dates and ArcanumAlive uploader name were verified through indexed YouTube metadata. Playback was not checked during the October 2026 documentation review.

### Archival fundraising and websites

The following pages are historical references, not a current fundraising announcement:

- [FundRazr: OpenArcanum - A steampunk RPG game revival](https://fundrazr.com/campaigns/21KG59), credited to Libor Gabriel Max, with a [February 12, 2018 development update](https://fundrazr.com/stories/aDCXb8).
- [Gabriel Max's OpenArcanum Patreon page](https://www.patreon.com/gabriel_max/about), historically linked as [patreon.com/libor_max](https://www.patreon.com/libor_max).
- An Indiegogo campaign was linked in the [January 2018 announcement](https://terra-arcanum.com/forums/threads/openarcanum-project-this-year.23213/); its full destination has not been recovered.
- [ArcanumAlive website](http://arcanum.game-alive.com/), [original development forum](http://arcanum.game-alive.com/forums/viewforum.php?f=19), [Facebook page](https://www.facebook.com/ArcanumAlive/) and related [restoration of Sierra's Arcanum website](http://arcanum1.game-alive.com/).

Some historical pages may require a browser challenge or be inaccessible. Old feature targets and delivery estimates describe their time of publication.

## License and credits

Project-authored source is available under the **GNU General Public License, version 3 or any later version** (`GPL-3.0-or-later`); see [LICENSE](LICENSE). Third-party components retain their own licenses and notices; see [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md).

OpenArcanum was created by Gabriel Max, historically posting as Crypton within ArcanumAlive. Additional contributors and upstream acknowledgments are listed in [AUTHORS](AUTHORS.md). *Arcanum: Of Steamworks and Magick Obscura* and its original content belong to their respective owners.
