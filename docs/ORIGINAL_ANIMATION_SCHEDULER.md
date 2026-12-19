# Original animation scheduling

The enrolled Source Actor lane now supports423FF0/44E160 force-cancellation,
including real shared-event cancellation, reverse goal cleanup and slot release.
It differs from priority interruption through flags8002h and the force-abort
continuation origin. Genuine partially advanced William turns, applied undo,
late-fault rollback and fresh active/idle checkpoint restores are covered under
rules143. Other lanes and complete living NPC destruction retain their own
cleanup requirements. See [scope and evidence](ORIGINAL_ACTOR_SCRIPTING.md#forced-actor-animation-cancellation-for-live-destruction-2026-11-13).

The Source world now owns one allocator, clock and event queue for the admitted
spell, actor-turn and NPC-run lanes. Fixed adapters retain their genuine Source
owners and private allocation keys. Their former independent clock and drain
APIs refuse once bound. This covers selected native goals, not complete
animation or combat behavior.

## Implemented foundation

`OriginalAnimationScheduler` owns 216 physical cells. Spell, turn and run cells
compete for the same first free index. Each allocation receives a generation,
allocation serial and private runtime key. An inert cell remains occupied;
consuming an event does not implicitly release it. Cancellation removes queued
events for the exact allocation. Release requires no queued or in-flight event.

The allocator and event ledger support prepared application, rollback and
publication. A discarded allocation key cannot become valid when an index,
generation and serial are reused by a retry. Save images preserve physical
cells, generation counters, explicit queue order, clock and event accounting;
restoration creates fresh runtime keys.

All 216 physical slots also retain their native path history, including unused
direction bytes, cursors, limits, extra target and frame interval. Allocation
resets the proven owner-depth and maximum-step fields; free resets path flags.
A Run reads the bank of its actual newly allocated slot after arbitration.
Reusing a slot through a turn or the admitted empty-FX spell profile preserves
the remaining history. This bank commits, rewinds and saves with the allocator.
Cold initialization is not repeated for reused slots.

The selected `OriginalSpellGoalEngine` can bind to external allocation and
clock ownership during fresh startup. In this mode it executes one supplied
due spell cell, retaining the existing goal73-to-goal27 interpreter and native
cleanup. Its local allocation, pump and clock APIs refuse. The genuine host
must join its private goal keys to the common allocations and events. Plain
slot/serial/clock data alone confers no Source or gameplay authority.

The standalone spell path also corrects initial equal-deadline ordering:
newer MAIN insertion executes first, including after physical-slot reuse or
legacy serial wrap. This path does not admit callback-time insertion or replace
the common scheduler's pending queue.

## Native ordering

The local executable and cached Ghidra analysis establish these boundaries:

| Original routine        | Recovered behavior                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `0044CCB0`              | One first-free 216-cell animation array, stride `0xD38`                                             |
| `0044D730` / `0044D926` | Initial event after 5 native units; event discriminator 1, clock domain 2                           |
| `0045B8C0` / `0045BB40` | Insert before equal deadlines; callback-time ordinary insertion enters PENDING                      |
| `0045B370`              | Pop MAIN before execution, retain the pumping flag during callbacks                                 |
| `0045B750`              | Pop PENDING heads and reinsert into MAIN after pumping                                              |
| `0045B820`              | Explicit immediate insertion bypasses PENDING                                                       |
| `0044D2F0` / `0044D340` | Scan eligible live physical slots in ascending order, resuming after the previous index             |
| `0044E830`              | Test compatibility against only the first eligible actor slot, using the requested header's aliases |
| `00423300`              | Scan eligible actor slots for a ROOT header with field `+8` equal to zero                           |
| `00424070`              | Stop interruption at the first actual refusal; earlier successful cleanups remain                   |
| `0044E2C0`              | Termination of the executing cell defers cleanup until its callback returns                         |

Actor-slot eligibility requires the active bit, no termination bit, a live
native slot word, nonnegative frame depth and the matching object handle.
Compatibility reads the root; interruption priority reads the current top
frame. Priorities 2 and 3 permit equality, while other priorities require a
strictly higher value. Header `+8` and raw cleanup mode have separate rules.
`OriginalActorGoalSlots` preserves these distinctions as numeric operations;
the views grant no actor, allocation or cleanup authority.

The live turn adapter now uses these rules with genuine actor references and
same-draft common-cell key, slot, generation, allocation serial and subject
checks. Marking the executing turn preserves its process and event ownership,
but excludes it from subsequent eligible-slot scans. Another turn can then
acquire a different physical cell. Ordinary external cleanup and installed
rollback retain their existing real owners. Unknown same-actor external lanes
still refuse until their typed cleanup adapters are joined; this does not yet
combine Motion and turn word ownership for the same actor.

MAIN insertion before equals makes equal idle insertions newest first.
PENDING insertion and its subsequent head-by-head merge invert the group twice:
equal events created during a callback retain their creation order ahead of
older MAIN ties. A universal `(deadline, -serial)` sort cannot represent both.

The common scheduler models MAIN, PENDING and one exclusive in-flight event
explicitly. The in-flight event can survive several committed interpreter
boundaries; another MAIN event cannot interleave. Ordinary callback insertion
waits for the next pump, even when its deadline is already due. Explicit
immediate insertion becomes eligible after the current callback finishes.

The outer native event counter spans three clock domains. It stops a domain
after the 501st processed event, logs the copied event through `0045CC10`, resets
the counter and proceeds to the next domain. Ordinary domain transitions retain
the count. Fresh extraction of `0045CC10` confirms that it formats diagnostics;
it introduces no queue clearing or requeue. The animation descriptor takes the
integer formatting branch. The common kernel currently models clock2 alone,
starting its count at zero; its 501-event limit is therefore a bounded host
policy, not a reproduction of preceding-domain work.

## Explicit engine policies

Clock2 advances at eight native units per accepted millisecond, with the
greater-than-4ms clock-update threshold and 250ms clamp. Source pause freezes both the clock
and its remainder and executes no queued callbacks. Retail's held-clock loop
can still process already-due events; that behavior is not claimed here.

Runtime generations, safe integer exhaustion checks, a 4,096-event capacity and
strict JSON save images are modern lifecycle and resource policies. They do
not imply those exact safeguards existed in the original executable.

## Authoritative runtime integration

The actual Source World retains the common owner and fixed genuine
Casting/Actor identities and each declared Run Queue identity. One scheduler
plan belongs to an actual Script draft. It seals after lane and physical-world preparation, applies before the
derived world and publishes last. The outer host receipt preserves Source
quarantine until earlier item/ownership participants have physically rewound.
No copied provider tuple or callback registry grants a writer.

Source timer processing accepts the common clock and enters its pump before
scheduled SCR callbacks. Their ordinary events enter PENDING. The default
ScriptEngine order remains unchanged for other worlds. A separate synchronous
host-finalization scope authenticates closed drafts and reads their final Off
candidate without reviving gameplay methods. Actor words and input leases
remain distinct from animation-cell allocation; Source, Resource and Off checks
remain in force.

Shared restore joins every payload to its exact common cell, allocation
serial and deadline, including inert and overdue cells. A spell queued at 165
remains valid at clock200: recomputing its deadline as `currentClock + 5` loses
valid state. Existing run/reference checks and physical Source generation
reservations must also pass. Saved lane-local counters are not substitutes for
the common allocation history.

Current checkpoint **schema 58 / rules v80** adds the declared movement
registry in `originalNpcMovement`, with one budget image, complete sorted
per-actor Motion/Queue rows and actual external cleanup call order. Legacy
selected profiles retain their singular fields; cohort saves set those fields
to null. All rows still share this one 216-cell ledger, clock and event ordering.
The schema 57 / rules v79 delivery added the complete bound Run continuation image.
Protocol 19 is unchanged, and older development saves reject. The existing
`snapshotOriginalAnimationScheduler` / `prepareOriginalAnimationSchedulerRestore`
contract remains idle-only. The distinct
`checkpointOriginalAnimationScheduler` / `prepareOriginalAnimationSchedulerCheckpointRestore`
contract preserves committed idle or pumping state, including MAIN, PENDING,
inFlight, the current pump count and cap, all physical scratch and event
conservation. Restore creates fresh private keys without finishing a callback
or merging a pending queue. A pumping before-state can also be rewound.

The Queue image retains its full frames, path and event/budget/external process;
Motion retains logical position, current word, frame and private screen offset.
Actual Source generations and candidate cell identities authorize installation;
saved scalar keys do not. Source remains paused with the controlled PC centered
and idle. A restored pump drains before the next accepted clock or scheduled SCR.
The search-window age excludes checkpoint downtime as an explicit modern policy.
See [NPC Run checkpoints](ORIGINAL_NPC_RUN_CHECKPOINTS.md) for fields and limits.
The schema 57 original-map socket checkpoint case and five genuine retained-process
Source-generation checks passed; their distinct scopes are recorded in the
[checkpoint evidence](ORIGINAL_NPC_RUN_CHECKPOINTS.md#verification-status).

Same-epoch registration is a different protocol: it can retain a scheduled Run
only when `process === null`; pending Queue/Route work and unfinished native
processes still refuse registration. Full registry changes combined with new
Actor or normal Casting work in one draft remain unsupported. Ordinary clock
drafts, separate committed requests and same-registry item updates are distinct
supported paths.

A genuine in-flight event always continues before another owner. With none in
flight, external Run cleanup follows the saved actual first-interrupt call
order, retaining the same head until it finishes. Cancelling its MAIN node does
not remove that continuation from the order. This modern retained-boundary
policy permits several actors' cleanups without inventing a native yield or
using actor-path/MAIN order as a proxy. Interrupting the executing Run instead
sets its deferred flag, preserving the process and callback budget. Neither
path fabricates event consumption. The central finite step selects the genuine
head and exact per-Queue subject itself; callers supply no cell or callback.

## Verification and local evidence

The final focused batch passes 351 cases across 23 files, including the five
genuine Source-generation retained-process checks. One actual original-map socket
case passes same/fresh active-route and completed restoration, bringing current
coverage to 352 cases across 24 files with no failed or skipped cases. Earlier
diagnostic passes are not added again. Full production build2 passes all TS7
checks and engine/UI, desktop, converter and GUI stages, compiling 12 owned and
2,399 private scripts. Build1's final script stage stopped at sandbox `EPERM`;
that attempt is diagnostic rather than a full-build pass.
The preceding 200-case suite and its schema56 receipt remain historical evidence;
no new GPU/native UI, original-save parity or performance acceptance is claimed.

The remainder of this section records the preceding schema56/rules78 delivery.
Its acceptance applies to that earlier implementation, including its bound-Run
checkpoint refusal.

Owned tests cover cross-lane capacity, tie ordering, pending insertion,
in-flight continuation, cancellation, restore, counter limits and rollback.
Additional composition checks run actual selected spell payloads with the common
scheduler through `prepareAuthorityWorldCommit`, including a late apply fault
and retry. These are interpreter/transaction checks, not original-map or pixel
acceptance of shared scheduling. Genuine Source owner tests additionally cover
clock acceptance, event continuation, external/current interruption, Off refusal
and rollback. That delivery passed 200 focused cases across 14 files and
three original-map cases in three files (203 cases overall), plus production
build3. Its SourceTurn case passed active/completed fresh-server
Save/Load, failed restore/retry and genuine item-birth/common-clock rollback.
The earlier pre-final `source-clock3` Actor/Salve result remains historical:
three runtime files changed afterward, so it is not counted as current proof.

A derived Source4 scene passes real public Salve slot0 alongside a two-tile NPC
Run in slot1, equal-time MAIN ordering, pause/resume, actual movement, standing
cleanup and exactly one heal. Its only content changes are the declared player
spawn and omission of the owned Float declaration to avoid a competing NPC word
writer; retail rows remain unchanged. A separate complete six-tile Run passes
event conservation and preserves its Gold/Key Flags, ordinary movement/rotation
and same/fresh idle checkpoint baseline. Those checkpoints run before Run is
bound; the bound-Run save refusal remains checked after completion. The six-tile
portion drives the genuine common clock and fixed World dispatcher explicitly;
it does not activate a public Source SCR RunTo host or default scheduling.
These bounded routes do not establish campaign coverage or responsive cadence.
The earlier native GPU receipt belongs to the previous scheduler and is not
renewed by the current headless checkpoint checks.

Results are recorded in the [delivery receipt](../local-data/test-results/2026-10-23-shared-animation-live/attempt1/verification.json)
and [durable review archive](../local-data/test-results/2026-10-23-shared-animation-live/attempt1/review-archive/index-final.json).
The [native cap assessment](../local-data/research/2026-10-23-shared-animation-cap/assessment-attempt1/review.json)
retains the exact primary closure and the single-clock policy limit.

Private original-game evidence stays local:

- Queue/allocator bodies and PE joins:
  `local-data/test-results/2026-10-23-shared-animation-live/attempt1/review-archive/shared-animation-owner-stock-primary-attempt3/`.
- Fresh `0045CC10` export and immutable cloned project:
  `local-data/research/2026-10-23-shared-animation-cap/attempt1/`.
- Byte-joined cap assessment:
  `local-data/research/2026-10-23-shared-animation-cap/assessment-attempt1/`.

No retail tables or executable fragments are redistributed by these tests.
