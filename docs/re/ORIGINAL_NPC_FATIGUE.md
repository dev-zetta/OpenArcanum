# Original Source NPC fatigue damage and recovery

The server now supports the conscious Fatigue branch of original SCR operation
60 on the NPCs enrolled in the Source movement and agenda services. This is a
bounded gameplay slice, not general original NPC combat. The declared Native
running actor uses a separate fatigue-only coordinator; see
[Native running fatigue](ORIGINAL_NATIVE_FATIGUE.md).

## Damage and immediate AI

`AuthoritySourceNpcScriptDamage` belongs to the actual Server, actor allocation,
Source metadata, Resource owner, movement inputs, calendar and agenda. Editable
TypeScript uses the existing `ctx.game.damage(actor, amount, 4)` API. Neither a
client nor another world's coordinator can grant the Resource write.

The path follows the existing original `4B4390` damage interpretation:

1. Run the actual TakingDamage23 attachment with a null attacker. Honor its
   default-action veto and suppress recursive TakingDamage hooks.
2. Check current object status and read all five native resistance queries in
   their original order. Worn items use current reciprocal inventory ownership,
   original item metadata and authenticated Armor projections.
3. Perform the HP setter, the absolute fatigue setter and the zero Poison
   setter. Same-value setters retain their notifications. Positive remaining
   fatigue damage requests the actor's native recovery event. A fatigue-only hit
   preserves existing HP damage and coalesces Resting if needed.
4. Enter the surviving-NPC response `4A84F0` through the shared native AI body.
   Its equipment, recovery, consumable, target and action decisions use their
   existing real owners. A reached unsupported action faults the transaction.

The immediate response does not run Heartbeat19, apply its permission, consume
the recurring event10 deadline, increment its callback count or perform its
proximity/combat timer gates. It can populate the original F3 map cache before
the first heartbeat. Checkpoint validation permits that independent cache write.
Repeated responses coalesce physical cache ownership per actor and transaction.

All effects commit with the originating script. A late participant failure
rewinds Resource state, timers, RNG, NPC flags and physical cache changes.

Native AI checks run through the engine's trusted `runNativeEffect` entry,
which is absent from the script SDK and draft. It shares the existing finite
20,000-operation/32-participant host pool. SCR instructions and retained public
script contexts keep their usual 1,000-operation/16-participant pool, including
nested calls. Entering the native scope does not reset either pool.

## Recovery and persistence

Original type8/subtype0 events now retain each actual actor identity. Repeated
fatigue writes coalesce that actor's existing event, preserving its ID, due
time and original calendar stamp. PC and NPC timers remain distinct.

The fatigue setter requests recovery after 80,000 game milliseconds. Recovery
uses the original signed game-second arithmetic, shift by3, division by10,
minimum interval, and HealRate derived from effective Constitution and ordered
stat12 effects. The remaining injury reschedules itself; a recovered actor
does not create another event. This callback invokes neither TakingDamage nor
immediate AI and makes no random draw.

Some original NPC records already contain fatigue damage. Enrollment preserves
those values without inventing a recovery timer. The original setter activates
the timer relationship when it actually writes fatigue, including an equal
positive value. Initial and active states are distinguished by the existing
saved fatigue sequence.

Whole-checkpoint restoration validates timers against the prepared saved
Resource state, rather than the fresh server's initial injuries. The private
synchronous restore window defers the live-state comparison until that complete
candidate exists. Missing, duplicate, foreign and calendar-mismatched timers
remain invalid. Current checkpoint version65 and protocol23 remain in use.

## Verification

An independently authored TypeScript module is compiled with TS7 and loaded
through the ordinary content-hashed manifest alongside the original scripts.
It damages an unchanged original Shrouded Hills NPC through the real server.
Two hits in one transaction add10 fatigue damage and create one event8 timer.
A late real participant fault rolls the earlier attempt back. Public save/load
preserves the resulting Resource, Script, RNG, agenda and flag state.

Fresh-server tests restore that checkpoint and drive the production common
animation clock while the actor stays idle. Fatigue damage follows
`10 -> 7 -> 4 -> 1 -> 0` across four80-second game-time intervals, retaining
38/38 HP and the immutable raw Source fatigue seed. Each callback saves its
new deadline/stamp; the terminal callback removes the timer. Cold and same-server
public save/load retain the result.

The recovery window is tested independently of recurring event10 callbacks and
does not change RNG. A subsequent ordinary Pause command drains due server AI
at its boundary, which legitimately advances heartbeat state and RNG; that
work is included in the saved checkpoint. This distinction avoids attributing
the whole server frame's effects to the fatigue callback.

Focused tests cover native reaction chronology, scoped budgets, effective
HealRate, actor-specific queue validation, idle scheduling, exact dispatch
identity and rollback. Unsupported HP damage, knockout, forged coordinators and
removal of a required injury timer are also refused without partial state in
the original-data scene. Original-data receipts and the diagnostic module stay
private under ignored project-local directories.

## Remaining scope

- Only the actual enrolled Source movement/AI NPCs with initially full Source HP
  and conscious fatigue are admitted. Subsequent nonfatal canonical wounds use
  the [HP path](ORIGINAL_NPC_DAMAGE.md). This does not enable every retail NPC.
- Nonzero Poison, unconsciousness, GetUp/death, physical critical
  effects and general projectile-impact NPC damage need their own effect owners.
- Reached nonzero equipment complexity requires the missing genuine NPC
  aptitude owner. Medical items, recovery spells, resurrection, party recovery
  and reached unsupported AI actions still fail explicitly.
- Damage reactions can run inside the actual same-draft recurring callback,
  preserving its timer and context. See [nested NPC reactions](ORIGINAL_NPC_DAMAGE.md#damage-during-an-npc-callback)
  for the original-data witnesses and remaining combat-target restrictions.
- No new Wine, renderer/pixel, complete combat or real-time performance
  acceptance is claimed by these server checks.

See [NPC recovery decisions](ORIGINAL_NPC_RECOVERY.md),
[NPC agendas](ORIGINAL_NPC_AGENDAS.md) and
[damage resistance](ORIGINAL_DAMAGE_RESISTANCE.md) for their related native paths.
