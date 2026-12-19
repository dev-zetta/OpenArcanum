# Original sector scripts

Sector Use runs on authoritative controlled-PC sector crossings, after tile
Use. The source catalog retains each SEC sector header independently of its
tile nodes; the world owns mutable header overrides separately. This service
implements the script substage of native sector notification. Full queued
position refresh and the notification's other delegates remain unfinished.
The ordered movement coordinator now follows it with
[direct-follower NewSector scripts](ORIGINAL_FOLLOWER_SECTOR_SCRIPTS.md).

## Invocation and persistence

`004C0440` locks the requested sector, reads its Script through `004F61F0` and
unlocks it. The list getter copies all three DWORDs to the caller: flags, four
packed byte counters and script number. Its return value tests whether the
copied script number is nonzero. A zero header is still copied before failure
is returned; it is not a missing or aliased output record.

`004F2330` keeps that original header and makes a second, executable copy. It
calls `004449B0` with Use (`1`), entry line `0`, the supplied PC as triggerer,
and null attachee and extra objects. The return/default result does not gate
the subsequent native notification work.

After execution, it compares **all three header DWORDs**. If any differ, it
passes the **modified copy** to `004C0490`. That wrapper locks the sector and
calls `004F61C0`, which copies all three modified DWORDs into the sector header
and ORs modified mask `1` into its list flags.

Consequently, counter/flag writes, script replacement, removal and automatic
removal persist through this native path. Script-number-only changes also
persist. Returning the entire header to its original value avoids writeback.
This differs from [tile execution](ORIGINAL_TILE_SCRIPTS.md), whose setter
receives the original header and discards the modified copy.

The supplied executable also differs from the comparison source's apparent
two-word condition. Assembly at `004F2437..004F245C` compares script number,
flags and counters in that order. The first loads still include the invoker's
stack argument; the following `ADD ESP,4` changes the offsets for the remaining
comparisons. `004F246C` then takes the modified header's address for the setter.
The comparison source is navigation, not authority for this persistence rule.

## Movement boundary and remaining work

The retained `00444270` position-refresh body reaches `004F2330` for the local
PC in its ordinary noneditor branch, after the mode-`0` early return, when its
mode is not `1` (normal crossing mode `2`). The call follows tile Use and the
selected-object callback. Offset-only mode `0` and the editor branch bypass it.
Its assembly passes both sector and PC as two-DWORD values. The movement caller
`0043E770` selects mode `1` within a sector and mode `2` across sectors. A first
implementation can therefore add a controlled-PC crossing hook, with an explicit
boundary on what it supports. NPC tile arrival does not authorize sector Use.

The full notification body also reaches sound/light services before the script,
then an object-list walk with attachment point `27` and a final UI-related
delegate. Those delegates are recorded call sites here; their complete behavior
is not established by this five-function export. Full queued type-32 refresh
also requests mode `2` independently of a new crossing. A crossing-only hook
must not claim those notification stages or initial-world event parity.

## Authoritative execution and checkpoints

`OriginalTileScriptContent.lookupSector` shares the admitted source-sector index
and coordinate validation with tile lookup, without consulting tile nodes. A
sector may have no tile node or an unrelated duplicate tile ID. Covered absence,
a zero script number and an unadmitted sector remain distinct source results.
Reached negative source script numbers reject explicitly.

`AuthoritySectorScripts.prepareUse` accepts the exact controlled PC and uses
`invokeWithHeader` to stage execution and the final header together. Each call
has fresh locals and custom attachment data. Only the three-word header is
persistent here; shared/player/script-definition data, RNG, timers and permitted
object effects retain their normal script transaction. A fault discards pending
header and shared effects together. Earlier completed movement remains placed.
RunDefault/SkipDefault do not cancel that placement or suppress header writeback.

An ID-only replacement/removal persists. Runtime header identities use the
normal compiled server-module IDs; the empty string represents original script
number zero. Editable mods can replace a header with another loaded server
module, just as object attachments can. Checkpoints validate the replacement's
definition without executing its handler. Client definitions and unknown IDs
reject. These runtime IDs do not claim native SEC save-file serialization.

The service retains a bounded, world-owned map of modified sector headers. Its
dirty marker remains set even if a later invocation returns the header to its
original source value. A call whose final header equals its current starting
header does not add a modification. Source SEC records remain immutable.

Schema 35 / rules v50 checkpoints include `originalSectorScripts`, with format
`openarcanum-authority-sector-scripts`, version `1`, source identity and sorted
`modifiedSectors` rows. Each row contains `mapId`, runtime sector coordinates
`[original sector y, original sector x]` and the complete current header. The
modern bound is 4,096 modified sectors. Restore validates source coverage,
unique sectors, plain data, four byte counters, loaded module identities and the
current authority world. Older development saves reject; protocol remains 12.

The source catalog and private overrides never enter public client snapshots.
Prepared invocations/restores expire when their controlled-PC allocation,
authority world or script service expires. Real teardown disposes the service.
Quiet header/shared-state commits publish a mutation even during an unfinished
route. The crossing hook uses the captured target location and the map active
after earlier jump/tile-script travel; it does not infer the sector from a
possibly changed actor pose. NPC arrivals still receive tile Use only.

## Primary evidence

The accepted five-function export is retained privately at
`local-data/research/original-ground-queries-2026-10-17/original-sector-scripts-primary-attempt2/`:

| Address    | Native behavior                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------ |
| `004F2330` | Notification order, copied invocation, three-word comparison and modified-header setter argument |
| `004C0440` | Locked sector-header getter                                                                      |
| `004C0490` | Locked sector-header setter                                                                      |
| `004F61C0` | Full three-word copy and modified flag                                                           |
| `004F61F0` | Three-word output copy followed by nonzero script-number test                                    |

All five exact existing function bodies, assembly and bounded raw windows match
the supplied executable bytes. The export uses a fresh copy of all nine
original Ghidra project files; original files and all 55 frozen inputs remain
unchanged. The Java heap is 512 MiB, data limit 1.5 GiB, analysis is disabled and
the decompiler is limited to one CPU and 30 seconds per function. The original
project is never opened.

The successful primary report SHA-256 is
`8e5146a0e93a8573b2b875a4c2e5aa35b34a42845c716e7fc61301853b3e0202`.
The postexit finalizer is
`original-sector-scripts-derived-project-attempt2/derivation-verification.json`,
SHA-256 `51a26e83e9ef1b86ddbe7709df027d7b19fe4142ca97b6f3e05a4cc11704260f`.

Attempt 1 remains preserved as an incomplete export: its oversized first raw
window ended inside an unrelated later instruction at `004F26FC`. Its five
function bodies completed, but the overall receipt correctly failed. Attempt 2
narrows that window to the observed complete `004F2330..004F24E1` body; no guard
or memory limit is weakened. Static evidence alone does not constitute a
witnessed retail invocation or full position-refresh acceptance.

## Runtime verification

The preceding sector-script delivery's complete TS7 production build passes for 944 authored source/declaration
files, all 2,399 retail scripts and nine owned scripts, including strict test
typechecking. The direct package Node suite passes 3,655 cases across 274 files
with no failures or skips. Of these, 3,652 cases execute freshly in 273 sequential
file processes; the three unchanged launcher-contract cases retain their prior
successful result only after exact byte/stat checks of the test, both launcher
sources and all three package manifests it reads. Ordinary tests retain the
512 MiB heap, 8 MiB semi-space, 1 GiB data and 90-second per-file bounds. Peak
test-file RSS is 495,976 KiB.

Thirty-two new cases cover independent sector lookup, persistent header and
mod-script identities, full-header equality, sticky dirty markers, same/fresh
checkpoint restoration, faults and lifecycle guards. Eight actual authority
movement cases use independently authored adjacent SEC suppliers through both
native source profiles, readable hashed TS modules and real world loading. They
prove same-sector suppression, tile-before-sector order, counter persistence,
ID-only replacement/removal, late rollback, quiet mid-route mutation publication
and captured-sector behavior after a tile-triggered teleport. NPC invocation is
rejected by the controlled-PC service; the NPC movement host wires tile Use only.

Real-data headless startup checks all twelve selected SEC sector headers against
their raw spans and the independent lookup. **All twelve have script number
zero**; no executable retail sector is claimed from this region. The same check
validates 100 positive tile headers, empty sector/tile modifications, private
schema 35 state, the existing 10,875 scoped virtual allocations and healthy
ownership. Real stop revokes the retained services and allocation lease. Startup
takes 10.73 seconds at 469,964 KiB peak RSS under the same diagnostic memory caps.
It runs no ticks, tile/sector handlers, network, renderer or save-file writes.

The consolidated private receipt is
`local-data/test-results/2026-10-17-sector-scripts/run1/verification.json`, SHA-256
`16730ffc86e156a22b0f8522ac8c8df34ad25e1cade2674a648d2b700bd335c1`.
It rechecks 30,240 source, runtime and evidence inputs. The initial null-header
test-fixture mismatch and three missing strict validator type guards remain
preserved as repaired diagnostics; neither relaxed the byte fixture, authority
checks or resource limits. Its source snapshot precedes the follower coordinator;
see [the subsequent fanout](ORIGINAL_FOLLOWER_SECTOR_SCRIPTS.md). Native sound/light/UI delegates, queued
position refresh, complete bootstrap, retail SEC/difference persistence and
rendered/Wine campaign acceptance remain separate work.
