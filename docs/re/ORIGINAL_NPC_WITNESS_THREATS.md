# Original NPC witness threat response

The actual nearby guard now runs `4AA620` threat dispatch, `4AAB00` state
selection, `4AB2A0` fight/flee selection and `4AABE0` mode changes during the
defender's release. Its Source identity and state are independent of William Radcliffe's.

The same private witness service now handles original projectile impacts.
Both entry points authenticate their actual World/Input/Native tuple, active
work and transaction before reading another Source NPC. Projectile lookup
preserves native tile order and repeated witness visits. The neutral mode2
notification branch is implemented alongside fight/flee selection; its real
scene coverage remains separate from the verified guard fight response.
See [projectile witnesses](ORIGINAL_NPC_PROJECTILE_WITNESSES.md).

Life and current mode precede threat selection. The original AI packet
supplies health, group-strength and level thresholds. Bound combatants use
their canonical Resource readers; the unbound guard uses its genuine read-only
Source reservation for HP, effective level, fatigue and PE. The Source level
is derived with the same ordered effects as its resource maxima. This adds
no Resource binding, combatLife projection or damage capability.

The Social service captures an immutable domain of actual initial Source NPC
instances from its genuine paired World. Generated copies are excluded.
This domain supplies flag validation, physical projection and restore masks;
it grants no public writer. Each combat-mode flag operation requires a
transient claim from the exact actual release invocation, actor and draft.
The Social owner verifies the native before/after operation before staging it.
Cached party/leader views are disposed and recaptured through actual flag
transitions, with their links checked unchanged.

World reaction rows are added lazily from the actor's genuine Source seed.
They contain stable object IDs and the actor's own focus/flee/status data.
The existing stored shape is unchanged. Restore preserves the mandatory seed
order and admits extra rows only through actual saved References and the
initial Source catalog/domain; unknown actors, conflicting flee/surrender
bits and independently owned combat bits are rejected. The paired Native
actor may store focus/flee references, with its unused reaction status word
fixed at the initial Source value; its live status stays with the Native owner.
These rules are
covered by owned codec/enrollment tests. The guard reaction now commits as part
of the complete melee miss and survives real-map public save/load.

Combat hooks use the actual ScriptEngine attachment lookup and original
slot 13/14 ordering under a separate witness-mode claim. The current guard's
slot 13 is empty. Populated hooks and their effects need further real-scene
coverage. The realtime branch verifies the actual disabled turn-based gate;
it does not create a replacement turn-list entry.

The real unchanged-checkpoint replay sees the guard alive and in mode 0.
William Radcliffe has 43/58 HP (rating 74), the guard 54/54 (rating 100); their
leaderless group levels are 12 and 8. The guard selects mode 1, stages NPC
flags from 70 to `0x40000047`, performs the real slot-13 lookup, and sets
combat focus to William Radcliffe. Its threat routine returns successfully and the
release continues through the archer's separate memory and flee response.
See [Original NPC recipient reactions](ORIGINAL_NPC_RECIPIENT_REACTIONS.md).

These effects commit inside the original atomic release transaction. The
guard's physical Fighting flag, its focus and the other release changes survive
public save/load. Whole-release apply/undo restores fifteen bounded state
projections, and retry preserves the gameplay trace and RNG. The guard remains
outside the canonical Resource ledger. Projectile collision reads can observe
its verified Source HP without creating a damage or healing owner.

Ordinary AI movement/combat, outgoing hit/damage, physical fleeing, client
pixels, Wine parity and performance remain unverified. Existing Ghidra exports
are checked against protected executable bytes. See
[Native melee AI](ORIGINAL_NATIVE_MELEE_AI.md) for current continuation limits.
