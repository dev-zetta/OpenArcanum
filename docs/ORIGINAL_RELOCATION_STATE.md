# Terrain and townmap state after relocation

This delivery connects destination Wading and the controlled character's
townmap discovery to the existing authoritative travel transaction. It covers
script teleports and declared exits through that service. It is a bounded
placement substage, with modern atomic rollback, rather than a complete native
teleport or notification-32 implementation.

The native pending request, same-map movement and cross-map arrival paths have
different timing. Keeping those distinctions explicit prevents an immediate
modern state update from being mistaken for a reproduced native event queue.

## Native paths and ordering

All addresses below refer to the supplied executable SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The retained C and assembly are private local evidence. CE source was a
navigation aid; the branches described here are present in the executable
exports.

| Function                     | Established behavior                                                                                                                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `004D3380`                   | Copies a 96-byte teleport request into pending state. A pending request already marked for the local PC blocks replacement. It identifies the local PC and can invoke fade/render-lock delegates; it does not itself install the destination pose.                                             |
| `004D39A0`, same-map branch  | Walks the scheduled teleport list, skips objects whose original Inventory flag is set, performs cleanup, and calls `004EDF20` with each spatial object's scheduled LOCATION and zero offsets. It retains those native allocations.                                                             |
| `004EDF20`                   | In the examined local/offline branch, its final argument can select a local-PC call to `004B8CE0` before movement through `0043E770`. The complete origin/display delegate is not closed by this caller.                                                                                       |
| `0043E770`                   | Rejects Destroyed objects. Equal old/new LOCATION goes to offset handling `004423E0`. A changed LOCATION is installed with sector bookkeeping before `00444270`: mode 2 when the sector changes, mode 1 otherwise.                                                                             |
| `004423E0`                   | Updates offsets and associated spatial state, then calls `00444270` in mode 0. Equal LOCATION therefore has a render/invalidation path, without a terrain or townmap refresh.                                                                                                                  |
| `004D39A0`, cross-map branch | Serializes scheduled objects to destination `mobile.mdy` with Dynamic and Teleported flags and their destination pose, then retires the source instances. Destination loading and native allocation/reference reconstruction are separate work. Native failure here is not an atomic rollback. |
| `00410C50`                   | During map postprocessing, restores references as required, queues notification type 32 for each Teleported object, and clears its Teleported flag.                                                                                                                                            |
| `0043EAC0`                   | A nonnull current handle invokes `00444270` in mode 2. This is a queued position refresh, not the Teleport script event.                                                                                                                                                                       |

The pending request and mover are distinct from the current engine's
`ScriptEngine` teleport writes. The existing modern script host applies a
checked travel participant as part of committing a script transaction. This
delivery retains that timing; it does not reproduce the native pending-request
pump, serialization/reallocation, event delay or native pool traversal order.

### Relevant `00444270` suborder

The native function captures Base FLAGS and a render word first. Mode 0 clears
the examined transient render mask and invalidates; it returns before reading
LOCATION or executing terrain, townmap and script work.

For a nonzero mode, it captures LOCATION once. Unless the captured
`DisallowWading` flag (`0x04000000`) is set, it samples `004D71A0` and changes
Wading (`0x00020000`) only when the sampled state differs. DisallowWading
preserves the existing Wading state; it does not force a dry value.

In the ordinary non-editor path, a PC check (`0040DA20`, nonnull type 15) and
the exact local-PC check (`0040D9F0`) gate townmap discovery `004BE8F0`. Roof,
wall and camera delegates follow, then the PC jump-point request. Critter tile
Use follows those calls. Selected-object notification follows tile Use; mode 2
also reaches sector/follower work and lights before final render-word
writeback and invalidation. These stages use the captured LOCATION even when
intervening work changes other state.

The useful implemented relative order is therefore **completed placement,
destination terrain, controlled-PC townmap state, subsequent script work**.
It does not establish the missing roof, wall, selection, light or display
services, nor their full renderer parity. The separate
[source-backed jump adapter](ORIGINAL_JUMP_POINTS.md) adds the PC jump substage
with an explicit modern consumption boundary. See
[position notifications](ORIGINAL_POSITION_NOTIFICATIONS.md),
[terrain](ORIGINAL_POSITION_TERRAIN.md) and
[townmaps](ORIGINAL_TOWNMAPS.md) for the individual supported profiles.

## Authoritative placement contract

The travel participant captures the source map and LOCATION and distinguishes
a real relocation from an unchanged map and point. A map change remains a real
relocation when the numerical coordinates are equal.

After the checked party placement and map activation, and before the prepared
AI migration, it updates destination terrain for each actually relocated PC or
travelling NPC. Only the controlled PC can discover a townmap cell. Unchanged
map/LOCATION pairs skip these two substages; offsets and other existing travel
effects remain the responsibility of the placement path.

The services retain their real Manager allocation, world, component, prototype
and installed-pose checks. Destination SEC/tile/TMI coverage remains required
where the respective source-backed service is enabled. A missing source is not
silently interpreted as dry terrain, townmap ID zero or a discovered cell.
DisallowWading continues to bypass the terrain sample and preserve the current
instance state. Imported Base flags remain unchanged; effective Wading uses the
existing instance override.

Terrain and discovery are committed with placement. If a later participant
fails, they roll back in reverse order while the destination pose is still
installed, before placement and activation are undone. Rollback checks every
applied child's guards before undoing any of them.
A cleanup fault remains observable and blocks physical-placement undo while
destination-derived state is still retained. No private townmap
notification is delivered from an uncommitted preparation or a rolled-back
script. The committed travel snapshot's map/script epoch change expires the
owner's previous pane and causes a private refetch after activation. Discovery
cells and bitmap paths remain absent from observer snapshots.

This atomic boundary is intentional modern engine behavior. The original
same-map mover can execute callbacks during relocation, and its cross-map
writer can leave partial state on failure. This delivery does not emulate
those failure behaviors.

No extra destination tile, sector or follower scripts are invoked by this
substage. It does not enqueue or pump native notification 32. Existing movement
coordinator behavior, including captured LOCATION across a script teleport,
is unchanged by the destination state participant.

Checkpoint restoration bypasses relocation sampling. Saved Wading overrides
and saved character discovery are authoritative, including a previously unknown
cell occupied by the restored actor. Loading a save must not discover that
cell or replace its saved Wading with a fresh terrain sample.

This relocation delivery kept **schema 37** and advanced the content rules to
**v53**. The current [source-backed jump delivery](ORIGINAL_JUMP_POINTS.md)
uses **v54**, with schema **37** and protocol **13** unchanged. Client load admission
immediately expires pending townmap replies and displayed cells. Failed loads
refetch the surviving world, and successful load/map activation resumes private
reads after its busy and visual-readiness guards clear, without needing a Scene
frame to initiate the request.

The owned travel workshop includes two readable TypeScript waystones and
independently authored SEC/TMI/BMP data. Their ordinary Use handlers relocate
the PC to a wet camp cell and back to dry ground. The expedition's source
terrain is wet. The grayscale map tiles are owned fixtures, not retail images.

## Local evidence and rechecked pins

The primary follower-travel directory is
`local-data/research/follower-travel-2026-10-15/teleport-primary/`.
It contains `004d39a0.{c,asm}`, `004edf20.{c,asm}`,
`00410c50.{c,asm}` and `0043eac0.{c,asm}`;
`details/0043e770.{c,asm}` closes the same-map mover.

| Retained evidence                        | SHA-256                                                            |
| ---------------------------------------- | ------------------------------------------------------------------ |
| `teleport-primary/report.json`           | `38338288ed38f717d691e770ac66e1c5e3eec5a9055b6eefa13fd9d3e6103ab8` |
| `teleport-primary/executable-proof.json` | `6e036cb8a1a98bef7885f3f326e1aca9ebd793e14d2aa019874e8867de6f090d` |
| `teleport-primary/details/report.json`   | `f61d2ad369f43c83464e4be4b78d9048eccf8c7c0680cd35d6e109edeccaabf3` |
| `004d39a0.asm`                           | `69f42c6be3c722ffcdd95c066931900eca074613ba1cc72bef0607599f64aaa7` |
| `004edf20.asm`                           | `138b457ee7e153820773dc05e74f90710a7023e4d267086bcbae99f826d83486` |
| `00410c50.asm`                           | `f3cd6a7ad0a35fa57660faaff4e7eaa8d9388e9d03a76c154060cf809681d9b3` |
| `details/0043e770.asm`                   | `2c561f29738c86087d34f43ff85a863131210e6613ff65e7d5e429fc2bb861d1` |

The earlier directory
`local-data/research/travel-2026-10-14/ghidra/` contains
`004d3380.{c,asm}` and `00444270.{c,asm}`. Its report hash is
`534adc065d4032ec4bfb3030606da9c94bbcc727690d4fff72619d6d3c211683`;
the proof at `local-data/research/travel-2026-10-14/executable-proof.json` has hash
`6e229f1d4bb6c023a8e6a0eb6a20fcfb8a450a520021ac2f56467c93aaad57d0`.
The request ASM hash is
`a8c5f5d6ec2f2a6a57be27dc20247c7eb35d7d75de641490fb8a6ca8a452dac3`;
the refresh ASM hash is
`4d4e8c03c71588dc37a87c6456e0fff9eda81b5f0dd3097723823f9b4455de9d`.

Mode-0 offset handling is independently retained at
`local-data/research/original-ground-queries-2026-10-17/native-ground-runtime-primary-attempt1/004423E0.{c,asm}`.
Its report hash is
`a6f586b7c6f5d6a1da95b2b0b29fadaddd144af5e40703f8f02fe368b90d8fdf`;
the ASM hash is
`c8c161e66d99f1cca51f2ce0563d39df4edbab755ef7065d2fc0405d6ae2a47d`.
These local hashes were reread for this delivery; this documentation step did
not launch the original game, a debugger, Ghidra or another export.

## Runtime verification

These results describe the preceding relocation snapshot under rules **v53**.
They remain historical evidence; verification of the subsequent source-backed
jump delivery is recorded separately.

The final sequential run passes **666 Node cases across 47 selected files**,
with no failures, skips or cancelled cases. It covers destination wet/dry state,
equal-coordinate map changes, unchanged-pose preservation, travelling NPCs,
missing-source rejection and later-participant rollback. An injected terrain
cleanup failure verifies that both the relocation helper and its real travel
wrapper retain the failure through repeated preflight/rollback attempts, without
rewinding the physical destination underneath the retained terrain state.

The complete UI suite passes **136 cases / 1,182 assertions**. The full strict
**TS7 production build passes for 994 authored source/declaration files**, all
**2,399 retail modules** and **eleven owned modules**. The travel and creation
workshops each compile their editable relocation handler; ordinary builds do
not regenerate or overwrite those sources.

The actual visible Electron run starts the owned travel world, connects an
independent observer and exercises both waystones, an open-pane checkpoint
rewind, expedition travel and cached-map return. Its six recorded phases retain
the same player, world, Manager, maps and server connection. Effective/public
Wading and the attached sprite's presentation offset change together between
dry `0` and wet `15`, without changing the source flag. The first wet camp
arrival discovers cell 44 alongside cell 36; loading rewinds to cell 36 alone.
The expedition discovers its own cell 27. The returned camp displays its known
cells and current marker with decoded 80×40 owned BMPs. Observer snapshots
contain public Wading and no private townmap state, bitmap paths or private
townmap events. Application errors and failed asset requests are empty, and the
local server stops cleanly.

Start and pane controls use native pointer input. Use, travel and checkpoint
actions explicitly use the ordinary client API. Rendering uses the recorded
ANGLE/SwiftShader software profile. The final PNG was visually inspected and
is preserved before pane cleanup; an earlier runner overwrite and a restricted
Linux-sandbox startup failure remain diagnostic attempts. This run does not
establish hardware rendering, original executable/Wine pixel parity, the whole
Node suite, campaign coverage or the full queued native refresh handler.

The private raw receipt, screenshot and visual-review marker are under
`local-data/test-results/2026-10-18-relocations/run9/`.
`verification.json` records the actual commands, bounded process limits, log
hashes and unchanged implementation inputs; `post-doc-audit-attempt1.json`
independently checks those inputs, runtime outputs, editable/compiled script
hashes and the retained native evidence. Earlier attempts remain intact.

The [source-backed jump delivery](ORIGINAL_JUMP_POINTS.md) now adds complete
`map.jmp` intake and a PC reservation before source arrival callbacks, followed
by consumption through this relocation transaction. Native reader `004E3800`,
first-match lookup `004E3450` and PC caller `004101D0` remain the retained source
evidence. Verification of the new adapter is pending. Native pending-pump
timing, destination callbacks and notification 32 remain separate work.
