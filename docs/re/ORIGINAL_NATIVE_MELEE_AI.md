# Native recipient AI and committed melee misses

Current continuation: empty-stack cancellation and logical free now pass the real
Source replay. The required NPC fidget remains open; physical slot retirement
and a full gameplay frame are not accepted. See [attack cancellation](ORIGINAL_NPC_ATTACK_CANCELLATION.md).

Current continuation: the defender root cleanup now passes its real Source
apply/undo/retry gate. Empty-stack cancellation and post-interrupt behavior remain
open. See [NPC root cleanup](ORIGINAL_NPC_ROOT_CLEANUP.md).

The defender's original goal-19 release now completes a genuine melee miss.
The unchanged Shrouded Hills checkpoint has William Radcliffe attacking the original
archer, with a nearby guard responding to the attack. Gameplay decisions use
their actual Source, Resource, Social, Reference, animation and Native owners.
No actor, RNG seed, position, saved flag or original clock is edited to choose
the witnessed outcome.

## Immediate AI after a miss

Original `4B3770` still runs sound event 5 and target AI on a miss. The archer's
`4A84F0` invocation uses its own current Native words and staged flee reference;
it does not borrow William Radcliffe's damage/AI callback. The context contains state 2
and William Radcliffe as the threat. `4A8570` preserves the original eligibility order,
including real attachment lookups for combat events 16 then 15.

Priority uses `4233D0`: the first eligible physical slot's root-goal header,
not the maximum priority, a child frame or an alias. The archer retains root
19 at priority 3. Original eligibility therefore returns false after the
hooks, and equipment/recovery/target/dispatch are correctly deferred. Their
other Native-actor branches remain explicit dependencies when reached.

The release then executes `4377C0` using the retained combat-context weapon
override. Its null weapon returns zero without looking up effects. `4B6930`
returns zero for the miss. The existing headless server presentation policy
disables combat taunts. This does not change the reference game's config,
which enables taunts; the original PC-only taunt branch also excludes this
NPC attacker. Populated effects still require their genuine effect owners.

## Transaction and persistence evidence

The real release commits the guard's Fighting/CheckGrenade flags and focus,
the archer's Native `0x40000 -> 0x40010` status and flee reference, last-attacker
memory, unchanged ordered reciprocal hostility lists and the original white
object-color cache. Its miss leaves HP/fatigue unchanged.

Public save/load passes at release entry, after the complete release and after
the remaining due events drain. Whole-operation apply/undo restores fifteen
bounded state projections, including physical guard flags, Native state,
Resource/Social/script state, RNG, object colors and spatial services. Retry
produces identical gameplay diagnostics. The point-light service's private
invalidation generation changes from 3 to 5; it is deliberately not a saved
gameplay value or a reusable execution capability.

Completed-release diagnostics are detached, deeply frozen DATA, readable only
inside the genuine live draft. They are not commit receipts or mutation grants.
Separate committed-state and checkpoint checks establish persistence.

## Projectile continuation fixes

The public server's later projectile crossing reaches another NPC that has no
mutable Resource binding. Collision HP now comes from the defining Resource
service: canonical actors use their same-draft current HP; admitted initial
Source NPCs use verified current HP/stat/effect operands. The readonly path
retains the actual map, Manager allocation, Source identity and raw operands
until preflight. It creates no combat-life projection, damage or healing role.
Pins are local to that Source actor, allowing subsequent canonical HP changes
to another actor in the same transaction. Unsupported or changed Source inputs
remain errors rather than an assumed alive/dead result.

Original `4B2870` location notifications also distinguish a hit from a miss.
Hits use the initialized impact target's location. A miss or exhausted range
uses the projectile's final location. The adapter now authenticates these
actual locations rather than requiring every notification to match the original
target's tile. Populated location item-spells remain a separate dependency.

## Current boundary

The actual public server advances through fourteen accepted 16 ms frames after
the drained release, keeping Script and Native clocks synchronized. Both
projectile issues above are cleared. The defender's original `42A930`
ranged-tail query is connected using its actual worn slot 1004 and original
range kernel; `432D50` finish is connected without hidden scheduling or damage
effects. `42BD40` standing now commits the actual standing ART word and frame-0
metadata timing through the defender's own ActorAnimation body writer. The
original NPC repeat check also runs, taking its non-PC short circuit. The next
witnessed unsupported callback is `42B090` root cleanup. See
[NPC standing](ORIGINAL_NPC_STANDING.md).

Root cleanup/retirement, PC repeat backend handling and physical flee movement
remain subsequent work. Positive defender hit/damage, actual Dodge, populated
scripts and effects need their own real encounters. This evidence does not
certify general playable combat, client pixels, Wine parity or performance.
Stored Native 7, outer schema 65, protocol 23 and rules 91 remain unchanged.

Private reproducible requests, hashes, diagnostics and checkpoints are retained
under `local-tmp/scratch/npc-native-miss-ai-root-2026-11-05/` and
`local-data/test-results/2026-11-05-npc-native-miss-ai-*`. Original Ghidra exports
are reused and byte-checked against the protected executable; no new Wine or
Ghidra run is claimed for this slice.
