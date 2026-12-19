# Original tile scripts

Tile scripts use a copied invocation header with different writeback behavior
from an object's script attachment. The supplied executable discards changes to
that copy and, when it changed, marks the original tile record modified while
writing its original header back. The authority preserves this behavior.

[`OriginalTileScriptContent.ts`](../@openarcanum/agate/src/server/authority/OriginalTileScriptContent.ts)
indexes admitted raw SEC metadata. [`AuthorityTileScripts.ts`](../@openarcanum/agate/src/server/authority/AuthorityTileScripts.ts)
executes a reached tile through ScriptEngine and stages the modification marker
with the script's other effects. This is a tile-trigger service; sector-script
execution and queued native type-32 position refresh remain separate work.

## Primary header and invocation

A tile list node contains a tile ID, node flags and a three-DWORD Script header:

| Header offset | Value                                                  |
| ------------- | ------------------------------------------------------ |
| `0`           | Unsigned flags                                         |
| `4`           | Four byte counters packed into one little-endian DWORD |
| `8`           | Script number                                          |

`004F6570` traverses the list for the requested tile ID. On a match it copies
all three DWORDs into the caller's output. It returns failure on a miss; the
output is not an alias to the stored header.

`004C07B0` obtains the sector from LOCATION, locks it, calls that list getter
with the tile ID, records the original LOCATION in the output TileScript and
unlocks the sector. A failed sector lock or missing tile does not run a script.

`004C0980` then makes another header copy for `004449B0`. Its invocation uses
entry line `0`, attachment point Use (`1`), the supplied triggerer, a null
attachee and a null extra object. The caller ignores the script's return value.
In the position-refresh path, `00444270` reaches this call for native PC and
NPC types. This does not make the tile an attachment of the triggering critter.

## The writeback quirk

The assembly separates the original TileScript and the executable header copy:

1. After reserving its stack frame, `004C0980` passes `ESP + 0x0C` to tile get.
2. It copies the returned header at `ESP + 0x14/0x18/0x1C` into
   `ESP + 0x00/0x04/0x08` and passes that second header to script execution.
3. It compares the final copied flags, packed counters and script number with
   the original values.
4. If any differ, the setter receives `LEA [ESP + 0x0C]`: the **original**
   TileScript, not the modified copy.

`004C0830` obtains the destination list and passes the original record's header
at offset `8` to `004F6470`. The list setter copies those three DWORDs into the
matching node and ORs mask `0x1` into both node flags and list flags. The setter
does not modify the caller's original header. With no header difference,
`004C0980` does not call it.

Consequently, a tile script that changes its flags or counters, replaces its
script number, removes itself, or has automatic removal enabled still leaves
the stored original header in place through this path. Reaching the tile again
starts from that original header. A header that changes and returns to its
original values does not produce the modification marker.

The setter also unlocks the sector and invalidates the tile's screen rectangle.
Its removal branch requires the editor global to equal `1` **and** the supplied
script number to equal `0`. In the ordinary game branch it uses list set even
for a zero script number. Editor editing and exact screen-rectangle rendering
are outside the current authority service.

This behavior is intentionally different from mutable object attachments.
Do not give tile flags, counters or script replacement persistent object-slot
semantics as an apparent bug fix.

## Source metadata and runtime state

The shared SEC parser retains tile nodes in serialized order, including their
original node flags, tile ID, header, next word and byte span. It also retains
the sector Script header independently. The source-proof path supplies these
immutable records; neither the converter's object-attachment bindings nor a
prototype's script slots can substitute for them.

`captureOriginalTileScriptContent` indexes those source sectors without
retaining a live ECS world. Its identity includes the admitted source identity
and sector hashes. Runtime coordinates `[original y, original x]` are converted
once at lookup. Covered absence is distinct from a location outside admitted
SEC coverage. A reached duplicate tile ID rejects; raw duplicate records are
preserved rather than silently merged. Negative reached script numbers reject.
Those are explicit modern admission restrictions.

`AuthorityTileScripts.prepareUse` requires a registered PC or NPC in its
authority world and captures the Manager allocation lease. It invokes a fresh
copied header through `ScriptTransactionDraft.invokeWithHeader`; no physical
object attachment ID is installed. The returned header is inspected only to
decide whether to mark the tile modified. Shared variables, timers, other
permitted script effects and that marker belong to the same transaction.
Faults discard pending effects and the marker together.

RunDefault and SkipDefault do not cancel the movement that reached this call;
the native caller also ignores that return. The movement host supplies the map
active when tile execution is reached and the LOCATION captured by its native
movement phase. It must not derive the map from that earlier LOCATION after a
jump point changed maps.

The authority snapshot has format `openarcanum-authority-tile-scripts`, version
`1`, the source identity and a bounded set of additional map/tile modification
markers produced by this service. Original raw node flags remain source data.
Restore checks identity, source coverage, script presence and duplicates. It
does not serialize a mutated tile header, alter raw SEC bytes or claim retail
sector-difference save compatibility. The 4,096 modified-tile limit is a modern
bound. Teardown disposes the service.

Sector headers are metadata only here. There is no permission to execute a
sector script, mutate node order, infer native ground membership, create a
source-only ECS target or dispatch Teleported events from this capability.
The separately recovered [sector-script contract](ORIGINAL_SECTOR_SCRIPTS.md)
persists the modified header; it must not inherit the tile writeback quirk.

## Evidence and verification scope

The five-function primary export is retained privately under
`local-data/research/original-ground-queries-2026-10-17/original-tile-scripts-primary-attempt1/`:

| Address    | Retained evidence                                                            |
| ---------- | ---------------------------------------------------------------------------- |
| `004C0980` | Tile execution, copied-header comparison and original-record setter argument |
| `004C07B0` | Sector/tile lookup and header-copy output                                    |
| `004C0830` | Editor/game setter branch, source header and invalidation call               |
| `004F6470` | Existing/new list-node copying and node/list modified flags                  |
| `004F6570` | List lookup and three-DWORD copy; the entry is not `004F65A0`                |

All five reuse exact existing function metadata in a fresh byte-for-byte copy
of the original nine-file Ghidra project. Complete C, assembly, function bytes
and bounded raw windows are retained. Each instruction/function span matches
the supplied `Arcanum.exe`, SHA-256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The original project is never opened; finally guards and postexit verification
confirm all original files, including the user index, remain unchanged.

The export report SHA-256 is
`131f2ace65459730e2b672a3bf339f8c49711d142e13ea52b68da4af333cbf04`.
Its successful postexit finalizer is
`original-tile-scripts-derived-project-attempt1/derivation-verification.json`,
SHA-256 `6958c2b5df99507fb362bb19870c0ed714a7695abaa31ba2c412eb27654130bb`.
The sealed input plan is `original-tile-scripts-primary-plan-attempt1.json`.
CE source comments and earlier retained exports guided the bounded selection;
the supplied executable's C and assembly establish the behavior above.

This evidence establishes the native call/copy/writeback path, not a witnessed
retail tile execution, all campaign scripts, full position refresh, event-pump
ordering or complete world bootstrap. Runtime verification is reported
separately from the static primary result.

## Runtime verification

The following records the tile-script delivery. The later sector service and
current checkpoint behavior are documented in the [sector guide](ORIGINAL_SECTOR_SCRIPTS.md).

That delivery's TS7 production build passes for 941 authored source/declaration files,
all 2,399 retail scripts and nine owned scripts, including strict test
typechecking. All 3,623 direct package Node tests pass across 272 files with no
failures or skips. Each ordinary file runs in its own sequential process under
a 512 MiB old-generation heap, 8 MiB semi-space, 1 GiB data limit and 90-second
deadline. The three launcher-contract cases run separately under the standard
launcher limits they verify. Test-file peak RSS is 471,404 KiB.

Fifty new cases cover copied headers, compact source metadata, transactional
tile execution, reached PC/NPC movement and AI lifecycle. They exercise repeated
entry, null attachee/extra, original byte counters, conditional modification
markers, header removal/replacement, faults, late participant rollback, RNG and
timers, private presentation, same/fresh-server checkpoints and expired entity
allocations. A quiet mid-route handler proves shared changes publish as a
mutation without relying on a UI message or the route's final step. Retired AI
entries cannot run callbacks after the current registry has been replaced.

The unchanged installed-data candidate also passes actual headless authority
startup across twelve sectors. All 100 positive tile headers and twelve sector
headers match the retained source spans and raw words; the initial modification
set is empty, checkpoint schema is 34 / rules v48, and the service stays private.
The existing 10,875 scoped virtual allocations, 3,189 selected source entities
and ownership baseline remain healthy. Real teardown revokes the retained tile
service, allocation lease and runtime registry. Startup takes 11.13 seconds at
471,320 KiB peak RSS under the same diagnostic memory caps.

This startup performs no ticks, script invocations, network/renderer session or
save-file writes. Owned functional worlds establish the reached behavior above;
neither result is a witnessed retail campaign or Wine gameplay comparison.

The consolidated private receipt is
`local-data/test-results/2026-10-17-tile-scripts/run1/verification.json`, SHA-256
`3dfd971f33d0b6e65ce80838b6f91be62ba83e006ec753384d60eab84e176459`.
It rechecks 30,168 implementation, runtime, source and evidence inputs and
retains earlier diagnostic failures and provisional passes separately from the
final accepted source. Queued type-32 refresh, sector-script execution, full
bootstrap and native SEC/difference save compatibility remain separate work.
