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
and fatigue hits (types 0 and 4) on conscious, independent NPCs without worn
armor. The current resistance and TakingDamage attachment determine whether
the hit takes effect. Positive damage updates the NPC's canonical resources,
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
Lethal impacts, unconsciousness, worn armor and elemental channels retain
their separate owners.

## Player melee attacks

The standalone Source combat panel lists the loaded `damageActorIds` as
opponents. The player's existing attack goal approaches the selected NPC
and resolves an unarmed strike at the animation action frame. The current
Melee skill and the opponent's unarmored defense determine whether the hit
lands. A landed hit rolls normal and fatigue damage through the shared
weapon damage range helper. Both channels pass through one TakingDamage
hook and the same transaction as the hit reaction and recovery events.

The independent release supports conscious non-followers without worn armor.
Impacts that would require death or unconsciousness leave both damage
channels unapplied. Equipped weapons, critical outcomes and Dodge rolls
require further work. The original paired Native path retains its existing
combat policy.

The opt-in `authority-independent-npc-melee-runtime.test.cts` exercises the
public attack command, rejects an undeclared target and checks committed
health, fatigue and hit frame changes. The local fixture changes the PC
spawn to put the target within walking distance and uses the existing NPC,
items and artwork.

### Equipped dagger inputs

`scripts/import-pc-motion.mts ... --dagger` imports the dagger swing into a
version 9 motion catalog. The validator checks the native frame motion and
atlas for all rotations and palettes. The normal and low dagger requests
use the same Attack clip through the original missing-art table. Builds that
use earlier catalogs retain their existing attack clips.

Fixed map weapons can now supply their effective MOB and PRO damage fields
from the original Ground census. The reader checks the live allocation and
inventory record before returning those fields. The local replay verified
that a loaded dagger has normal damage 1–4 and fatigue damage 1–2 before
strength and resistance, and that a weapon omitted from its owner's inventory
is rejected. This is a data read. The standalone Source player still needs
a weapon equip path and a dagger action-frame release.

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

Rules214 rejects previous content identities. World91, protocol49, Resources2,
Native25 and the existing ActorAnimation checkpoint layout remain unchanged.

Equipped melee and ranged weapons, physical critical effects, wider NPC
combat/AI and death still need independent per-actor execution owners. They remain the next work; registering an ART catalog or a body word
does not satisfy those requirements. Dynamic NPC body enrollment, concurrent
movement/Native integration, rendered Wine comparison and full-world performance
acceptance remain open.
