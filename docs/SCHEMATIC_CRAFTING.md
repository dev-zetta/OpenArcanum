# Original schematic crafting

Current development saves use world82, resource schema2 and rules166 (protocol47).
Manual expertise now comes from the resource owner's canonical effect list;
see [effect ownership](re/ORIGINAL_EFFECT_MUTATION.md). Earlier verification
sections below record the identities used for those historical runs. Their
old checkpoints are not current restore inputs.

The seven-row MES parser, byte-backed catalog loader and authoritative server
crafting path are implemented. The first original recipe, Healing Salve, is
verified with genuine game data through owner-private network commands. Invigorator
is also verified through found-recipe learning, original manual expertise and
crafting. Found
schematic learning and a client crafting pane are implemented. Catalog conversion
coverage is broader than witnessed crafting coverage; the whole crafting system
and campaign remain in development.

## Catalog

Original `rules/schematic.mes` contains 126 records: 56 learned recipes, 62
found recipes and eight category titles. Each record stores a name text line,
description text line, interface ART number, first component alternatives,
second component alternatives, product alternatives and product count.

The component and product IDs are original basic prototype IDs. They are not
serialized PRO IDs, quantities or runtime allocation handles. Each component
and product field accepts one to three space-separated alternatives. Missing
alternatives repeat the last supplied ID. Malformed/overflow input is rejected
instead of reproducing the original parser's unsafe recovery paths.

Recipes 2450, 3250, 3260, 4450 and 5090 use differing variants. The old converted
`Schematic.json` loses alternatives and must not become the authoritative
crafting catalog. The new loader reads the raw MES bytes, verifies their declared
hashes and retains separate name and description references.

Learned recipe identity is `1990 + 200 * discipline + 10 * degree`. Availability
comes from the actual character's learned degrees or found-schematic list,
not the localized recipe label. Found knowledge belongs to the character.

The source declaration `rules/OriginalSchematics.json` now uses version 2. In
addition to `sources.rules` and `sources.text`, it requires `products`: one
`{basicPrototypeId, source: {sourceEntry, path, sha256}}` reference for each unique
variant-zero found product. Original `proto/NNNNNN - Type.pro` bytes provide the
native `ITEM_DISCIPLINE`; the serialized prototype ID must equal the basic ID
plus 20. All 62 found recipes are covered by 61 unique product sources, across
eight disciplines. These are metadata-only inputs: they grant no live item
allocation, creation or transfer authority. This removes the earlier temporary
category-zero fallback for unsupported recipes. References are captured before
any asynchronous reader runs; changed hashes, missing/duplicate sources,
accessors and mismatched prototype identities are refused.

## Original execution semantics

These findings were checked against the local original executable in Ghidra:

- `0056DBD0` reads the seven fields; `0056DD20` parses and pads alternatives.
- `004B0320` derives learned recipe IDs. `0056DB00` derives category identity.
- `0056E190` checks expertise against the selected component prototypes, using
  each component's discipline and negated magic/tech complexity. A missing
  component uses variant zero for its displayed requirement. Insufficient
  expertise takes precedence over missing materials in the readiness result.
- `00462540`, with mask 7, searches the actual inventory order. It skips worn
  slots 1000–1008, destroyed item art and changed descriptions, and compares
  actual prototype handles. It prefers the first ordinary match; the last
  match in hotkey slots 2000–2009 is a fallback.
- `0056E720` selects both components before consumption. A nonzero first
  component variant chooses the product; otherwise the second variant does.
  Each output is created separately and passed through ordinary item transfer.
- An ammunition component consumes one round using `AMMO_TYPE` (field `0x8f`)
  and its explicitly selected pile handle. `AMMO_QUANTITY` (`0x8e`) is not the
  type argument. The call's assembly and `004658E0` confirm this distinction.
- `004B0120` appends newly found schematic knowledge before requesting item
  destruction. An already-known schematic is retained. A destruction-script
  veto can also retain a newly learned schematic item.

Native crafting ignores an ordinary transfer refusal: an output can remain
on the ground when inventory has no room. The modern authoritative transaction
must preserve that outcome while rolling back faults such as an unsupported
operation or failed output creation. Inventory, knowledge and script effects
must commit together.

## Verification and remaining integration

On 2026-11-14 the full original catalog and all referenced name/description
lines loaded successfully. Ten owned-data tests cover record conversion,
malformed fields, all 56 learned identities, inventory ordering, all nine
variant combinations, expertise priority, effect ordering, separate outputs,
explicit ammunition selection and synchronous/bounded execution. The production
build passes with TS7, including the new modules and test source.

The genuine Source-world checks learn Herbology, pick up original ingredients
10061 and 10062, and craft recipe 2000 into five separately allocated 10059
salves. They verify component requirements 10/6 despite the product's higher
complexity, ingredient destruction, unchanged character points/expertise,
owner-only recipe access, and rejection of paused, stale or unlearned intents.
All 54 checkpoint sections agree after late-fault undo and committed undo.
The result survives same-server and fresh-server restore; the fresh server can
pick up more ingredients and craft another batch. Checkpoint schema is 79,
authority protocol 47 and rules revision 156. Older checkpoints are rejected
through the rules and content identities; the existing knowledge checkpoint
section remains schema 79.

`AuthorityClient.schematics(actorId)` reads known recipes. Its
`craft(actorId, schematicId, expectedRevision)` method sends only the recipe
intention and current script epoch. Components, output IDs, product count and
location are selected by the server. Stale checks precede dialogue effects.

The private response is prepared while the transaction still owns undo. A
Source registration reserves ordinary spell, pose and modifier reads until
publication. The inventory projection therefore joins the exact applied
registration through those genuine owners. Tests require application first,
reject a different generation and checkpoint restoration as substitute roles,
and confirm ordinary reads remain quarantined. Projected use targets and combat
mode must match a fresh inventory read after publication. The current focused engine, client, network, desktop and persistence regression
selection passes 237 tests. The native Electron UI suite passes all 190 tests,
with no reported runtime errors or failed requests. Three new UI tests exercise
grouping, component/expertise display, pending Combine, paused refresh, stale
readiness and the owner-targeted Learn action. These UI tests use owned replica
fixtures; the original-data server scenes qualify native ownership separately.

Private evidence is retained in `local-data/test-results/` with prefix
`2026-11-14-schematic-crafting-`; Ghidra exports are under
`local-data/research/2026-11-14-schematic-crafting/`. These artifacts and retail
MES data stay ignored and are not redistributable examples.

## Found schematic reading and client state

A held native Written subtype 5 exposes the owner-private
`original-schematic-use-v1` capability. Its Learn button targets the owner.
The server runs the current physical Use1 attachment, checks its realtime AP4
owner even on SkipDefault, and uses the current transactional Written start
value. Newly learned knowledge is appended before Destroy2. Already-known
schematics are retained; a Destroy2 veto retains the item while keeping the
new knowledge. The original source component stays immutable.

Genuine Source scenes verify original basic 14073 / serialized 14093 and found
recipe 4000: public pickup and Use, consumption, duplicate retention, late-fault
and committed undo of all 54 checkpoint sections, same-server restore and fresh
server restore. Owned scripts attached to genuine empty slots additionally
verify Use1 veto, Destroy2 veto and a same-draft start change to recipe 5210.
That changed recipe correctly appears under Smithy, while 4000 belongs to
Herbology. This is not evidence of recovering their placed campaign MOBs.

`ClientEngine.refreshSchematics()` loads a bounded detached private view;
`craftSchematic(id)` submits one intention. The pane groups known recipes by
discipline and shows required components, expertise, output count and reasons
for disabled Combine. Reads work while paused. Inventory/expertise mutations
invalidate readiness; map, script epoch or player-allocation changes cancel
pending work. Successful private ACKs settle inventory and recipe readiness
without predicted consumption. Lost or malformed ACKs trigger one set of
read-only recovery requests, never another Combine or Learn command. Teardown
cancels pending work and releases the session context.

Private evidence for this integration has prefix
`2026-11-14-schematic-interface-` in `local-data/test-results/`. Retail source
bytes and generated fixture worlds remain ignored.

Remaining work includes original crafting artwork/feedback and a Wine UI
comparison, plus further original recipes, variants and ammunition ingredients in genuine
Source scenes. Party-member expertise and the original secondary crafting
actor need their own authoritative bindings. The current Source fixture cannot
create every recipe's item families. A native Electron session now separately verifies the complete original-data
pickup/Learn/Combine flow described below. Broader campaign coverage remains
open.

## Native original-data UI witness

The original-data scene now runs through native mouse/keyboard input in one
Electron renderer and one real local authority process. A genuine server-built
checkpoint places two basic 14073 schematic items and original 10061/10062
ingredients at the actual Source PC location. Public Load validates that
checkpoint; the acceptance harness does not write inventory, knowledge,
Character Points, Native words, sprite frames or clocks.

The run verifies visible original ground textures and registered replica
occupancy, four public pickups, learning found recipe 4000, retaining its
already-known duplicate, buying Herbology for one Character Point, and combining
recipe 2000 into five distinct usable salves. Both ingredients disappear from
inventory. Native Save/Load retains the same private inventory identities,
learned degree, found knowledge and missing-component readiness. The existing
54 checkpoint sections remain in schema 79; protocol and rules remain 47/156.

Visual inspection exposed recipes inheriting the inventory's horizontal item
row styling. Recipes now use vertical text flow, wrap descriptions and
requirements in the narrow pane, and have geometry assertions in both the
component suite and native witness. The 190-case Electron component suite
passes after this layout change.

The smoke entry is `--smoke-source-schematics`, with the existing explicit
`--source-pc-walk`, passive `--source-native-combat=SOURCE_ACTOR`, `--show`, and
`--schematics-smoke-packet=/absolute/private-packet.json` options. The private
packet names the exact data path, script manifest and map, four original birth
identities, and a size/hash-pinned genuine checkpoint. Its isolated destination
uses exclusive creation and never replaces the normal user checkpoint. The
server's ordinary checkpoint validation remains authoritative.

On this host, a minimal Electron 44 canvas also stalls its animation callbacks
without capture. An upstream [Wayland frame-throttling report](https://github.com/electron/electron/issues/53814)
describes related behavior; this is supporting context rather than proof of an
identical cause. The native witness uses a smoke-only host lease for video-only
capture of its own main WebContents, which restores real browser frame delivery.
Other surfaces, audio, camera and microphone requests remain denied. Capture
tracks are explicitly stopped and the lease is revoked on success or failure.
Ordinary startup keeps its existing rendering behavior. Frame delivery without
capture remains a platform qualification gap, and this witness does not claim
uncaptured performance or original-game crafting artwork/pixel parity.

Durable evidence uses prefix `2026-11-14-schematic-scene-` under
`local-data/test-results/`, including the native screenshot and original-data
seed provenance. Source data and checkpoints remain private and ignored.

## Full inventories and ingredient scripts

Four additional genuine Source-world scenarios verify the original crafting
effect order and checkpoint continuation. The full-grid scene inserts 110
original one-cell Food items through native creation and transfer, until the
actual grid returns rejection code 2. Crafting Healing Salve then consumes its
two ingredients, inserts four separate products and leaves the fifth on the
ground at the actual PC location. All five identities and placements survive
public Load, with all 54 saved sections matching on the same server and on a
fresh server. A fresh server can free one cell through Drop and recover the
overflow product with public controls. Ordinary native Drop gathers loose items
into a basic 3023 / serialized 3043 junk pile here, so recovery correctly uses
Inspect/Take from that actual holder. All five salves end up in inventory.

The original `0056E720` caller ignores ordinary ingredient destruction and
product transfer decisions. Owned Destroy2 hooks installed on genuine empty
ingredient slots therefore retain the ingredients while their counter changes
and five new products commit. A fault in the second hook instead rolls back all
54 checkpoint sections, including the first hook's pending counter change. A
subsequent permitted craft and public Load succeed. These are owned test hooks
on real allocations, rather than a claim about placed campaign scripts.

The large checkpoint exposed a transport failure: synchronous validation and
application outlasted the original connection heartbeat and ordinary request
deadline. Save/Load now have a bounded 120-second acknowledgement deadline and
the server supplies a matching 120-second heartbeat grace. Other intentions
retain their 10-second deadline. Disconnect still cancels pending work without
replaying a command. These are separate transport settings, consistent with the
[Socket.IO heartbeat option](https://socket.io/docs/v4/server-options/#pingtimeout).

Source checks also avoid deep-copying untouched template components and reuse
key lists only for frozen expected shapes. Every current allocation, prototype
field and complete universe scan is still validated. Regression tests warm the
checks, then mutate instance/prototype values or add serialized fields; those
mutations remain refused. The larger restore still takes roughly a minute on
this host. It remains synchronous; cooperative or background preparation and
broader multiplayer loading performance need further work.

Private receipts use prefix `2026-11-14-schematic-effects-` under
`local-data/test-results/`. The saved retail checkpoint and CPU profile remain
private. The native UI witness above is separate from these server scenarios.
The focused client, item-birth and four-type ammunition-birth regressions pass
100 tests, alongside the four named Source scenarios.

## Importing additional recipe items

`npm run import:schematic-items -- --base-data CONVERTED_WORLD --prototypes ORIGINAL_GAME/data/proto --archive ASSET_ZIP --schematics 4000 --output PRIVATE_OVERLAY`

The importer accepts up to 32 learned/found recipe IDs and preserves all existing
stock and creation bindings. It reads the world's hash-pinned schematic MES,
resolves every component/product alternative, and imports missing Food, Generic
or Written prototypes from installed loose PRO files. The asset ZIP supplies raw
ART; the local `unpacked_data.zip` contains no PRO files. Other item families
still require their own runtime implementations and are refused.

Raw PRO bytes, complete parsed facts, native script slots, original ART and
generated PNG atlases are checked through the normal server catalog loader.
Existing merchant buy sources are revalidated and their item-catalog binding is
updated. If the world declares object lights, its existing raw owners and
artwork are retained and exact PRO light templates are added for the requested
items, using an existing world-map binding. The light loader independently
checks the resulting source catalog. These are offline source declarations;
live creation still passes ordinary allocation, ownership and light checks.

Output is a separate overlay for a copy of the base world. Identical imports
leave output unchanged; changed input or edited output produces a separate
candidate and comparison report. Builds do not import or replace content.
Source files are bounded regular files, checked again before publication.
The report pins every output and selected raw supplier; the ZIP is checked for
filesystem stability and selected-member hashes, rather than a full ZIP hash.

The private original-data development world is
`local-data/worlds/arcanum-native-schematics-2026-11-14-v4`. Its creation catalog
contains 52 templates, up from 50, with original Heal Accelerator (basic 10079,
serialized 10099) and Invigorator (basic 10114, serialized 10134). Existing
artwork remains byte-identical; the two inventory icons have new atlases.
This explicit data profile supplies the original crafting content. Default
startup is not a substitute for selecting that prepared world and its script
manifest.

After building, the prepared local Source profile can be selected explicitly:

```sh
node scripts/with-local-tmp.mts env \
  OPENARCANUM_DATA_PATH=local-data/worlds/arcanum-native-schematics-2026-11-14-v4 \
  OPENARCANUM_SCRIPT_MANIFEST=local-data/scripts/arcanum/dist/manifest.json \
  OPENARCANUM_DEVELOPMENT_MAP=Arcanum1-024-fixed \
  npm run start:built -- --source-pc-walk --show \
  --source-native-combat=Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json
```

The server scenario also passes with this normal 2,399-script manifest. The
world's copied older script manifest is not selected by this command. The
scenario creates original items through the native factory for bounded testing;
it does not establish a playable campaign route to acquire those items.

The opt-in `authority-source-invigorator.test.cts` uses a genuine Source Pc16086
and real local network commands. It publicly learns found recipe 4000 from
Written 14093, buys one Herbology degree, picks up the original components, and
invokes eight original technical-manual Insert21 hooks. Expertise increases
from 10 to 74, meeting component requirements 40 and 70. Crafting consumes one
Fatigue Restorer (basic 10060) and one Heal Accelerator, creates three distinct
Invigorators, and leaves Character Points and expertise unchanged.
Same-server and fresh-server public Load preserve all 54 checkpoint sections.
The fresh server retains expertise 74 and recipe knowledge, then crafts another
batch for six products. Separate late-fault and committed-undo checks restore
all 54 sections before a subsequent successful craft. Seven owned importer
tests cover source preservation, merchant/light bindings, unchanged reimports,
edited-output candidates and invalid supplier rejection.

Private evidence has prefix `2026-11-14-schematic-import-` under
`local-data/test-results/`. These original-data tests establish server behavior;
they do not extend the earlier native renderer witness. Product Use currently
has no supported profile for Invigorator's original item spell 189. Consumption
effects, campaign ingredient acquisition, other recipes/families and visual
parity remain open.

The recovered timed Invigorator program, its checked decoder and the remaining
live integration gates are described in
[Timed original item spells](re/ORIGINAL_TIMED_ITEM_SPELLS.md).
