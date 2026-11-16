# Original Source healing

Server scripts can heal admitted original-game actors through the existing SDK:

```ts
ctx.game.healHp(ctx.triggerer, 25);
ctx.game.healFatigue(ctx.triggerer, 25);
```

These operations stage into the actual world's canonical resource transaction.
Original `Base.health` and `Critter.fatigue` seeds remain immutable. No detached
stat packet, copied coordinator or client callback authorizes a resource write.

## Native behavior

For the living flags0 branch of4B58C0, nonpositive healing and zero existing
damage skip the setter. Positive healing performs signed32 subtraction, then
clamps a negative result to zero. The independent fatigue arithmetic planner
also retains current-FT subtraction and the native wake test after the setter.
Its results are data and grant no life, timer or animation authority.

Partial HP healing reaches43D530's Resting7 queue before health notification.
Partial NPC healing requires its genuine enrolled resource/recovery coordinator.
Fatigue healing reaches45D5A0's fatigue notification before requesting type8
recovery at80000 game milliseconds when remaining damage is positive. Existing
events retain native coalescing. Reaching zero damage does not cancel a pending
recovery event; its later handler can observe zero damage and return.

Each Source setter opens a private, nonreentrant queue claim for its exact
actor, ScriptEngine draft and HP/fatigue kind. The Server checks that claim
against its own resource owner. The claim expires before transaction sealing;
it cannot be reused as a damage frame or another actor's recovery authority.
Queue effects, resource changes and vital notifications commit or roll back
together. Partial/full healing continues to use resource schema2; rules161
identifies the new behavior. Older checkpoints are rejected.

## Coverage and remaining work

Owned tests cover native arithmetic, signed32 boundaries, malformed/accessor
inputs, absent or forged queue claims and the original no-op gates. The private
`authority-source-native-healing.test.cts` runs one named case per fresh bounded
process for the real PC, Native archer and declared NPC defender. It checks
effect318 followed by partial/full HP and fatigue healing, native queue
preservation, script faults, committed undo, checkpoint equality and fresh
continuations. Owned scripts isolate the native operations rather than
consuming an Invigorator.

The admitted Source transition remains conscious before and after healing.
Unconsciousness,434DE0 wake animation, resurrection, additional status cures,
turn-based reaction/visual effects and other actor profiles still require
their original owners. A data-only wake plan does not enable these branches.
No new client-pixel, Wine-parity or real-time performance acceptance is claimed.

Invigorator's retained Begin uses these real effect and healing owners.
Explicit version2 FX now completes retained Begin/End and normal expiry,
including forward/reverse words and applied-buff NoStack. Legacy FX content1
still faults at row12458 and rolls back the whole cast. Native admission/Goal
and public Use remain open. See [playback/expiry](ORIGINAL_INVIGORATOR_EXPIRY.md),
[Invigorator resource components](ORIGINAL_INVIGORATOR_COMPONENTS.md),
[timed item spells](ORIGINAL_TIMED_ITEM_SPELLS.md) and
[resource effects](ORIGINAL_RESOURCE_EFFECTS.md).
