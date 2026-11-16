# Original player knockdown

The Source Native backend runs the original player FallDown/GetUp lifecycle for
the verified nonfatal unarmed self-hit and secondary NPC critical-hit paths.
This is a bounded original-data engine slice. General retail combat and desktop
visual acceptance remain open.

[Running exhaustion](ORIGINAL_PC_EXHAUSTION.md) additionally covers the selected
player's unconscious prone state and a separate recovery GetUp request.

[Original player commands](ORIGINAL_PLAYER_COMBAT.md) expose Attack/Cancel through
the game interface using protocol36. Knockdown also passes an incoming hit during
an already animated PC19 strike, extending the pending18 witness.

## Execution and ownership

`AuthorityOriginalSpellWorld` retains separate private claims for a player
self-hit, primary Native melee damage and the secondary NPC's melee callback.
The latter keeps its actual NPC attacker, PC target, transaction and selected
common animation event. It does not substitute the player into the NPC metadata
scope or borrow another Native callback.

`AuthoritySourcePcScriptDamage` resolves original critical effects and stages
damage through the canonical PC Resources owner. Damage flag `0x80` requests
knockdown. As in `4B4390`, stun `0x40` is suppressed when `0x180` is present.
Other reached critical effects still require their own implementations.

The `435A90` request and `44D4E0` constructor perform separate fresh priority
scans. A self-hit marks its executing attack for retirement. An incoming NPC hit
instead cancels and cleans the player's actual noncurrent goal while retaining
the NPC event. The verified incoming cases cover an idle player and a newly
registered player attack18, plus an already animated strike19. Notification queries inspect that attack's actual
root/header, so they can reach the damage operation without assuming an idle
player.

Initialized goal62 has its own common allocation, references, callbacks,
scheduler scratch and saved state. It progresses through FallDown7, the original
200ms wait, GetUp8/goal63, standing cleanup and idle registration. Current AID
keeps its real ready-weapon bits; filename lookup normalizes only the relevant
unarmed artwork. The client receives a distinct knockdown pose without corpse,
Destroyed, Flat or NoBlock changes. The initial critical-hit witness used
Native17, World73, protocol36 and checkpoint rules119. Current exhaustion formats
are documented in the linked extension. Older development saves are rejected.

Both worn-item passes remain ordered and fresh: victim slots1000..1008 with
mask `0x08000000`, then attacker slots1000..1008 with `0x00080000`. An actual
first item spell10000 follows `4CB830`'s early return and clears its two trigger
source words. Other item triggers need their original effect/casting owners.

## Verification

Private original-data checks reach the target through ordinary native movement
and produce fresh checkpoints, without editing actor positions, damage contexts
or saved JSON. An owned seed installed through the public ScriptTransactionDraft
API makes the original secondary NPC's real release produce critical knockdown.
The witnessed hit changes the PC from30 to28 HP and30 to28 fatigue. NPC resources,
the NPC experience pool and player XP remain unchanged. FallDown/GetUp complete
and the player returns to a ready pose.

Applied-but-unpublished undo and a later participant failure restore Resources,
scripts/RNG, references, queues and both actors' animation state. The pending
player attack is removed by its defining cleanup path in the same transaction.
Replay checks cover cold and running-world restore, recovery, 100 idle boundaries
and a subsequent real attack/cancel. Planning light-cache revisions are monotonic
diagnostics; retry comparisons retain the same light samples and release data.

The Ghidra exports for `4B4390`, `4CB800`, `4CB830`, `4CBBF0` and `4CBE00` were
byte-joined to the supplied executable. Evidence, original data and converted
retail artwork stay under ignored local directories. Numeric/boundary tests are
reported separately from these real-scene checks.

## Remaining work

- Nonfatal knockdown is covered for the stated actors and equipment profile.
  Incoming fatal/unconscious critical hits, knockout `0x100` and further
  critical injuries need their complete status/death owners. Running exhaustion
  has its separate bounded recovery witness linked above.
- Incoming interruption of nested movement, item-use, spell and stun goals
  needs separate real-scene acceptance. The
  implementation rejects unsupported reached owners transactionally.
- Primary NPC and projectile critical paths need their own gameplay witnesses;
  the secondary NPC witness does not establish those paths.
- Broader NPC AI/combat, equipment effects, turn-based accounting and campaign
  encounters remain subsequent work. No new Wine, GPU, desktop or performance
  parity claim follows from this headless slice.
