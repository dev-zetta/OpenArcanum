# Independent Source NPC bodies and facing

Initial NPCs can own canonical body words and rotation independently of a
Native combat opponent, movement profile or recurring AI agenda. The existing
ActorAnimation owner retains per-actor allocation leases and uses the common
animation scheduler. Sogg's follower queue can share that scheduler; its actual
AI continues to own Sogg's presentation. A body registration provides the
animation owner. Each optional damage enrollment is declared separately.

Opt in through private module content:

```json
{
  "format": "openarcanum-original-npc-bodies",
  "version": 1,
  "actorIds": ["<complete original NPC source path>"]
}
```

Store this in `rules/OriginalNpcBodies.json`. It accepts one to128 distinct,
actual initial NPCs in the selected standalone Source PC world. Native combat
and NPC movement/run profiles remain separate admissions. Declare every body's
standing artwork in `rules/OriginalNpcRotation.json`; optionally provide its
full clips through `rules/OriginalNpcCombatArt.json`. Original MOB/PRO identities,
original ART, palette, all eight atlas directions and converted metadata must
match. The existing import tools produce these declarations. Preserve existing
actor entries when adding to a module's artwork roster.

The roster can contain several original NPCs. Each enrolled NPC supplies its
own combat metadata from the Ground census. An NPC outside the closed
spell-effect target set can own a body, take damage, and save its hit reaction
through the independent combat path.

Body words belong to the canonical actor owner. Imported Visual selectors stay
unchanged as provenance. CurrentAid queries, targeting reads, client snapshots
and saved poses use the canonical overlay. The server publishes validated body
clips and an explicit conscious lifecycle; it does not infer a corpse from an
animation. Unsupported injury/death transitions retain their missing owners.

## Original SCR133

Editable TypeScript can set facing through the server SDK:

```ts
ctx.game.setRotation(ctx.attachee, 2)
```

Existing converted modules also work through
`ctx.game.actions.setRotation(ctx.attachee, 2)`. No retail TS source is replaced
to enable the operation. The SDK passes signed32 directions to the actual host;
the original NPC word operation clamps negative directions to seven and values
of eight or more to zero. Other word bits are preserved for the admitted
Critter, Monster and UniqueNpc ART families. Null targets, undeclared actors and
other ART families remain unsupported. Faults carry operation133 and the
original script row, and pending changes roll back with the script transaction.

SCR133 writes facing immediately; it creates no goal53 or timer. Queued turns
continue through their defining goal53 interpreter. The body owner supports
those turns on its real common allocation, including active-turn save/load and
continued execution. The original legacy transport flags remain disabled;
modern server/client snapshots carry the resulting presentation.

## Independent scripted impacts

Add `"damageActorIds": ["<existing actor ID>"]` to
`rules/OriginalNpcBodies.json` to enroll a subset of those NPCs for
`ctx.game.damage(target, amount, type)`. This route admits nonlethal normal
and fatigue hits (types 0 and 4) on conscious, independent NPCs. The
TakingDamage attachment runs before the engine reads current armor and
resistance. Positive damage updates the NPC's canonical resources,
schedules its usual recovery and cancels its own queued turn in the same
transaction. With a verified unarmed Stun clip in the NPC's combat ART
catalog, the body also plays that clip once as hit feedback. The current
facing and offset drive the clip. The NPC keeps its current gameplay status.
A checkpoint retains the reaction start alongside the wound, recovery events
and remaining scheduler allocations. Playback uses the shared animation
clock and resumes at the saved frame.

The local-data replay uses one actual loaded NPC with a separate owned test
script. It checks health and fatigue hits, preparation and late-apply rollback,
the survival of Sogg's simultaneous turn, and a hit clip that advances
after pause, survives a checkpoint restore and returns to standing.
Lethal impacts, unconsciousness and elemental channels retain their
separate owners.

## Player melee attacks

The standalone Source combat panel lists the loaded `damageActorIds` as
opponents. The player's existing attack goal approaches the selected NPC
and resolves an unarmed or verified dagger strike at the animation action
frame. The current Melee skill and the opponent's armor class determine
the initial hit. On success, the defender rolls Dodge using its own original
skill word, attributes and effects. A successful dodge ends the strike before
damage rolls, the TakingDamage hook or a hit reaction. The controlling player
receives a named dodge message in the existing status area after the
contact-frame snapshot. The combat panel and notification share the NPC's
pre-introduction description from the optional original description catalog.
`Opponent` is the fallback for missing text. A landed hit rolls
normal and fatigue damage through the shared weapon damage range helper.
Both channels pass through one TakingDamage hook and the same transaction
as the hit reaction and recovery events.

The independent release supports conscious non-followers with worn armor.
The first item in each original worn slot contributes its source values if
it is armor. The engine adjusts numerical magic and technological bonuses
using the NPC's current aptitude, including the adjustment in its loaded
sector. Normal resistance reduces health damage. Three-quarters of that
resistance applies to fatigue damage, with native integer rounding.
Small Mystic Leather Armour uses the original Electrical Shield definition
when a landed melee strike damages the wearer. The wearer casts at the attacker
for 3–5 electrical damage in the strike transaction. The attacker's
TakingDamage attachment can veto the shield damage. The original spell uses
an empty secondary effect row. Unsupported impact spell components still need
their original execution owners. Impacts that would kill the wearer or cause
unconsciousness leave both damage channels unapplied.
Other weapons, critical effects and dodge counterattacks require further work.

The armored dagger replay enrolls an original archer with its existing body
armor. The armor contributes 7 armor class and 12 normal resistance. A
borderline dagger roll misses before Dodge, and a second roll lands at frame 3.
An owned script then applies 12 points to each damage channel. The archer loses
11 health and 11 fatigue after native rounding. The replay checks applied
rollback, retained armor and checkpoint restoration.

The enchanted armor replay puts another original campaign item on the archer
in a private fixture. At aptitude 0, the item's +31 magic armor class contributes
+15 alongside its ordinary +19. Two seeded dagger rolls bracket the resulting
accuracy threshold.

The Electrical Shield replay equips the same archer with the installed armor
prototype in a private fixture. It checks a miss, a landed dagger strike, the
player's TakingDamage veto, direct script damage with no attacker, and checkpoint
restoration of the player and archer. The production branch covers independent
melee with the controlled player as attacker.

The lethal replay starts the player at 2 HP. The dagger hits on its original
action frame and the shield kills the player in the same transaction. The archer
is passed to Dying as the killer. On the default path, the player's strike
retires, combat mode ends, FallDown plays, and the corpse becomes nonblocking
and gets a one-day game-time decay event. When Dying vetoes the default action,
the strike still retires and the player stays at lethal HP with no death
animation or decay event. The default path also animates the original blood
scenery at the player's location and schedules its separate two-day decay.
Loading the paused pre-fight checkpoint restores both actors and removes the
corpse, its blood and both timers. Standalone death uses muted audio.
Saving while paused also captures the dead state, including a pending FallDown
or blood animation between callbacks. Loading it restores the player's health,
corpse flags, blood frame and decay deadlines. A saved Dying veto retains
lethal health and its original standing pose. Corpse cleanup clears the
verified dagger's equipment slot and places the original item in the world
through the native drop and junk-pile path. The drop starts the dagger's own
item decay timer. The equipped replay advances through corpse and blood decay
and loads the expired state with the dropped dagger in a fresh server.
Starting clothing can decay in the same pile. If the dagger becomes the last
item, native pile cleanup drops it on the ground and restarts its item timer.
The decay replay also fires the dagger's timer ahead of the other contents to
verify removal from a still-active pile. Saving and loading after the dagger
decays preserves its removal.

The opt-in `authority-independent-npc-melee-runtime.test.cts` exercises the
public attack command, rejects an undeclared target and checks committed
health, fatigue and hit frame changes. The local fixture changes the PC
spawn to put the target within walking distance and uses the existing NPC,
items and artwork.

### Equipped dagger inputs

`scripts/import/import-pc-motion.mts ... --dagger` imports the dagger swing into a
version 9 motion catalog. The validator checks the native frame motion and
atlas for all rotations and palettes. The normal and low dagger requests
use the same Attack clip through the original missing-art table. Builds that
use earlier catalogs retain their existing attack clips.

For the standalone Source PC profile, declare a fixed original prototype 6049
weapon in `rules/Equipment.json` with slot `weapon`, subtype `Dagger`, fixed
one-handed use, minimum Strength 3, speed factor 10, normal damage 1–4, and
fatigue damage 1–2. The rules bind the actual source item path. Install the
imported `rules/OriginalPcDaggerInventory.json` and its inventory artwork to
verify the original inventory footprint. The original WeaponEyeCandy catalog
must also confirm that the dagger's effect slots are empty.

Use the inventory's Equip action while carrying the dagger. The equipment
slot is checkpointed. Combat stance, standing and movement use their current
assets. Attack and AttackLow both use the verified dagger swing. Its action
frame is 3, zero-based. The server reads the item's effective MOB/PRO damage
ranges at release, applies Strength and the target's resistances, and commits
normal damage, fatigue damage, recovery and the enrolled NPC's hit reaction
together. Equipment changes wait until the pending strike finishes.

`authority-independent-dagger-runtime.test.cts` exercises equipment and the
action-frame release with privately imported local data. The equipment fixture
starts beside a pre-opened copy of the original crate. The strike fixture
starts beside the original enrolled NPC and sets a reproducible hit roll at
the end of wind-up. The replay records health and fatigue unchanged through
frames 0–2, then health 55 → 53, fatigue 50 → 49, and the initial Stun frame
at contact. The player retains the attack's facing when standing again.
The Dodge replay enrolls a second original NPC alongside the spell target.
It checks a dodge at frame 3, a follow-up hit, and the second NPC's restored
resources and body pose. Both outcomes use seeded rolls and unchanged NPC data.
The owner connection receives one dodge message at contact. The observer
receives zero, and a checkpoint restore keeps the message history ephemeral.

The original dispatch path is447220 case85, then502930 and4EDCE0/43EB30.
The implementation reuses existing canonical presentation/light invalidation.
Cached Ghidra exports are compared against the protected executable; this is
separate from a new original-game Wine behavior witness.

## Verification and remaining work

The opt-in `authority-source-npc-bodies-runtime.test.cts` uses an actual wounded
retail NPC, its validated original combat ART and an independently authored TS
example. It checks immediate facing, original clamping, client body projection,
rollback after physical application or a later unsupported damage operation,
undeclared-target refusal, simultaneous body/follower turns and all55 checkpoint
sections through warm/fresh restoration.
The private fixture retains Sogg's original standing declaration and follower
runtime. No NPC, prototype, sector, wound, pose or RNG field is patched live.

Critical-hit cancellation of an already queued defender turn retains a private,
transaction-bound proof of the consumed word and its cleaned value. The ordinary
consumed-read guard remains active. Native knockdown restoration matches the
exact declared defender and scheduler allocation and retains its real allocation
lease; it cannot borrow another actor's reaction. The original-data strike harness
can restore an untouched initial checkpoint and queue a real pre-impact turn to
replay this transition.

Rules214 uses world schema 91, Resources2, Native25 and the existing
ActorAnimation checkpoint layout. Protocol 50 carries the dagger strike's
weapon selector.

Other equipped melee and ranged weapons, physical critical effects, wider NPC
combat/AI and death still need independent per-actor execution owners. They remain the next work; registering an ART catalog or a body word
does not satisfy those requirements. Dynamic NPC body enrollment, concurrent
movement/Native integration, rendered Wine comparison and full-world performance
acceptance remain open.
