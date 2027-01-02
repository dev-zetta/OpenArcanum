# Native retreat planning before movement

The declared Native actor can now run the original retreat solver outside an
animation callback, then queue its returned destination through `433C80` in the
same authoritative transaction. Actual terrain, collision and actor ownership
remain in force. The automatic `4AC180`/`4AC6E0` fighting decision now calls this interface
through the paired Native owner. The owned packet10 scenario and its limits
are documented in [Source tactical retreat](NATIVE_COMBAT_AI.md#source-tactical-retreat-state410).

## Request scope

`planAuthorityOriginalSourceRetreat(world, native, threat, separation, draft)`
opens a genuine request on the paired payload. The request retains the actual
actor and threat allocations, Source input scope, current actor state, World
work and shared planning services. It returns the original count, partial
count, direction-buffer writes, rewritten destination and flags.

Request captures have their own private origin. A request must have no selected
animation event; a callback still needs its selected event. Neither a caller's
origin string nor a copied token can grant either role. Mutation callbacks keep
their existing separate authentication. Planning grants no direct pose setter,
replacement terrain, fake search implementation or alternate planning budget.

The existing complete planning image supplies original loaded-link order,
current HP/Off/art facts, terrain and collision. Flag `800` enters `41F6C0`
before the ordinary dispatcher gates and weighted search. It preserves all
original fallback directions, the rewritten destination and the caller's
partial-count semantics. A refused early range query keeps `800` cleared.
The weighted search count and elapsed budget remain unchanged.

## Transaction composition

The request enrolls its actual PC-leader operand before retaining the social
snapshot. Later run-to admission shares that genuine candidate. Selected
animation callbacks retain their existing lazy enrollment. The party snapshot
still rejects drift; it is not replaced with a permissive comparison.

A later `433C80` can interrupt Native idle and stage real presentation operations.
Its actual World finalizer supplies the resulting Ground transaction through a
private claim. Retained request images bind only that genuine rewind receipt.
After outer rollback restores Ground with a new epoch, the image rebases through
the authenticated receipt and checks the complete restored population again.
An arbitrary receipt or request cannot bypass the Ground epoch check.

A successful transaction publishes planning and the queued run together.
Rollback restores the original idle allocation, Native state, event queue,
social state, resources, lights, Ground and references. The actor and Source
defender retain separate pose owners. No client command or network capability
was added by this internal planner interface.

## Witnessed behavior

An actual loaded original-data World starts with its Native actor at LOCATION
`[90210, 84155]` and its threat at `[90219, 84164]`, distance 9. A separation-9
query returns count 0 and clears `800`. A separation-11 query returns two
steps, direction writes `[1, 1]`, and destination `[90208, 84155]` with `800`
restored. It uses real collision data; a straight-line destination is not
assumed by the harness.

The early query, successful query and combined query/run transaction each
apply and undo with all 15 captured state views restored. Repeating the combined
operation returns the same route and publishes a genuine goal-4 run. Its public
save and restore preserve all those views at native clock 992096. The weighted
budget remains count 1, elapsed 22 throughout; its wall-clock age advances.

A fresh World loads that queued save. Fifteen normal awaited 250 ms frames
turn and move the real actor to the planned destination, center its offsets,
and enter its own Native goal 2. Public Save/Load again preserves all 15 views.
Both scenes emit no diagnostics and tear down cleanly at a 512 MiB Node heap
and 8 MiB semi-space under the existing project limits.

Strict TS7 semantic checks and declaration emission pass. The first declaration
attempt failed allocation under the 1 GiB data limit; reducing Go's soft heap
target to 384 MiB and using `GOGC=50` passes without raising that hard limit.
Named regressions and the engine build are recorded in the private receipt.
Cached protected executable ranges supply the unchanged original solver and
run-to behavior. No new Wine, client-pixel or real-time performance acceptance
is inferred from these headless scenes.

## Fighting integration

The Source fighting adapter now uses this interface from the original action
dispatch. Preserve
`4AC6E0`'s saved random draw and `50000000` flag write, and `4AC7B0`'s distinct
flag clearing on adequate distance or failed search. Normal run-to refusal must
leave the retreat bit set. The ordinary mode-2 defensive-spell/surrender path
remains separate. Do not turn a test-selected separation or direct engine
request into a claim that automatic AI retreat has been witnessed.

## Automatic fighting bridge (state410)

The paired Native fighting action now preserves the original saved RNG,
`0x50000000` start and `0x10000000` clear, then uses this real planner and queued
goal 4 producer. Move refusal retains the retreat bit. No direct pose setter is
involved. The separate ordinary mode 2 defensive-spell/surrender path remains
unfinished.

An explicitly owned original-data mod fixture uses retail bowman packet 10;
the unmodified declared guard's packet 4 has zero combat separation. The mod
scenario verifies original fighting selection, all 25-view rollback, a queued
public checkpoint, fresh-process three-tile retreat, flag clearing and attack
resumption. A second fresh process verifies the arrived pose and active attack.
See [Source tactical retreat](NATIVE_COMBAT_AI.md#source-tactical-retreat-state410)
for the exact distinction between mod evidence, retail coverage and remaining
AI work. Cached Ghidra bodies 4AC180/4AC6E0/4AC7B0 were byte-matched again to the
protected executable for this integration.
