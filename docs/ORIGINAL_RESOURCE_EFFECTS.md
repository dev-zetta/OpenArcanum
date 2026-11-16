# Original maximum-resource effects

The authoritative resource owner executes the original effect318 mutations.
The original Invigorator189 item program remains gated: its run lifetime,
NoStack search, timed End and forward/reverse presentation still need integration.

## Explicit content admission

`rules/OriginalExpertiseEffects.json` keeps its original format name. Version1
admits only verified manual168..175 rows. Version2 additionally requires the
complete raw effect MES supplier and the exact ordered318 rule:

```text
maxhps +1, maxfatigue +1
```

No primary-stat, skill, resistance or other special changes are accepted through
this profile. Merely parsing an arbitrary effect does not grant its setters.
The immutable content identity includes this version and the verified rules.
Original source E4/E5 rows remain immutable construction evidence; current rows
belong to `AuthorityResources` and its actual world instance.

Server scripts can use the existing SDK:

```ts
ctx.game.addEffect(ctx.triggerer, 318, 6);
ctx.game.removeEffect(ctx.triggerer, 318);
```

Each addition is one ordered ID/cause pair. Invigorator's Count25 consequently
means25 separate applications. Removal deletes the first matching ID, regardless
of cause. Missing removal still invokes native inventory-speed maintenance.
The total list limit includes immutable source entries.

## Native setters and current resources

The resource owner creates the mutation ports itself. It obtains stat, carrying
and inventory-speed services from the private-branded World coordinator, and
retains the real ScriptEngine draft. Caller-provided functions or detached damage
packets cannot become mutation authority.

The native4E9F70/4EA520 order is retained: read Strength/carry/maxima, change the
ordered effect pair, adjust damage by each signed maximum delta, then notify
436FA0. The fixed admitted effects cannot change Strength. For effect318, each
maximum rises by1 and each corresponding damage value rises by1, preserving
current resources. At removal,43D530/45D5A0 clamp a negative requested damage
value to0. A fully healed character therefore loses the extra maximum when the
buff ends. Raising the maximum itself is not a heal.

For example, a PC with maximum30 and damage0 has current30. Adding25 copies
produces maximum55/damage25/current30. A separate25-point HP heal produces
maximum55/damage0/current55. Removing all25 copies ends at maximum30/damage0.

Positive HP damage requests native Resting7. Positive fatigue damage notifies
and requests recovery8 at80000 game milliseconds. Requests use the existing
authoritative calendar/queue and retain native duplicate suppression. Buff
maxima are visible to recovery, replication, planning and checkpoint validation.
World pause stops the recovery clock; idle production frames still run it.

Native405BC0 checks an invalid/deleted object header, not creature death. Handle
validity is reviewed independently through the genuine Reference/common owner.
The fatigue transition admitted here remains the existing positive-current-FT
branch; broader unconsciousness transitions require their own native owners.

## NPC source and authority joins

NPC effects require actual admitted Source resources and an already enrolled
native recovery coordinator. Strength and capacity come from the same verified
race/stat/effect recipe used by resource maxima. Carrying reads the current
Ownership list and count, including managed Ammo quantities. Initial equipment
weight is validated against its existing byte-backed equipment metadata and
current weight fields. Nonzero magic-weight adjustments remain unsupported.
No copied Item.weight DTO, invented empty inventory or ignored speed
notification replaces these owners.

The admitted halfling Native actor has an actual seven-item inventory and an
initial fatigue wound. Its effect tests retain that wound while adjusting the
maximum. An actor lacking a native queue owner is refused atomically.

## Death provenance and persistence

World82 / resources2 / Native21 / rules166 persist this development model.
PC and NPC death images use their own version2. Old checkpoints are rejected.

A completed death still records the original absolute32000 HP tail. Later
maximum changes update current damage without rerunning Dying or replacing the
corpse's causal health sequence. Death images retain `healthDamageAtDeath`,
`maxHitPointsAtDeath`, and current `maxHitPoints` separately. Both the data reader
and genuine prepared Resource join require the exact signed relation:

```text
current damage = damage at death + current maximum - maximum at death
```

The original damage/animation/notification tape remains intact. Corpse flags,
decay requests and health sequence still join their actual defining owners.
Saving an adjusted damage value alone cannot bypass the causal maximum checks.
Successful effect changes, resource notifications and recovery requests commit
or roll back together. The old manual checkpoint section remains a checked
projection, rather than another effect-state writer.

## Verification and remaining work

Owned tests check explicit content admission, malformed/foreign state, signed
arithmetic and death maximum relationships. The private real-data tests are
`authority-source-resource-effects.test.cts`, one named scenario per fresh
bounded process. They exercise actual Source actors, original current resources,
recovery queues, current inventory and common animation maintenance. They use
owned scripts to isolate the original effect operation; they do not consume an
Invigorator or witness its timed run. Run the supplied tests against an explicit
private version2 world and current compiled script manifest.

The private fixture is
`local-data/worlds/arcanum-native-resource-effects-2026-11-14-v5`: independent
reflinks of the prior29745-file world, with only the explicit effect declaration
changed. Original inputs and earlier fixtures are preserved. Primary evidence
revalidates ten existing whole-function Ghidra C/ASM exports against the installed
executable. Receipts use `2026-11-14-resource-effects-` under
`local-data/test-results/`.

Remaining gates include the189 run/timer/NoStack integration, fatigue-healing
status transitions, active non-Run/PC-motion speed writers, complete actor
coverage, native presentation and Wine comparison. Keep these separate from
the implemented mutation and persistence paths. See
[timed item spells](ORIGINAL_TIMED_ITEM_SPELLS.md).

The separate [native healing path](ORIGINAL_NATIVE_HEALING.md) now admits
conscious Source HP/fatigue healing with genuine recovery owners. Effect
installation still adjusts damage to preserve current resources; it does not
implicitly perform those subsequent Heal components.

The live `death-npc` scenario reaches the declared defender through native
run-to, executes the original bow impact with nearby NPC witness reactions,
and completes the defender's death animation. Fresh processes continue through
genuine movement, mid-death and completed-corpse checkpoints. Removing25 copies
of effect318 from that corpse preserves current HP and its causal health
sequence; the resulting checkpoint restores all54 sections unchanged. The
phases keep the existing CPU and memory caps; partial approach checkpoints do
not constitute a completed death test.

Native436FA0 selects an eligible animation slot whose root header8 is zero.
A surviving damage45 overlay has header8=1 and must be skipped. The actual
corpse overlay remains intact while effect removal performs the native
not-found maintenance return. This adds no non-Run mutable speed writer.
See [projectile witnesses](ORIGINAL_NPC_PROJECTILE_WITNESSES.md) for authority,
verification boundaries and remaining reaction branches.
