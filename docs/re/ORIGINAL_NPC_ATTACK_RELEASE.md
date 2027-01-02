# Original defending-NPC attack release

The authoritative goal 19 release row now calls the original `42A630` frame
release, `4B2210` context initializer and `4B3170` resolver. The witnessed
prefix uses William Radcliffe's actual null worn weapon, skill 2, range 1, saved RNG,
original target location and flags `0x50000`. This is partial integration:
no outgoing retaliation hit or damage has been accepted.

`45F9D0` Backstab selection has a separate typed driver. Source skill 4 reads
retain their original identity, low-six-bit investment, ordered basic-skill
effects, 0..20 clamp and effective-Dexterity skill cap. The protected executable's
underlying-stat table confirms Dexterity for this skill. Combat-roll APIs
continue to accept only skills 0..3. The real release witnesses Backstab level
zero; positive levels, detection, weapon kind and training are covered by pure
branch tests and still require their actual integration services.

Shared Source attack reads now consult the enrolled actor's live Native AID,
offset and status words when that owner exists. The original archer is the
recipient of this attack; using its immutable import seed would incorrectly
read AID 705699872 and critter flags 0 instead of its live AID 705766696 and
flags `0x40000`. The Source allocation proof remains required. This read path
does not grant animation or status-write permission to another actor.

The release follows the original leaderless-NPC ammunition bypass and the
null-weapon sound lookup under the server's muted audio policy. It then runs
`4A9650` notification before hit or damage resolution. `45D870` checks sleep
(bit `0x1000`); it does not check fatigue-based unconsciousness. Both this
release and incoming-projectile notification now use the correct predicate.

The `4A9F10` witness driver preserves the original order: NPC flags and direct
leader, self/target/leader exclusions, sleeping/wake, protection of the victim,
protection of the attacker, and neutral social-class/undead/AI gates. Sight
and hearing queries retain their short-circuit order and original loudness.
A sense detects the subject when its native cost is zero. Both costs must
be nonzero to skip the response as unperceived. Threat responses and the
neutral mode-2 notification remain supplied by the caller's authoritative
services. Synchronous ports reject accessors, proxies,
asynchronous results and replayed guards.

The real-map query uses the actual Ground and Reference services, native
row/column iteration and loaded object-chain order. It finds a third NPC
before the original archer and William Radcliffe. The third NPC's Social flags and
leader are read through the actual transaction. Its current critter/spell
flags and NPC origin, faction and social class now come from authenticated
live ECS component reads. The World retains the actual initial Source
Reference, Manager allocation and consumed DATA through transaction preflight.
Actors with separately owned Native words cannot use that component path.
The witness is not skipped, and import seed flags are not substituted for live
state. See [Original NPC relationships](ORIGINAL_NPC_RELATIONS.md).

The real witness is awake, has faction 50, social class 5 and origin 1. Original
protection returns 2 for the original archer through their shared nonzero
origin, after the distinct-faction alliance query returns zero. The release
now completes the witness's `4AF260` sight query using actual read-only
Resource terms, checked current facing and the genuine geometry service.
Sight returns zero (seen), so the original driver skips hearing and reaches
`4AA620` threat response, which now stages the guard's own flags and focus.
The release then updates the archer's own last-attacker memory, checks the
ordered hostility lists in both directions and completes its threat response.
Its own AI packet selects fleeing; the genuine Native owner stages DA from
`0x40000` to `0x40010` and its flee reference points to William Radcliffe. See
[Original NPC recipient reactions](ORIGINAL_NPC_RECIPIENT_REACTIONS.md) and
[Original NPC perception](ORIGINAL_NPC_PERCEPTION.md).

The private replay resumes the unchanged strike checkpoint without moving
actors, advancing clocks or modifying RNG. It verifies the live archer words,
public save/load at release entry, the original attack context, ammunition
and sound checks, live witness fields, native guard protection and the
successful sight query and completed staged guard/recipient threat routines.
The defender now performs its own original skill calculation. The witnessed
ordinary miss proceeds through `4B3770` miss sound and the archer's own immediate
AI invocation. Actual hooks 16/15 run before the retained root-goal priority 3
defers lower-priority work. The null-weapon effect and miss hit-FX checks return
zero. The release commits; its guard response, recipient state, memory and
object-color cache survive public save/load. Apply/undo/retry restores fifteen
bounded projections and preserves the same gameplay/RNG trace.

Public simulation now passes the later projectile's readonly Source collision
query and final-location notification. The defender's `42A930` ranged-tail
query and `432D50` finish are connected. `42BD40` standing commits through the
defender's own body writer with native ART timing; the NPC repeat check runs.
The next reached boundary is `42B090` root cleanup. Full retirement, PC repeat backend handling and physical fleeing still require
their own owners and witnesses. Complete hit/dodge/damage and populated scripts
remain further work. Dodge is connected to the
original kernel but this witnessed miss correctly skips it. See
[Defender combat skills](ORIGINAL_DEFENDER_COMBAT_SKILLS.md). The guard's own staged threat response
is described in [Original NPC witness threats](ORIGINAL_NPC_WITNESS_THREATS.md).
Hearing is connected to the original kernel and sound-path service but remains
unwitnessed in this scene because sight succeeds. The latest perception slice
reuses byte-verified Ghidra exports; no new Wine or ordinary-gameplay acceptance
is claimed. See [Native melee AI](ORIGINAL_NATIVE_MELEE_AI.md) for the current
commit/restore and public-frame evidence boundaries.
