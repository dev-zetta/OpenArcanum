# Object terrain state and checkpoint restoration

The server preserves effective Wading state for all 18 admitted native object
types. Position refresh is not limited to characters: the original mode2 path
can also reach carried inventory objects. Resampling a saved position on load
would lose the last completed refresh, especially when DisallowWading preserves
an existing bit or a position is awaiting a queued refresh.

The mutable value is an instance-owned `terrainWading` override. Source files,
prototype flags and source provenance remain separate. The private terrain
service retains its older class name, `AuthorityCritterTerrainState`, because
it also supplies the existing public character projection.

## Private and public state

The terrain delivery introduced schema39 / rules v56; current checkpoints use
[schema42 / rules v59 with live object references and source-order state](ORIGINAL_RUNTIME_REFERENCES.md).
Both store `objectTerrain`, version2, with one
ordered `{id, wading}` row for each saved allocation. Hidden inventory items,
containers, scenery and other native types belong to this private state.

Protocol14 still publishes only `critterTerrain`, version1, for the existing
PC/NPC audience. A private item row does not authorize an inventory view, object
interaction, script invocation or client entity. Noncharacter identities are
rejected by the character projection.

Restore checks the exact candidate Manager registry, allocation leases,
components, prototypes and world membership. A pending allocation must belong
to the common staged registration. Physical registration and ownership install
before terrain state, and rollback restores the prior instance overrides.
Missing ordinary rows, extra rows, duplicates and unproved omissions fail.

Ownership can legitimately replace physical Base flags when restoring held,
dropped or destroyed items. Its checkpoint participant supplies a separate
proof for the exact before/after Flag objects. Terrain preflights run before
physical writes, and later guards check that participant's phase and mutation
epoch. An unrelated flag edit cannot masquerade as an ownership projection.

## Retained allocations after rewind

Rewinding before a birth keeps its allocation available for deterministic
replay. A retained allocation is not automatically an active saved object.

NPC checkpoints retain their complete source-copy graph declarations,
including inactive copies. When an older checkpoint predates such a graph,
the NPC birth host authenticates all eight omitted members and their creation
Wading bits.

Normal item, Container and Gold checkpoints save their active birth
declarations. Their hosts provide separate opaque omission proofs bound to
the exact live partition or restore candidate. Saving excludes only those
authenticated inactive futures; loading an older checkpoint resets retained
future allocations to their source-derived creation bits. The resulting save
can also load into a fresh world, where those future allocations do not exist.

Proofs are not saved and never enter the network projection. Copied tokens,
foreign registries, expired source scopes and reused pool allocations cannot
authorize omission. Current runtime Wading is not evidence of creation state.

## Script finalization time

Host finalizers receive a frozen, detached `ScriptFinalizationContext` with the
sealed candidate `gameClockMs`. Normal draft operations remain revoked during
finalization. This matters for delayed callbacks: a due script can be preparing
at a candidate clock ahead of the committed live engine clock.

Teleport, item finalization and object-consequence preparation share that
candidate time. Nested calls still finalize one outer transaction. Faults roll
back the candidate clock and effects; asynchronous host finalizers are rejected.

## Remaining position-refresh integration

These changes preserve state already reached by the engine and supply the
clock needed for queued requests. They do not connect the complete native
type32 queue to the live world. Mutable reference registration, complete
selection/render-word stages, captured presentation ordering, static recovery
queries and mixed native timer ordering remain separate integration work.

See [position notifications](ORIGINAL_POSITION_NOTIFICATIONS.md) and
[object lights](ORIGINAL_OBJECT_LIGHTS.md) for those boundaries and primary
executable evidence.

## Verification

The selected verification run passes 630 tests across 27 separately launched
files, with matching production-source hashes across the successful segments.
This includes all 18 native types, actual Container and eight-member NPC birth
worlds, held inventory, same/fresh restores, save after rewind, pool reuse,
private character projection, delayed script clocks, late rollback, network
commands, movement, jumps and the existing object-light authority integration.
Private receipts are under `local-data/test-results/2026-10-18-object-terrain/`.

The full TS7 production build passes for 1,043 authored files and 2,410 script
modules. A separate actual client/server run verifies movement, idle lighting,
travel and checkpoint rewind under the software test profile. The Bates game
smoke also passes with its default driver plus scheduling-only switches,
including movement, doors, containers, checkpoint load and pause, with empty
application errors and failed requests and a stopped local server. The earlier
unmodified-default first-frame stall remains a separate retained diagnostic.
