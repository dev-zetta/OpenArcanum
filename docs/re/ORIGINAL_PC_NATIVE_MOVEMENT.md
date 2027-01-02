# Native player movement

Public realtime Walk/Run requests use genuine native movement goals in the
declared Source Native profile. Conscious combat running now uses the actual
player fatigue and recovery owners; see [running fatigue](ORIGINAL_PC_RUNNING_FATIGUE.md).
Other movement profiles retain their existing paths. Gameplay remains
authoritative on the server; clients display committed poses. This is an
experimental engine slice, not campaign or visual parity.

## Requests and body ownership

| Request | Original constructor | Root | Physical movement | Path turn |
| ------- | -------------------- | ---- | ----------------- | --------- |
| Walk    | 4341C0               | 7    | 5                 | 53        |
| RunTo   | 433C80               | 4    | 5                 | 53        |

The World authenticates the actual PC, Native pair, inputs, CurrentAid and
transaction. Initialized request DATA and numeric goal IDs grant no actor or
physical write authority. The `pc-move` allocation owns its original common
path bank, notification captures, operands, deadlines and continuation state.
Generic lane registration cannot create this payload.

Native LOCATION is `{low: y, high: x}` for engine grid coordinates `[x, y]`.
Both constructors write LOCATION DWORDs12/13. Walk writes signed frame40 at
DWORD16; Run preserves its initialized minus-one value. Mutable destinations
remain separate from the initial request DATA.

The original first-eligible-slot compatibility query uses the requested goal4
header, including its aliases. Equal Walk destinations preserve state, path and
deadline. Run additionally sets the native running flag, including on an equal
destination. Changed destinations retain the allocation and set path flag4.

Goal5 uses the existing native PC motor, original artwork deltas, collision
queries and prepared Ground/light/position services. A movement-owned53 turn
preserves gait, animation frame and offsets. Finishing that turn does not imply
the body is centered: only genuine completed root cleanup can establish that
metadata. Original control50000006 pushes failure6; valid stacks include
`[4|7, 6]` and `[4|7, 5, 6]`, while orphan `[6]` is rejected.

The server keeps command bookkeeping separate from physical movement. The ACK
contains the accepted origin while the native planner owns the route. Actual
positions and animation arrive in snapshots; completion follows retirement of
the real allocation and arrival at its requested tile. The legacy independent
movement record does not drive this path. Public casting-busy checks remain.

## Inventory speed and interruption

Inventory-speed notification selects the actual first eligible root whose
header8 is zero. For a PC movement recipient, its genuine436F30 writer sets
slot flag80 without replacing the allocation, path or deadline. The pose fence
accepts only the actual World-owned moving body; independent motion remains
excluded. The next native update can recalculate its movement timing.

Retail dialogue can cancel an actual PC movement allocation through reverse
cleanup. Native42B090 establishes Standing and centers its own offset. Same-draft
target reads can observe that completed cleanup, with unchanged tile and the
correct World and motion owner. The finalizer can also join a PC cleanup with
an actor's word-only work around one Ground/light/overlay composition; unrelated
physical writers retain their own gates.

The earlier stationary PC53/speaker fix remains: only the genuine completed
World-owned turn admits a pending stationary target read. Supplying a World,
draft, copied path or numeric artwork word cannot authorize another writer.

## Checkpoints and verification

World87, Native23 and rules173 identify this integration; protocol48 retains
its wire format. Native saves include the real movement request, stack, common
allocation, path bank, body word, offsets and timing. Restore rebuilds the
private owners and rejects obsolete or inconsistent layouts.

Original-data socket checks exercise:

- Walk and Run, real body offsets and tile crossings, destination changes and
  command completion.
- Repeated destinations preserving the actual allocation, path and deadline.
- Genuine inventory notifications, duplicate notifications and committed undo
  restoring all54 checkpoint sections.
- Pause and same-server active/ended restoration. A longer walk continues
  across fresh-server loads through unmodified checkpoints, preserving all54
  sections on each restore and reaching its final destination.
- The actual agent1330 heartbeat interrupting walking. Its real world finalizer
  commits and undoes cleanup, then a second preparation faults after physical
  application. Six authenticated snapshots return to their previous hashes:
  Native, actor animation, overlays, lights, scripts and Resources. The test
  keeps the normal heartbeat order and uses the native overlay snapshot path;
  it does not bypass the public save pause guard.

Long checks run sequentially in bounded processes using project-local scratch.
The interrupted CPU-limited replay remains diagnostic evidence. Successful
checkpoint segments establish the continuation result without raising limits.
Boundary tests separately check initialized DATA, stack shapes, scheduler
ownership, snapshot rejection and independent-motion exclusion.

## Moving buff expiry (rules172 milestone)

An original-data regression publicly picks up and uses Invigorator189 on the
selected player, then keeps one genuine Run4 allocation active by retargeting
between nearby tiles. The original480000 game-ms timer is never shortened or
rewritten. All25 effect318 entries persist before its deadline; real native
turns, body offsets and tile crossings continue between checkpoints.

The frozen previous candidate fails at the natural deadline: reverse1136
playback incorrectly requires the player's standing artwork. The cached
Ghidra export of00503EA0, checked against the protected executable bytes,
shows that its Critter race selector ignores animation and frame bits.
That correction admitted authenticated selected-player Stand/Walk1/Run6
words. The current [combat-running integration](ORIGINAL_PC_RUNNING_FATIGUE.md)
uses the genuine CurrentAid action owner and also admits captured Default1
artwork, retaining body, equipment and actor restrictions. CurrentAid owns
the actual word; a numeric selector alone grants no write or playback rights.

The corrected candidate resumes the exact, unmodified pre-expiry checkpoint.
At game clock480440, the25 modifiers disappear while the same allocation and
running body remain active. Both reverse1136 lanes finish by486440, and the
maximum HP/FT return from55 to30. Pause preserves all54 checkpoint sections.
The complete replay comprises22 successful bounded segments and21 fresh-server
restores. Pre-expiry and corrected-expiry segments use separately pinned engine
bundles; the failed old expiry segment is excluded from acceptance. The patch
changes no checkpoint layout or stored-state interpretation in the existing
unreleased rules172 integration.

The regression lives in
`@openarcanum/agate/tests/authority-source-moving-buff.test.cts` and requires
the opt-in original-data fixture. Retail assets and private checkpoints remain
ignored. This server replay establishes no additional rendered pixel result.

## Remaining work

- Zero-fatigue unconsciousness, knockdown/death/Off cancellation while moving
  and turn-based action accounting need their defining PC transitions. The
  conscious realtime combat-running slice uses the genuine PC fatigue writer.
- Move broader interaction approaches and script-controlled PC movement onto
  their defining native actions.
- Broaden collision, sector, Portal, Vault, Trap and slippery-terrain scene
  coverage. Numeric handlers or stack support alone do not qualify those cases.
- Verify client pixels against Wine and qualify native rendering/performance.
  These server checks establish no new GPU, audio, camera or FPS result.

## Standalone combat walking, 2026-11-18

Rules207 enables the public Walk command while the independently controlled
Source player is in unarmed combat stance. The player uses its actual installed
Server, Motion, CurrentAid, References, Ground, terrain and Portal services.
It does not require a declared Native combat NPC. Noncombat standalone movement
keeps its existing route; the Native combat profile keeps its Walk/Run owners.

The original Walk7 constructor interrupts combat idle in the same transaction
that allocates movement. Goal53 turns toward the path; goal5 drives the original
walk artwork and tile crossings. Successful root cleanup retires the movement
allocation and the original post-interruption tail requests combat idle again.
The combat bit remains set throughout. Server acknowledgements and completion
refer to the actual common allocation, rather than a parallel movement record.

Planning observes the genuine enrolled actor artwork registry, including the
follower's current word, through read-only leases. No fabricated Native peer or
function-string provider is installed. Finite Source Scenery writer checks,
collision, Trap queries, jump-map coverage and tile-script services retain their
existing restrictions. Source resource planning now captures the admitted
NoFlee and three Social markers; unknown flags and changed captured values still
invalidate a reservation. The same Source resource validation remains required.

Normal allocating registrations, including original generator births, renew
movement operand leases against the actual new registry. They preserve the
same common key, request, path bank, deadline and physical state. This is a
same-epoch runtime renewal, not an active-movement save codec.

The focused original-data replay exercises public movement, original turning,
artwork/Ground word agreement, generator registration, pause/resume, arrival,
combat idle restoration and retained checkpoint restore. Construction commit
undo and a late transaction fault restore all54 checkpoint sections. Separate
checks cover independent planning words, foreign/disposed leases and Source
resource flags. The replay uses an authored inn spawn and excludes compatibility
heartbeats1330/1338; it is not full campaign or rendered/Wine acceptance.

Standalone combat Run remains explicitly refused until its fatigue/damage
owner is independent. Active movement checkpoints remain refused; saving after
arrival is supported. Longer-route performance remains open: the two-tile
original-data replay reached the fixed285 CPU-second limit, while the bounded
one-tile lifecycle completes under the unchanged caps. This establishes engine
behavior, not interactive responsiveness or general combat/door/Trap parity.
World90, PC-world3, Source combat1 and protocol49 retain their layouts; rules207
rejects incompatible earlier checkpoints.
