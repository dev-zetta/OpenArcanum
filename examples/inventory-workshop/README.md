# Inventory workshop

The recycler at **[6,7]** demonstrates [scripted item destruction](../../docs/ITEM_LIFECYCLE.md).
Pick up the nearby workshop pebble, then Use the station. Its
[editable TypeScript](scripts/recycler.ts) searches the player's inventory by
NAME, consumes the item transactionally and sends a private message. Save before
using it to try restoring the same item identity from an earlier checkpoint.
Using the station while the pebble is on the floor leaves it in place.

A small owned test module for OpenArcanum. Its map, character, guide, crates, doors and
artwork are authored by the deterministic [generator](generate.cts), using only
Node built-ins. No original game data, artwork or installation is required.
The module and its generator use the repository's GPL-3.0-or-later license.

Hover the scenery at **[4,6]**, then open **Townmap** to see the authored
`Workshop <marker> & note` entry. It exercises the original MarksTownmap path,
including private note text, source-position projection and the quest-note
Interface icon. Repeated hovers keep one note. Save before hovering and load
that checkpoint to remove it again. The map and all eight note icons are owned
fixtures; see [the source-backed note profile](../../docs/re/ORIGINAL_TOWNMAP_NOTES.md).

The generic items display as **Workshop token**, **Workshop keepsake** and
**Workshop pebble**. Their owned prototypes supply `Base.descIndex` values
`9003`, `9006` and `9007` and explicit
`Item.magicTechComplexity: 0`; the generated `data/mes/Description.json` supplies
those names. The authority resolves names using the original identification gate:
nonpositive complexity or an explicit `Identified` flag permits the actual
description; otherwise it uses only the unknown description. Missing or invalid
text uses a safe item-type label. This adds private labels, with no identify
action or new examination statistics. See [Item display](../../docs/ITEM_DISPLAY.md)
for the system-table boundary and fallback rules. Container and actor rows
remain private; the pebble is publicly named only while visible on the floor.

Hover the box at `(6, 4)` to open its private
[selected-detail panel](../../docs/re/ORIGINAL_SELECTED_DETAILS.md). The normal
generator supplies whole owned intgame and Interface MES files, twelve authored
ART icons and matching indexed PNGs through the optional paired detail rules.
The box's current fields are `points: 100`, `adjustment: 0`, `damage: 20`, so the
panel displays **HP: 80/100**, the owned **Unlocked** status and source-selected
icon `435` with a `32x32` crop. Its NeverLocked flag avoids a calendar read.
The door has explicit current family-3 Door ART identity and native HP fields;
the recycler has explicit HP without changing its Use script. Missing reached
services remain unavailable rather than receiving guessed values. These details
are owner-only, clear off-pointer and do not alter the object's world artwork.
The native hover witness verifies the decoded visible icon, status/HP text,
off-pointer clearing, observer privacy and unchanged scene/object/sprite/texture
identities. See its [verification scope](../../docs/re/ORIGINAL_SELECTED_DETAILS.md#verification),
including the interrupted parent supervisor. The complete native selected UI,
Item/Critter details and requirement/AP preview remain unfinished.

The character starts at `(4, 4)`. The crate at `(6, 4)` contains one generic
workshop token. Its sparse owner-list slot is `3`; its item UI location is `7`.
Those numbers intentionally differ. The unlocked door at `(8, 4)` supplies a
position/door checkpoint witness alongside the token's ownership. Floor tiles
occupy `(1, 1)` through `(12, 10)`; the rest of the sector is void.
The separate crate at `(3, 7)` holds a standalone key in owner-list slot `3`.
The key has ID `7001` and item UI location `0`; it matches the locked door at
`(10, 6)` and the locked crate at `(6, 8)`. That third crate holds the keepsake
in owner-list slot `3`, with item UI location `0`. The actor still starts with
an explicitly empty inventory. Loose pebbles at `(4, 7)` and `(5, 7)` supply the
ground-item witness, with no owner, owner-list slot or inventory flag initially.
The stationary Workshop guide at `(9, 8)` offers the quest **A closer look**.
A separate teal Workshop patroller starts at `(8, 10)` and opts into the authored
`workshop:patroller` profile in `data/rules/AiProfiles.json`. Its home is `(12, 10)`;
its patrol visits `(11, 10)`, `(11, 9)`, `(12, 9)` and `(12, 10)`. The authoritative
Utility selector chooses return-to-post or patrol; small execution trees retain
movement and waypoint waits. The guide remains stationary and keeps its existing
conversation and script behavior. The patroller has distinct owned Stand/Walk
artwork and no combat or original-game AI compatibility claim.

The same patroller is now an explicitly authored companion owned by actor `0`;
it still starts in patrol mode. Approach within its command range and use the
companion controls to issue **Follow**, **Wait** or **Patrol**. Follow chooses
reachable free spacing tiles near the owner. Wait cancels movement and holds the
committed tile; Patrol resumes the post/waypoint routine. Orders and the wait
position survive save/load independently of the current task. Off/script and
dialogue gates suspend execution while retaining the order. The owner receives
the private companion view; observers receive ordinary NPC poses only.
This pre-owned example does not implement recruitment, Charisma/alignment
restrictions, full parties, follower equipment, combat orders or original
follower fidelity. Companion integration passes automated and native Linux checks.
The independent crate at `(11, 2)` holds **Workshop ballast**, a 4,000-stone
whole Generic item with its own procedural floor artwork. It leaves all existing
crate contents and quest paths unchanged.

The armory at `(2, 3)` contains **Workshop sword**, **Workshop axe**, **Workshop leather armor** and **Workshop shield**. Take them and use the inventory's **Equip** controls. The equipment panel shows nine original slots, worn armor class and the Strength penalty of the selected weapon. A fixed two-handed axe and shield cannot be worn together. Low Strength allows equipping the axe and adds the original attack penalty; purchases reduce that penalty. **Draw weapons** / **Stow weapons** updates the character's Stand/Walk artwork. Unequip before storing an item. Loadout, stance and conserved ownership survive checkpoints. See [equipment](../../docs/EQUIPMENT.md).

The separate scripted door at `(11, 5)` loads editable TypeScript from
[`scripts/door.ts`](scripts/door.ts). Its first Use hides the guide and refuses
the normal door action. A private client script displays the refusal, followed
by an idle timer message. The second Use restores the guide and opens the door.
Checkpoints preserve the counter, custom data, shared state and guide visibility.
See [Scripting](../../docs/SCRIPTING.md) for editing and rebuilding both modules.

```sh
node examples/inventory-workshop/generate.cts
OPENARCANUM_MODULE=inventory-workshop npm start
```

Inspect the crate through native map input or the Containers panel. The server
chooses the approach and returns the token privately. Select **Take** to move the
whole Generic item into the private actor inventory. The same item moves from
crate owner-list slot `3` to the actor's lowest unused slot `0`. Select **Put** on
the actor's item to place it in the selected freshly inspected crate, then
**Take** to retake it. Both directions use the destination's lowest unused slot:
crate `3` → actor `0` → crate `0` → actor `0`. The stable ID and item UI location
`7` stay unchanged, and there is still one token. Transfers require a fresh
inspection and verified actor inventory. Stale or repeated requests cannot grant
another copy. The engine also permits Put into another known container that was
eligible in the fixed initial ownership universe and remains accessible,
followed by retaking from that destination. Reviewed locked sources can enter
that universe through attainable matching keys; actual access still requires a
currently held key.

**Take All** takes the crate's entire nonempty contents in one transaction. It
requires the same fresh inspection, known actor inventory, range, lock, pause and
busy checks as Take. Every item must be a supported whole Generic or standalone
Key instance; Key transfer requires an actor without a keyring. One
unsupported item or insufficient owner-list capacity rejects the entire batch.
The server chooses items in sparse slot/ID order and fills the actor's lowest
free slots, including holes. It creates no items and never skips or partially
takes contents. Item IDs and contents remain private to the requesting owner.
The first three crates supply token, key and locked-keepsake loops; temporary core/socket
fixtures exercise multi-item batches, mixed unsupported contents and rollback.

The owner's inventory now displays supported carried weight, capacity and the
encumbrance band in stone. An empty Strength-8 actor can take the ballast at
exactly its 4,000-stone capacity. Taking the one-stone token afterward rejects
without a partial transfer. Buy Strength 9 for one CP and the new 4,500-stone
capacity permits that token. Put the ballast back, or Drop it and Pickup again,
to exercise capacity release and rechecking. Take All checks the entire batch
before changing any ownership. See [Carrying capacity](../../docs/WEIGHT.md)
for supported weights, evidence and exclusions. The encumbrance band does not
yet slow movement or cause fatigue.

Inspect the key crate, then **Take** its **Key** or choose **Take All**. Use the
locked door through native input or the Doors panel. The request names only the
door; the authority resolves a verified possessed matching key before approach
and again on arrival. Opening does not consume the key or clear `Locked`.
An already open supported door can be closed without the key. Put the key into
an eligible freshly inspected crate and retake it to repeat the loop.

With the key held, inspect the locked crate at `(6, 8)` and **Take** or
**Take All** its keepsake. **Put** it back and retake it through the same private
transfer controls. The lock flag and key remain unchanged. Put the key into an
unlocked crate: later use, inspection and transfer requests to the locked crate
reject until a matching key is held again. Access is checked before approach,
on arrival and for every private inspection or transfer; a previous inspection
does not grant permanent access. An authorized Put can place the sole key into
the locked crate itself, leaving it inaccessible without another matching key.

The authored locked door and crate opt in through `Portal.keyUseSupported: true`
and `Container.keyUseSupported: true`, respectively. Their lock fields are
`Portal.keyID` and `Container.keyId`. The old converter discarded script
attachments, so imported targets cannot acquire key support from missing
metadata. Matching rejects ID `0`, treats ID `1` on
either side as a master match, and otherwise requires equality. Keys retain
their immutable positive IDs and the conservative **Key** label. See
[Matching keys](../../docs/KEYS.md) for the boundary; keyrings, party sharing,
lock picking and original scripts remain unfinished.

Use the **Workshop pebble** to approach it, then choose **Pickup**. The same
instance enters the actor's lowest unused owner-list slot and disappears from
public ground state. Its **Drop** action places it at the actor's current tile;
pick it up again to repeat the loop. The two pebbles and the initially held
ballast are explicitly declared in `data/rules/GroundOrder.json`; supported floor
items can share one tile and retain insertion order.
Drop both on the character's tile, pick up the first and redrop it to put it
behind the other. Save/load preserves that order. Stale or repeated requests
cannot create copies. This is an owned module declaration, with no native
ground-query or bootstrap grant. The pebbles use
`Item.groundTransferSupported: true` and owned Item artwork. The token, keepsake
and Key retain their existing rules and cannot be dropped. The actor's inventory
UI location remains unchanged as development metadata. Junk piles, decay,
throwing and original pickup/drop scripts are unfinished.
See [Ground items](../../docs/GROUND_ITEMS.md).

Talk to the **Workshop guide** and select **I will find the pebble** to accept
**A closer look**, or **Not now** to leave without accepting. Reopening an active
conversation gives a reminder. Pick up the pebble and return while holding it:
**Here is the workshop pebble** is available only for the verified item in the
actor's current inventory. Selecting it completes the quest and its private
journal entry. The pebble remains yours. Completion grants **2,100 XP** once,
raising the owned actor from level 1 / 0 XP / 5 unspent CP to
level 2 / 2,100 XP / 6 unspent CP if the starting points were not spent. Declining, accepting, reopening dialogue and
repeated completion do not award XP. The private character panel displays
committed experience, level, banked points and the next cumulative threshold.
There are no item rewards.
A pebble on the ground or in a crate does not qualify, and stale replies cannot
bypass the server's condition. After completion the guide thanks you and offers
a closing reply.

The generated `rules/Conversations.json` describes this bounded three-stage
conversation and journal. Only the guide's explicit
`Npc.conversationSupported: true` and matching `Npc.conversationId` opt into it.
The guide has distinct ochre Stand artwork and no active AI schedule or accessible
inventory. Dialogue and journal state are private; public target descriptors
carry only the guide's label and location. This adds no original DLG or script
interpreter. The actor explicitly opts into its separate progression ledger via
`Critter.progressionSupported: true` and fixed `rules/Progression.json`; the
quest declares `rewardExperience: 2100`. Original Bates character fields do not
opt into this authored policy. See [Owned dialogue and quests](../../docs/DIALOGUE_QUESTS.md)
and [Character progression](../../docs/PROGRESSION.md).

The version-2 progression document selects the explicit **neutral-human**
profile, with all eight attributes initially 8. Each permanent **+1** costs one
CP and is capped at 20. Spend the five starting points, complete the guide quest
to gain one more, then make a sixth purchase. The private panel shows committed
attributes and ten derived previews. For example, Strength 8 → 9 changes the
neutral level-1 HP preview 30 → 32, carry capacity 4,000 → 4,500 stone and damage
bonus −1 → 0. Ten stone is one pound in the manual's glossary. Carry capacity
now limits supported incoming item weight; the remaining previews do not change
the current movement clock or combat.
There is no refund/respec, race/effect implementation or legacy stat mirror.
See [Attribute purchases](../../docs/ATTRIBUTES.md).

**Save checkpoint** stores actor position, managed doors and supported item
ownership, including the pebble's floor/held state and ground location, plus the
owned quest journal, XP/level/unspent CP and purchased attributes/history. Save
before pickup and load after taking to restore it to the floor; save while held
and load after dropping to restore actor ownership. Save before taking, take the
token, then load to restore it to the crate's original slot `3`; save after taking
to restore it to the actor instead.
Save after putting back to restore the crate's new slot `0`. The server validates
the known owners, complete item set, counts, reciprocal parent links and supported
sparse slots before applying a load. Legitimate holes left by transfers are
preserved. Movement, local pause and checkpoints use the same authority as
the retail-data scene. Original Bates locks and its unknown actor inventory are
unchanged.
After opening the key door, a checkpoint can also restore its open state with
the key put away. Validation uses the fixed verified attainable key universe;
opening a closed door still requires current possession. The same checkpoint
can restore the keepsake's supported ownership with the key put away; the locked
crate remains locked and inaccessible. The initial attainable-source closure
cannot bootstrap a key behind its own lock or a disconnected key cycle.
Active and completed quest states, purchased attributes and their exact earned
progression also
survive load and fresh-host restore;
transient conversations close and must be reopened. Completed status does not
require continuing to hold the pebble afterward. Loading the earlier active
quest restores its earlier progression too, so completion can award once in
that restored state. The checkpoint replays ordered purchases and quest rewards,
including available points and cap behavior, before restoring any state.
Inconsistent quest/character values or a purchase before its points were earned
reject the whole load.

This narrow slice does not implement equipment, stacks, original weight effects,
keyrings, retail ground transfers, barter, complete character creation or
unrestricted transfers. XP saturates at 1,300,000 / level 50 as an explicit development
policy; banked CP is bounded at 56. Original cap-edge behavior is unverified. It does not
complete the M2 roleplaying slice or supply complete campaign saving.

`module.json` is fixed metadata for this example, rather than a general mod
loader or a source of executable rules. `Map.json` declares the validated start
location. The historical actor filename `16086.json` remains an engine adapter;
its actual owned prototype is `900001`, with an explicitly empty inventory.

The generated files include readable JSON and PNG files alongside three
deterministic ZIP catalogs. Existing asset enumeration uses these catalogs;
loose files take precedence when loading their contents. Regenerate all outputs
after editing the generator so the catalogs and manifest stay consistent.
Critter and object metadata selects real PNG sprite sheets through
`imageExtension: "png"`; tile frame keys retain the legacy `Sprite.gif` key
convention while referring to frames in the actual `tiles.png` atlas.

Module-specific runtime saves and reports belong under ignored `local-data/`,
outside this checked-in example. Neither the example source nor generated
archives should change when a session is played. The default manual slot is
`local-data/saves/inventory-workshop.json`. Current checkpoints use schema 44
and rules v61; only this current contract is accepted. The local host/client use
protocol 13. Startup does not auto-load the manual slot. Object-description and
selected-detail catalogs contribute to authority content identity, so installing
or changing them makes earlier-content checkpoints incompatible. Transient
hover panels are not saved. This is not complete original-game take-all
behavior for retail loot, corpses, equipment or the full original weight rules.

Use **Pile builder** at `[2,9]` to create an empty pile at `[3,9]`. Save before
using it, then load and repeat to replay the same retained instance. Its editable
TypeScript calls `ctx.game.createContainer`; the shared flag, Container owner and
rendered replica follow the same checkpoint. The source helper authors complete
PRO/MES/ART/SEC inputs and uses the same indexed pixels for the displayed PNG.
This example demonstrates creation and rendering. Native retail drop/collapse,
decay and a pile inventory UI remain unfinished.
