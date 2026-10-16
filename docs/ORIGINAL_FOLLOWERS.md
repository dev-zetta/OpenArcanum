# Original follower movement and orders

The reviewed Sogg profile uses `original-follow-v1` inside the authoritative
Utility/behavior-tree service. The same source NPC, party membership and script
attachments drive its behavior. This is a bounded ordinary-critter implementation;
the rest of the original NPC scheduler and campaign AI remain unfinished.

## Follow, Spread Out and Stay Close

Original `SO` sets `NPC_FLAGS` bit 16 before requesting a separate Spread Out goal.
If that bit was already set, it returns without another request. Scheduling can
fail while the flag remains set. `SC` clears the bit; it does not cancel an
accepted goal or movement child. Requests capture the current leader and commit
with the dialogue/script transaction. Waiting, dismissal or travel invalidate
inapplicable pending work.

Ordinary Follow acquires a leader strictly beyond Chebyshev distance 4, or 7 when
spread out. It captures a Near range of 2 or 5 at initialization. A nearby player
does not make ordinary Follow push the NPC away. A separately accepted Spread
Out goal can separate a too-close NPC along the original quantized ray, requesting
range+1 tiles (six when spread out). Completion ends that goal. The flag continues
to affect later Follow acquisition.

The parent Near-wait retry is 100 native milliseconds, represented as 800 game
milliseconds on the shared 8× clock. Initial scheduling uses five game milliseconds.
An active movement child keeps its captured range, gait, path and steering across
logical tile crossings. Stay Close affects a later initialization rather than
rewriting a child in progress. Nested NPC-led party simulation remains unsupported.

## Motion and rendering

The authority loads all eight rotations of source Walk and Run ART motion from
converted `Meta.json` and `Stage.json`. Clip metadata and signed frame deltas enter
the content fingerprint. It never substitutes a constant tile velocity or a
guessed Run multiplier. Private converted source artwork remains local.

The reviewed ordinary speed comes from effective Dexterity, its extraordinary
bonus and native limits. Native Walk/Run frame cadence uses the original integer
tables, truncation and delay clamps. The first update is due immediately and
increments the ART frame before applying that frame's motion. Logical occupancy
can cross into a tile before reaching its center. A saved crossed phase retains
the sub-tile offset until the original directional center predicate succeeds.
Straight continuation preserves frame phase and overshoot; turns and normal
path completion have explicit native centering rules.

Source worlds request a 25 ms host tick interval, or a smaller configured interval.
The client renders the announced frame and screen offset. It does not extrapolate
source collision or advance native frames independently. Idle source poses use
Stand; original idle/fidget selection is outside this slice.

Protocol 7 NPC rows always contain `id`, `location`, `movement` and `sourcePose`.
An ordinary authored NPC uses `sourcePose:null` and its existing movement segment,
with an explicit `mode`. Source-policy NPCs use `movement:null` and:

```ts
sourcePose: {
  screenOffset: [number, number],
  direction: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7,
  animation: null | {
    mode: 'walk' | 'run',
    frame: number,
    frameDurationMs: number,
    elapsedFrameMs: number,
  },
}
```

## Near and authoritative effects

Original Near tests the leader's native floor/facade blocking causes and one
quantized adjacent traversal, with ordered cardinal subedges for a diagonal.
It retains the first blocker's original type. A non-wall first blocker can mask
a later wall; generic line of sight, combined occupancy and wall-only scans
cannot replace this predicate. Flat objects, Scenery.UnderAll, offset-derived
insertion keys and Wall/Portal ordering are handled by the source kernel.

Closed portal permission can invoke Unlock slot 3 transactionally without Use
or opening the door. A later movement action performs the supported opening.
Script faults roll back script effects; a completed script veto retains permitted
effects. Reentrant party, teleport or Off changes prevent stale AI placement.
Unreviewed portal/life/geometry cases produce explicit diagnostics.

Native lazy-sector insertion history cannot be reconstructed from eager JSON
loading. Equal native insertion keys use the runtime's stable ECS insertion
history. Route planning, player-route priority, multiplayer reservations,
conversation suspension and connected follower arrivals are modern engine
policies. This delivery does not establish full original path selection, Wine
timing parity, crowds, fatigue costs, polymorph, spell speed modifiers, follower
combat or campaign coverage.

## Persistence and evidence

Checkpoint schema 25 / rules v31 stores source AI state 6: accepted requests,
goal/child state, path index, frame deadline, offset and crossed phase. The world
AI wrapper remains version 2; ordinary authored profiles retain AI state 4, and
the earlier explicit hybrid follower policy retains state 5. Source membership
and spread flags remain in the world-owned original social ledger. Old development
saves reject; migrations are not maintained.

Tests use synthetic owned clips for scheduler, collision, aliasing, cancellation,
checkpoint, rollback, server/client validation and rendering behavior. Private
read-only executable research covers original 45F600/45F5C0, Follow/Spread Out
goal tables, Near traversal, 42E9B0/42EE90/42EF60, 437990 and ART frame movement.
The source input archive, executable and previous frozen candidates are preserved.
Actual-source host and native desktop witnesses are recorded separately from
owned tests; neither implies full campaign or reference-game parity.

The verified delivery passes all **1,525 Node tests**, **116 rendered UI cases /
1,000 assertions**, strict TS7 checks for 644 authored source/declaration files
and production builds, including all 2,399 private converted scripts. The actual
source host witness covers pending/active fresh-host restoration and SC during
a captured movement child. Native desktop acceptance covers 88 inputs, 16 Walk
and 16 Run rendering samples, 79 logical crossings and an exact moving checkpoint
restore at frame 6 / offset [-5,2]. The owned creation/combat/inventory/travel/lifecycle
regression passes 68 native inputs. Application errors, failed requests and
Sogg privacy errors are empty. Earlier failing fixture and timing-race reports
remain preserved with the successful evidence under ignored
`local-data/test-results/2026-10-15-follower-orders/`.
