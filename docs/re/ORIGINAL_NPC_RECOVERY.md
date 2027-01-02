# Original NPC recovery decisions

`server/authority/OriginalNpcRecovery.ts` implements the original `4A8940` /
`4A8AA0` recovery selection sequence. `AuthorityOriginalNpcAgendaHost` now uses
it during native heartbeats. The same sequence is a required part of the
original surviving-NPC damage reaction (`4A84F0`).

This implements decisions and connects the current Source heartbeat path and
the [conscious Source fatigue damage response](ORIGINAL_NPC_FATIGUE.md).
The [nonfatal HP path](ORIGINAL_NPC_DAMAGE.md) also exercises wounded AI,
genuine kit/empty-spell queries and original Resting regeneration.
General NPC damage, NPC spell execution, healing-item use, resurrection and
party recovery remain incomplete in the Source host. A reached operation
without its genuine effect owner fails the transaction.

## Native decision order

Sleeping NPCs and state2 (fleeing) skip this recovery pass. A controlled actor
reads DWORD14 of its actual seventeen-DWORD AI packet and makes one1..100 draw
for the whole search. A failed chance suppresses ordinary recovery above30% HP;
targets at30% or below still reach the severe-injury branches.

For each selected target:

1. The native critter exclusion flag `0x20000000` stops recovery for that target.
2. A dead target tries category9 without reading HP or ordinary healing items.
3. Current HP percentage uses signed32 multiplication by100 and native signed
   division by maximum HP, including wrap and division faults.
4. An idle actor tries the original healing-item search/admission (category10)
   below90% target HP. Success selects action3, the target, item and category10
   in the current invocation context.
5. A non-idle actor below20% **acting actor** fatigue first tries category8 for
   the selected target. Target fatigue is not substituted for this read.
6. Below40% HP, try category6; below55%, try category5. A positive poison level
   then tries category7.
7. Finally try category4 at69% HP or below, or through89% HP while idle.

These numbers are native recovery categories, not spell IDs. The category port
owns the actual `4CCA90` candidate query, `4ABF10` selection and `4CCBF0` call.
The original `4ABF10` chooses a candidate start using its own RNG, checks current
spell effects/admission, and selects direct casting or an item action; it is
not implemented by returning a preferred spell ID from a DTO. Actual action
dispatch and effects still need their runtime owners.

The actor is considered first. If no action is selected, the original tries
its PC leader, falling back to the direct leader stored in the context. With
neither leader it uses the actor as the follower-list root. Followers retain
native list order, skip the acting NPC by its full handle and stop at the first
successful selection. The follower-list owner closes its scope on both normal
return and faults. No per-process or cross-world recovery state is introduced.

## Source integration and limits

The Source host reads the genuine current actor, Resource HP/FT and admitted
zero-poison profile inside the existing Source/Script/Reference/route guard.
It retains the current no-party and uncontrolled-actor admission. Selection
does not mutate immutable Source seed fields or grant a new Resource writer.

The old blanket requirement that current HP equal maximum HP is gone. An NPC
at55/58 HP correctly computes94%, completes the native reads and selects no
healing effect. Lower HP that reaches an unavailable healing-item or spell
operation reports that operation and rolls back; it does not silently skip it.

## Verification

Twenty newly exported Ghidra bodies and four reused bodies match the protected
original executable. Assembly resolves two important details: the healing
chance is packet index14, and the direct leader is loaded when the PC-leader
query returns NULL. A decompiler's temporary-variable layout alone is
insufficient evidence for either detail.

Tests cover every threshold boundary, chance reuse and its severe-injury
exception, signed arithmetic, dead/excluded targets, acting-versus-target
fatigue, leader precedence, follower order, synchronous lifetime rules and
caught-fault rollback through the actual ScriptEngine/RNG.

A full original-data server witness uses the existing three-NPC movement
dataset and one owned map entry point selected before startup. Three ordinary
Server frames execute nine genuine native heartbeat callbacks. Equipment
maintenance clears its original pending flag; the current standpoint agenda
retains flags514. HP/FT state remains unchanged. Public save/load retains the
agenda, Script/RNG, Resource and NPC flag state, followed by clean teardown.
Original NPCs, scripts and prototypes remain unchanged.

This heartbeat witness exercises the live no-effect recovery path. The linked
fatigue slice separately witnesses the immediate post-hit response and native
type8 regeneration. Successful medical item use, recovery spells, resurrection
and full weapon/projectile damage still require their own end-to-end witnesses.
No new Wine or GPU/pixel acceptance is
claimed by these server checks. Private original-data receipts stay ignored
under `local-data/`.
