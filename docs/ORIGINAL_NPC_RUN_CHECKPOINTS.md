# Queued NPC Run checkpoints

Current saves use **schema 58 / rules v80**, with **protocol 19** unchanged.
The declared movement factory persists every admitted Source owner in one
aggregate group. The schema 57 / rules v79 delivery introduced the complete queued
process continuation contract; its original-map and retained-process evidence
is preserved [below](#verification-status) for that dated scope. Neither format
imports original native Saves. Default worlds still do not enable queued NPC
movement, and the optional Script host does not grant unreviewed goal writers.

## Declared movement registry

The new top-level `originalNpcMovement` field is null for default and legacy
selected profiles. The paired `source-critter-motion-v1` /
`source-critter-scripted-movement-v1` profiles instead save exactly:

`{version:1, profile:'source-npc-movement-registry-v1', budget, actors, externalOrder}`

`actors` contains the complete initial declared roster, sorted by Source path.
Each row is `{sourcePath, motion, run}`; its Queue subimage omits `budget`, which
appears once at the outer level. The strict decoder reconstructs a detached
numeric Queue image for the existing parser, then joins each actor identity.
The World checks exact roster membership, actual actor allocation and service
owners, content identities, candidate locations and common cell/event/scratch
conservation. A missing, extra, reordered or foreign row cannot silently restore
a subset. Both moving and idle declared actors remain in the image.

`externalOrder` records actual first interrupt-call order for the exact set of
actors retaining external cleanup. It is not sorted by actor or inferred from
MAIN events: a cleanup head can retain reverse-cleanup work after cancelling
its event. Restore keeps this order. The central drain completes any genuine
in-flight event first, then resumes the external head through its retained
boundaries before choosing another owner. This deterministic retained-boundary
policy does not claim that original native external calls yielded.

Legacy `originalNpcMotion` and `originalNpcRun` fields remain for the selected
profile; they are null for a declared cohort. Singular World getters and
checkpoint/finalizer methods are sole-owner compatibility wrappers, never a
pick-first alias for multiple actors. Protocol 19 needs no new client command.
There is still one retained movement payload per actor. Automatic event 10 /
Heartbeat 19 agenda production and same-actor Motion/turn arbitration remain
unsupported; restoring several owners does not enable those producers.

## State and API contracts

The existing Core
[`snapshotOriginalAnimationScheduler` / `prepareOriginalAnimationSchedulerRestore`](../@openarcanum/agate/src/server/authority/OriginalAnimationScheduler.ts)
entry points stay idle-only. The separate `checkpointOriginalAnimationScheduler`
and `prepareOriginalAnimationSchedulerCheckpointRestore` preserve a committed
idle **or pumping** image: MAIN, PENDING and inFlight stay separate and ordered;
the pump event count, 501-event cap, event accounting, allocation generations and
all 216 physical scratch rows survive. The before-state may also be pumping.
The decoder does not sort events, merge PENDING, consume an event or finish a
callback. Restore remints private runtime keys.

The [`Queue image`](../@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue.ts)
retains active/flags/current state; every goal frame and its scratch; all 200
path bytes, cursors, owners, endpoints and limits; intermediate target; frame
interval; due time; and the complete native process. That process includes its
origin, phase, accepted clock, event deadline, callback count, control/delay,
yield state and cleanup cursor. Event, budget interruption and external cleanup
remain distinct. An inactive event-origin post-free tail can still own the
in-flight event until its last boundary finishes.

Queue-local lifetime generations and counters are separate from the Core's
physical-slot generations. Saved numeric cell membership is joined to fresh
keys from the genuine common restore candidate; the saved object never grants
an actor, callback, provider or clock capability. Physical scratch stays with
its actual slot, including unused history. No reused slot is recolded.

The [`Motion image`](../@openarcanum/agate/src/server/authority/AuthorityOriginalNpcMotion.ts)
retains logical location, locomotion frame/deadline, current native artwork word,
segment state and private screen offset. Real Source content, ART, Resources,
Reference allocation and input bindings must still match. Raw source supplier
offsets remain `[0,0]`; the private offset restores only through Motion and the
light/public-pose projections.

The search-throttle image saves signed count/elapsed and relative window age,
including an initialized zero anchor. Checkpoint downtime is excluded by an
explicit modern rebase policy; this is not a claim about the original save
format. The actual atomic PlanningImage/Search path preserves the initialization
field, while existing three-field numeric callers keep their prior contract.

The Source host quantizes accepted real ingress once as
`q = min(250, max(0, round(elapsedMs)))`, before Script and the common animation
clock scale time by eight. Core keeps its separate native remainder rule: at
most four milliseconds remain buffered; a larger sum advances by
`min(sum,250)*8` and clears that remainder. Script and Core need not have equal
per-ingress deltas or equal absolute clocks. This quantized host ingress is an
explicit modern policy, separate from native timer-origin or save-format parity.

## Transaction and runtime boundaries

The aggregate restore reserves every real Route, prepares all Queue candidates
before Motion candidates, and deduplicates shared Inputs by actual owner. One
Source generation, common Core restore and planning-budget restore authorize
the complete roster. The relative budget age anchors once for the whole group.
A successful child rewind or publication is not replayed when a later child
fails; held release tails advance only after that child succeeds. Route, Queue
and Inputs remain quarantined until actual Source publication or complete
outer physical rewind. Whole-roster disposal preflight reviews pending state
across all owned services before any row is retired.

Save/Load requires pause, centered idle controlled-PC motion and no outstanding
owner work. Any declared NPC Run may be active or have a committed retained
process. Actual Source generations and candidate references/resources authorize
the full restore. Core installs before the lane/derived-world consumers; failed
application logically rewinds under quarantine, then releases only after outer
Resource, Manager, ownership and physical placement rewind. A successful commit
retires old keys; a failed restore preserves the old state and permits retry.

A rewind may retain a future generated NPC physically while excluding it from
the restored Script object universe. Route roster review reads genuine
allocation metadata by exact actor identity; it omits only a reviewed inactive
allocation that remains Off. An active Off NPC still receives the ordinary
stationary pose and candidate-Off checks. Metadata inspection never grants
execution or activates the retained graph.

Decode, installation and publication do not replay a physical callback, native
random draw, timer SCR or Float effect. A restored pumping image has already
accepted its Script/calendar tick. It remains frozen while paused; Resume drains
that old pump before accepting a new clock or running scheduled SCR again.

Same-epoch registry registration is independent: it still requires
`process === null` and no pending Queue/Route work. Full registry changes with
new Actor or normal Casting work in the same draft remain unsupported. The
admitted spell lane keeps its reviewed empty-FX/projectile-absent scope; imported
native queues, competing NPC word writers and unreviewed scratch overlaps are
not added by checkpoint persistence. Casting/Actor checkpoint payloads retain
their own process restrictions while observing a foreign Run continuation.

## Verification status

The following receipts establish the historical schema 57 / rules v79 selected-owner
delivery. They do not by themselves establish the new schema 58 multi-owner
factory or its complete-roster restore.

The closed [original-map socket result](../local-data/test-results/2026-10-23-npc-run-checkpoints/attempt1/source-checkpoint5.json)
and [TAP log](../local-data/test-results/2026-10-23-npc-run-checkpoints/attempt1/source-checkpoint5.log)
pass one end-to-end case with unchanged inputs. It checks active Save at private
offset `[-30,0]`, two malformed-image atomic refusals, real fractional ingress,
a late physical restore fault with undo and retry, and successful same-server
and fresh-server active Loads. Both restored routes finish in 11 accepted pumps
at centered Stand `[84186,90107]`, with 13 scheduled / 13 consumed events, zero
cancellations and one free. Three server boots also cover completed-save fresh
Load and idle observation without replay. This socket case captures a scheduled
midgait state; it is separate from the retained in-flight process evidence.

The separate [retained-process result](../local-data/test-results/2026-10-23-npc-run-checkpoints/attempt1/retained4.json)
and [TAP log](../local-data/test-results/2026-10-23-npc-run-checkpoints/attempt1/retained4.log)
pass five genuine Source-generation cases: control-phase inFlight restore into
same/fresh owners; external cleanup with a retained future deadline; inactive
post-free event tail; late apply quarantine, outer undo and retry; and valid
independent numeric lifetime history adopted through fresh actual Core keys.
The last case is a restore-image test, not live cross-lane arbitration. These
five cases are included in the final focused batch below and are not added twice.

The closed [final focused batch](../local-data/test-results/2026-10-23-npc-run-checkpoints/attempt1/final-focused-batch.json)
passes **351 cases across 23 fresh files**, with no failed, cancelled or skipped
cases and unchanged inputs. Together with the one original-map socket case,
that milestone totals **352 cases across 24 files**. Earlier narrower and
failed attempts are not added to this count; failures remain diagnostics with
zero accepted carry, including the sandbox loopback refusal.

The closed [production build2 result](../local-data/test-results/2026-10-23-npc-run-checkpoints/attempt1/build2.json)
and [log](../local-data/test-results/2026-10-23-npc-run-checkpoints/attempt1/build2.log)
pass all TS7 typechecks and production engine/UI, desktop, converter and GUI
stages, followed by compilation of 12 owned and 2,399 private scripts. Its 1,572
input pins remain unchanged. Build1 reached its final script-build stage but
stopped at sandbox `EPERM`; it is a retained diagnostic with no full-build pass.
There is no fresh GPU/native UI, original-save parity, campaign completion or
performance certification.

The preceding schema56/rules78
[shared-runtime receipt](../local-data/test-results/2026-10-23-shared-animation-live/attempt1/verification.json)
and [review archive](../local-data/test-results/2026-10-23-shared-animation-live/attempt1/review-archive/index-final.json)
record 200 focused cases in 14 files, three original-map cases (203 overall)
and build3. They proved a six-tile Run, mixed Salve/Run and selected turn restore
under that earlier implementation. Its six-tile saves ran before Run binding;
bound-Run checkpoint refusal was then intentional. Those receipts do not prove
the new continuation restore path. The
[native cap assessment](../local-data/research/2026-10-23-shared-animation-cap/assessment-attempt1/review.json)
remains evidence for the clock-domain boundary.
