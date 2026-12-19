# Original NPC protection and witness state

`OriginalNpcRelations` implements original `45D110` alliance, `45D320` origin
matching and `4AE3A0` protection using synchronous ports supplied by the
current authoritative invocation. A result is a native category:

| Protection | Meaning                                                               |
| ---------- | --------------------------------------------------------------------- |
| 4          | Same object                                                           |
| 3          | Subject is the observer's nonnull direct leader                       |
| 1          | Party, leader, faction or PC-reputation alliance                      |
| 2          | Observer is social class 5 and both NPC origins match a nonzero value |
| 0          | None of the preceding cases                                           |

The self and leader cases precede the observer's MindControlled spell flag.
That flag excludes the later alliance and guard-origin cases. Alliance
preserves the PC/PC zero branch, mixed PC/NPC PC-leader and reputation checks,
and NPC/NPC shared-PC-leader, direct/common leader and nonzero faction checks.
The faction and origin getters read zero for non-NPCs. The first zero faction
or origin short-circuits the corresponding second getter. No guessed
relationship or replacement reputation table is used.

The real release's third NPC has faction 50, social class 5 and origin 1.
Its original archer subject has faction 0 and origin 1. Actual protection
returns category 2, so the guard must evaluate perception of that subject
before deciding whether to respond to the attacker. A class-4/faction-0 policy
from another Source actor cannot stand in for this guard.

`OriginalNpcWitnessFields` reads current ECS DATA for type, critter/spell
flags, NPC origin, faction and social class. It is a component implementation
helper and grants no authority. The defining World selects the actual NPC
from the Ground query's Reference row, requires initial-Source lineage,
retains its exact Manager allocation, and routes enrolled reaction words
through their Native state. The two combatants continue through their existing canonical word
readers. Ordinary component observations remain pinned until transaction
preflight and are disposed on rollback, discard or publication.

This path reads the actual backing Flags set, including a changed Sleeping
bit. It does not use the import seed or create a Resource, movement, damage,
Native status-write or script permission. Unknown field IDs, flag vocabulary,
accessors or changed consumed DATA explicitly fail. Separate Native word
owners and unsupported flag representations require their defining readers.

Original `4AF260` sight and `4AF470` hearing return zero when the subject is
detected and positive costs otherwise. In `4A9F10`, both costs must be nonzero
for the witness to skip the response as unperceived. Sight zero short-circuits
the hearing query. The existing `OriginalCritterPerception` kernels implement
those numeric operations. The witness now uses its actual read-only fatigue/PE
terms, checked component-owned facing and the genuine sight/sound-path service.
The real replay witnesses sight zero; hearing remains unexercised there. See
[Original NPC perception](ORIGINAL_NPC_PERCEPTION.md).

Two fresh bounded Ghidra exports on private independent clones recovered the
relationship and perception functions and the missing `45D290` origin getter.
All nine exported function byte ranges match the protected executable.
The real paused-host replay reads the live witness, returns protection 2,
completes the actual sight query with result zero, then stops at the explicit
archer's recipient-memory writer, after completing the guard's staged
`4AA620` threat response. See [Original NPC witness threats](ORIGINAL_NPC_WITNESS_THREATS.md). Public save/load and all
thirteen bounded rollback views pass, with clean teardown. This does not
establish a committed release callback, threat reaction, outgoing damage,
normal full-frame combat, client pixels, Wine parity or performance.
