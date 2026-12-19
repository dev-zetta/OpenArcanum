# Player running fatigue

The selected Source Native player can run in realtime combat mode through the
original movement goals. Native movement owns the body and path; the player's
resource coordinator owns fatigue. The initial conscious-player integration
described here is extended by [exhaustion and recovery](ORIGINAL_PC_EXHAUSTION.md).
Death, general incoming knockdown and Off movement transitions remain subsequent
work.

## Original rules

The cached Ghidra exports are checked against the protected executable bytes:

| Original function | Reimplemented behavior                                                                  |
| ----------------- | --------------------------------------------------------------------------------------- |
| `4B3D50`          | PC15/NPC16 use running fatigue when Critter flags contain40000, the combat-mode bit.    |
| `430FC0`          | A running child frame with positive fatigue increments its own signed frame90 counter.  |
| `45D5A0`          | Write absolute, clamped fatigue damage; notify and request the original recovery event. |

The ordinary counter threshold is5. The high Critter flag selects20; Critter
flags2 bit8 quarters the threshold with a minimum of1. These are the original
kernel branches, not a new per-second drain. Retargeting and native stack
changes retain their original counter semantics.

At the threshold, the current frame counter resets and fatigue damage increases
by1. This direct native setter does not invoke TakingDamage or damage resistance.
A positive write requests native event8, subtype0, at80000 game milliseconds.
Repeated requests preserve the existing event and its Calendar stamp. The
original recovery arithmetic and player HealRate determine the eventual gain.

## Fatigue setter and exhaustion boundary

The PC and NPC absolute fatigue writers share `OriginalFatigueDamage`'s ordered
`45D5A0` driver. Equal values and zero still notify. The native `405BC0` gate
tests prototype identity, not death; positive damage on an instance requests
recovery. Timer insertion failure does not change the setter's damage return.

The driver reads unconsciousness before writing and again after scheduling.
Only a new transition runs `457450` spell cancellation, `4CBBF0` victim worn
effects with a null attacker, `435A90` knockdown and `4B7C90` end-turn, in that
order. A failed knockdown return does not skip end-turn. Already unconscious
actors do not repeatedly fall, and healing this field does not itself issue a
wake request. `45D800` treats current fatigue below1 as unconscious unless the
original Critter flag4 grants immunity.

Seventeen focused driver cases cover these branches, signed inputs, synchronous
hosts and faults at every transition operation. These are boundary tests.
The live adapters retain their exact coordinator checks. The selected unworn PC
now joins the actual spell census, worn-slot reads, movement retirement,
knockdown and inactive-turn owner through the
[exhaustion extension](ORIGINAL_PC_EXHAUSTION.md). Matching source-spell
cancellation and nonempty worn triggers remain gated. NPC exhaustion still
requires its complete native owners. The earlier shared-driver-only refactor
kept its existing layout; the subsequent exhaustion extension changes the
versions listed below. Real-data replays separately qualify the live behavior.

## Owners and transactions

The World first authenticates the actual selected queue head, player motion
callback, Native pair and draft. A short-lived private invocation connects the
cost to `AuthoritySourcePcScriptDamage`, the existing player resource owner.
An NPC coordinator, numeric callback address or copied context cannot grant
this player write. The operation expires when the real callback returns.

The motion participant records the actual Resource planning proof after its
debit. Resource phase determines whether commit or rollback must observe the
before or after fatigue reading. Other speed, body, carrying and resource
changes still fail the motion fence. The proof is released with the transaction.

The native public request keeps map bounds checking and delegates collision to
the original planner. The legacy blocked-tile grid cannot decide native
movement: it can mark the moving player's occupied tile blocked. On completion,
the original post-interrupt branch can construct the actual combat idle goal2
after releasing the movement allocation. It does not fabricate an idle pose.

Effect autoscale follows the original Critter race selector independently of
animation/frame bits. The genuine CurrentAid owner validates the action;
captured Unarmed0 and Default1 selections retain the selected player's body
and equipment boundary. This permits component playback on the combat-ready
moving body without treating a numeric artwork word as authority.

## Verification

The opt-in original-data test is
`@openarcanum/agate/tests/authority-source-pc-running-fatigue.test.cts`.
It uses the real original-data map and scripts, public combat/movement commands,
and unmodified checkpoints. It does not alter retail actors, counters or timers.

The accepted staged replay demonstrates:

- A public combat Run request, real offsets/crossings and the same native
  allocation across fresh-server restores. Pause and each restore preserve all54
  checkpoint sections.
- The real threshold lowering fatigue from30 to29 and scheduling event8 at
  game clock146400. Seven authenticated snapshots return to their prior hashes
  after committed undo and a fault after world/fatigue application: Native,
  actor animation, overlays, lights, scripts, Resources and player pose.
- Direct owned forward/reverse189/2 component playback on the running Default1
  body,54-section undo and normal effect retirement. This is a presentation
  integration check, separate from a complete retained spell lifetime in combat.
- The unchanged recovery event firing at146400 with Calendar stamp54066,
  restoring fatigue from29 to30 while native running continues.
- A fresh load after recovery, public retargeting to the occupied current tile,
  centered movement completion, the actual native idle constructor and public
  combat exit.

The replay uses separately pinned candidate bundles. Diagnostic runs that found
the legacy destination gate and missing combat-idle tail remain excluded from
acceptance. The final correction resumes the genuine saved state. All data,
clock, row and content identities are recorded in private verification receipts.
These checks establish server behavior; GPU pixels, audio, Wine visual parity
and sustained rendering performance remain unqualified.

The initial running witness used World87, Native23 and rules173. The exhaustion
extension introduced World88 and Native24; see its document for the current
rule version. Protocol48 retains its format. Older development saves are
rejected without migration.
