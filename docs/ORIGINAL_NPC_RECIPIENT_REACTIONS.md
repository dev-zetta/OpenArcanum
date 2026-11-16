# Original NPC recipient reactions

The defending NPC's original `42A630` release now completes the NPC-recipient
tail of `4A9650`, after the nearby witness responses and before attack skill
or damage resolution. William Radcliffe and the original archer retain their own
identities and immutable memory records throughout the common transaction.

The original order is facing, leader lookup, last-attacker assignment,
hostility toward the attacking group, reciprocal NPC hostility, then `4AA620`
threat dispatch. `4AF8C0` selects the subject's PC leader and uses the original
group enumeration order. For a non-PC anchor, `4413E0` contains that anchor
only. PC-party enumeration remains an explicit unsupported branch here.
`4AF930` suppresses existing entries; new entries append at the actual native
count and only then call the turn-based refresh. The realtime refresh verifies
the actual inactive turn-based gate. Lists are never sorted or repaired.

Both combatants were already enrolled from captured Source metadata when
the genuine Native owner was paired. This integration adds no new memory
model or arbitrary actor enrollment. Only the selected release's actual pair
can update its memory, and the common animation work owns the candidate copy.

Guard and recipient threat responses share the original state, courage and
combat-mode drivers. Combatants read current words and resources through
their actual Input/Native and Resource services. Other Source witnesses retain
their separate read-only reservations. Actor-specific AI packets remain
distinct: equal health and level do not imply the same decision.

The archer's DA, DB and AID remain owned by `AuthorityOriginalAttackNative`.
A changed flee/surrender word requires the exact live release, draft, Native
actor, incoming actor and before/after claim. The Native service supplies the
actual candidate and stages only the native `0x4010` status bits in its existing
reversible work. Its immutable transition joins the existing presentation tape;
it grants no generic word setter or animation/movement permission. Native
callback execution cannot overlap this transient status mutation.

The optional reaction row for the Native actor stores stable focus/flee IDs.
Its redundant status field remains fixed to the immutable Source seed and is
never used to read or write current Native status. Restore validates this
reference-only role independently, even if another combat enrollment is also
present. The stored reaction shape, Native checkpoint 7, outer schema 65 and
protocol 23 remain unchanged. Codec tests cover the reference-only restriction;
committed real-map flee-state save/load now passes. This is status/reference
persistence; physical fleeing movement remains unwitnessed.

The unchanged release-entry checkpoint at native clock 778000 witnesses:

- Archer last-attacker changes from null to William Radcliffe. William Radcliffe's own memory
  remains separate. Both preexisting reciprocal hostility entries stay in order
  without duplication.
- The guard completes mode 1, stages its Fighting/CheckGrenade flags, looks up
  its real empty combat hook 13 and focuses William Radcliffe.
- The archer starts in mode 0 with 52/52 HP; William Radcliffe has 43/58 HP. Their
  leaderless group levels are 8 and 12. The archer selects mode 2, sets its flee
  reference to William Radcliffe and stages Native DA `0x40000 -> 0x40010`, revision
  363 -> 364. This branch does not enter Fighting or call combat hook 13.
- Both threat routines return. The defender's original skill calculation
  produces an ordinary miss. Melee processing selects miss sound 4010 and
  executes the Native archer's own immediate AI call. Its hooks run; original
  priority 3 defers the lower-priority AI pass. The full release commits, its
  state survives public save/load, and whole-operation apply/undo restores all
  fifteen bounded projections. Retry preserves the gameplay trace and RNG.
  Server teardown is clean.

This verifies committed original reactions, release undo/retry and persistence.
It does not yet verify the complete attack lifecycle, outgoing hit/dodge/damage,
physical fleeing, client pixels, Wine parity or performance. Existing
Ghidra exports are compared against the protected executable. A new bounded
Ghidra export of `4B3770` confirms that the miss still runs recipient AI. See
[Defender combat skills](ORIGINAL_DEFENDER_COMBAT_SKILLS.md) and
[Native melee AI](ORIGINAL_NATIVE_MELEE_AI.md).
