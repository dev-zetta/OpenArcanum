# Defending NPC combat exit

The separately enrolled Native defender can now execute original `4B3F20`
through its own World operation, `leaveDefenderCombatMode`. The default NPC
death prefix calls the same adapter with its existing projectile input lease.
This does not complete the remaining NPC death operations.

The adapter runs the shared `4B3F80`/`465020` sequence: read the current mode,
apply the original living/dead guards, clear combat bit `DA:40000`, run the
`4AFC70` target-lock guard, change Attack20/21 to Stand0, clear weapon/shield,
validate the standing ART and clamp an out-of-range frame. Both original AID
installations pass through the defender's canonical actor-animation owner and
real Light/Ground presentation tape, including equal-word redraws. Already
noncombat actors return without changing state.

Combat exit has a separate transient word claim. It cannot impersonate attack
selection, damage, idle cleanup, or a death-animation callback. The consumed
Source reader permits only this transaction's actual before/after words; that
permission ends when the animation work is sealed or discarded. The original
Source visual is unchanged. Private combat flags and the public body commit or
roll back with the enclosing world transaction.

The original priority-3 idle interruption uses the existing external fidget
cleanup interpreter. Its private request retains the actual exit invocation and
input lease, removes only the matching allocation, and preserves any enclosing
event. This route has interpreter regression coverage; the original-data witness
below has an active attack and no idle allocation, so live idle interruption
remains a separate acceptance case.

The supported adapter is the catalog-backed, realtime, headless, offline
defender. Set target-lock flags, invisibility effects, populated worn combat
effects, local-PC UI/audio and other unowned goal cleanup still raise named
transactional errors. Clearing combat mode does not cancel an active attack
goal; the original death request's separate priority-5 interruption remains
unfinished. NPC corpse creation, corpse loot, death persistence and ordinary
NPC melee damage also remain incomplete.

## Verification

The local original-data test loads 3,420 entities and restores the genuine
William Radcliffe encounter. An owned exit request changes the canonical body from
Attack20 frame2 to unarmed Stand0 frame0 and clears the actual combat flag.
HP, imported selectors, and unrelated state stay unchanged. Repeating the
request is an exact no-op. A failure after preparation and a separate injected
failure after the composed World actually applies both restore the prior
combat state exactly.

Warm restore checks both fighting and exited checkpoints. A fresh-process
restore checks Native state, Ground, References, resources, terrain, lights and
Script state; the observer receives the same saved standing word. Both restored
worlds advance through a real asynchronous frame and remain checkpointable.
The final runs have no diagnostics, unchanged pinned inputs and clean teardown.
This is an owned request on original game data, without a campaign-AI, rendered
pixel, Wine parity or performance claim.

Private receipts:

- `local-data/test-results/2026-11-09-npc-combat-exit4912.json`
- `local-data/test-results/2026-11-09-npc-combat-exit4913-cold.json`

The original `4AFC70` export confirms that an already-clear `DB:200000` takes
the no-write branch. The shared combat driver retains the original ordering,
living/dead guard differences and the two AID installations.
