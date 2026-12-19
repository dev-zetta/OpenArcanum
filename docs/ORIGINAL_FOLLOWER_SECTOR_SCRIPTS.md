# Follower NewSector scripts

Completed controlled-PC movement now has one ordered script coordinator: tile
Use, then, on a sector crossing, sector Use and direct-follower NewSector (`27`).
Each stage uses the current world after the preceding transaction commits.
The requested location and crossing decision remain those captured before the
callbacks, including when an earlier callback teleports the PC. A canceled old
route cannot consume another step or complete its pending interaction.

## Native contract

The byte-verified `004F2330` snapshots the direct dense follower array through
`004411C0` after sector Use and its header writeback. It walks that captured list
in index order and calls `00441980` with PC triggerer, follower attachee, null
extra, attachment point `27` and entry line `0`. It ignores each return value.
There is no recursive-party, forced-follower, Off, Destroyed, distance or
same-map filter in this immediate path. Destroyed suppression in a queued-event
validator does not establish a filter here.

`AuthorityFollowerNewSector` uses the admitted party's direct `activeFollowers`
array. It captures exact Manager allocation leases at fanout start and resolves
each current physical slot when reached. Disbanding or reordering the party
during an earlier callback does not change that captured iteration. Removing or
replacing a later attachment does affect its dispatch. Revoked or reused
allocations fail rather than targeting a replacement object.

The physical attachment retains flags, counters, replacement/removal and custom
data through the existing ScriptEngine and checkpoint state. Each invocation
has fresh locals. `SkipDefault` continues the follower walk; this path does not
use the sequence helper that stops on a veto.

## Invocation gates and supported scope

The central `004449B0` invokes `004BCB70` before NPC Generator suppression.
`004BBE00` classifies the loaded SCR metadata flags, testing bit `2` before bit
`1`. `0044C310` loads the script, reads its metadata word at offset `0x28` and
releases that script-cache reference. These metadata flags are separate from
the copied attachment header's flags.

Four additional PE-backed loader bodies establish the converter's flag source.
On the ordinary successful numeric-ID load path, `0044C710` reads an eight-byte
attachment-default prefix, then `0044C730` reads a 56-byte code header directly
into the record returned by `0044C390`. Its flags word at record offset `0x28`
therefore comes from SCR offset **48** (`8 + 40`), matching `BinaryScript` and
the generated `scriptFlags`. Instructions begin at byte **64** and have a
**132-byte** stride. The loader replaces the serialized code pointer, preserving
the flags word. Its direct-pointer mode returns the input unchanged and is
outside the modern numeric-ID adapter; file/VFS and complete cache policy/timing
also remain separate.

The trap gate reaches effects for numeric IDs `30000..30006` and consumes
`30007`; other numbers decline after metadata lookup. The first implementation
explicitly rejects metadata flags `1|2` before the Generator check. This is a
conservative admission boundary, including flagged numbers outside the native
built-in range. It does not replace native trap effects with an ordinary TS
handler. Native SCR cache timing and multiplayer dispatch remain outside this
adapter.

For admitted ordinary scripts, the current NPC `Generator` flag (`0x80000`)
suppresses execution. Base Off and Destroyed do not. Every follower must remain
an exact allocation in a canonical map of the same authority world; legitimate
travel within that world is allowed.

Each callback has an independent transaction. Successful effects commit before
the next callback, and quiet effects advance the server's mutation revision.
A later script fault rolls back that callback, preserves completed placement
and earlier commits, and cancels the old route. A script fault after successful
exit travel is reported as `SCRIPT_FAILED`; activation failures retain
`TRAVEL_UNAVAILABLE`.

Checkpoint schema remains **35**, with rules **v50** and protocol **12**. This
fanout adds no separate persistent state; current slot27 state is already saved
by ScriptEngine. The server constructs the dispatcher from its original social
party and disposes it with the world.

## Evidence and remaining work

The sector export is documented in [sector scripts](ORIGINAL_SECTOR_SCRIPTS.md).
The additional private primary exports are under
`local-data/research/original-ground-queries-2026-10-17/`:

| Export                                              | Report SHA-256                                                     | Postexit finalizer SHA-256                                         |
| --------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `original-trap-script-gate-primary-attempt1`        | `a195ca71d2188d03dabd9fef67e314d4a97e45fac65ec9089426052394b56b58` | `f199739122b01cf646364220db3fe3c405b910cf35847be840a4446b89e73ef6` |
| `original-trap-script-metadata-primary-attempt1`    | `ccb4a6c8e010c4dfceeb9c344e9400cf172e1ddade9d55363df9fc630d0a1a88` | `383b5f95ec8f911a093e6e6fc20b8af9a633853649dadea99282285f871ac86c` |
| `original-script-metadata-loading-primary-attempt1` | `a2cc6b469239af1d4a06549c37e6d957bdb97dca9aa58e27b0f3c13a8b8751e1` | `fc59cdba1277f7501c7a2b729e4af4e93c28e678c33e00621567d98231713f99` |

All seven additional bodies and raw windows match the supplied executable.
The three runs preserve their respective 38, 38 and 39 frozen inputs and all
nine original Ghidra project files, opening only disposable full project copies.
The existing Java heap,
data, CPU and timeout limits remain unchanged. These are static proofs, not
witnessed trap or campaign execution.

The coordinator implements synchronous script substages. Full native position
refresh, event32 scheduling/recovery, terrain and Wading changes, selected-object
hover, sector light/sound/UI delegates and complete native bootstrap remain in
progress. Existing rendered/Wine evidence is historical; this change adds no
rendered campaign acceptance.

## Runtime verification

The full TS7 production build passes for **946 authored files**, all **2,399
retail scripts** and **nine owned scripts**, including strict test typechecking.
All **3,678 Node cases across 275 files** pass with no failures or skips. The
bounded sequential partition runs 3,675 cases in 274 processes; the three
standard launcher-contract cases run freshly in a separate process. Test-file
peak RSS is **497,124 KiB** under the existing diagnostic bounds.

Twenty-three new cases comprise eighteen dispatcher cases and five additional
real-server movement cases. Dispatcher tests use real Manager allocation,
AuthorityScripts and PartyMembership, including captured direct order, more
than sixteen callbacks, current replacement/removal, Generator/trap boundaries,
pooled reuse, independent commits, faults and lifetime checks. All thirteen
sector-movement cases pass, including real exit travel, retained placement on
fault, and cancellation of a genuine pending container approach after teleport.
They do not establish retail party fanout. There is no new actual-source
startup, rendered or Wine gameplay run in this milestone; previous evidence
remains historical.

The private consolidated receipt is
`local-data/test-results/2026-10-17-follower-sector-scripts/run2/verification.json`,
SHA-256 `36e15f4e3fc54473ef2004a3af467a99a58e5f61f4968b47e9d32ef789fe608a`.
It rechecks **25,900 inputs**, including the complete current implementation
inventory, fresh launcher dependencies and seven native function/raw proofs.
Initial fixture-context, late-module timing, obsolete rules-version and sandbox
spawn failures remain preserved as diagnostics. No source check, semantic
assertion or resource limit was relaxed to obtain the passing result.
