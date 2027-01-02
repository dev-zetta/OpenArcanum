# Original object pool and scoped runtime references

The shared pool implements the recovered handle, header, allocation and free-list
mechanics. The authority uses it for an initial, source-scoped reference registry.
The pure kernel and that modern registry do not reproduce the original game's
complete startup allocation history or grant native ground-query membership.

## Pool API

[`OriginalObjectPool.cts`](../@openarcanum/original-formats/src/maps/OriginalObjectPool.cts)
is shared with the converter through its matching reexport. Handles are frozen
`{low, high}` unsigned DWORD pairs. Handle construction uses `bigint`.
The pool keeps its headers and generation state per instance.

| API                                                                  | Contract                                                                                                          |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `new OriginalObjectPool({initialGeneration, maxSlots?})`             | Explicit generation from 1 through `0x7FFFFF`; default modern limit 100,000 slots                                 |
| `createOriginalPoolInitialGeneration(word)`                          | Return `(word & 0x3FFFFF) * 2 + 1` for a supplied signed or unsigned 32-bit word; read no clock                   |
| `allocate()`                                                         | Allocate normally or consume the pending requested handle; return a frozen handle, or null at the admission limit |
| `release(handle)`                                                    | Release a current non-null handle; stale, duplicate and null releases fault before mutation                       |
| `request(handle)`                                                    | Admit a released slot or extend the used range with released placeholders; preserve native free-prefix behavior   |
| `isValidHandle(handle)`                                              | Check the admitted slot, header generation and live status; the all-zero handle is valid but empty                |
| `slotOf(handle)`                                                     | Extract an admitted non-null marked slot; reject unsafe negative or oversized indices                             |
| `walk()`                                                             | Return frozen live-header entries in descending slot order; return empty when the live counter is zero            |
| `snapshot()` / `OriginalObjectPool.fromSnapshot(state, {maxSlots?})` | Capture detached frozen version-1 data and validate an independent restoration                                    |

The maximum modern slot limit is the native ceiling, `0x200000` (2,097,152).
This bound controls retained state; it is separate from backing capacity, which
grows in native-sized blocks. Options, handles and snapshots require bounded
plain own data. Proxies, accessors, sparse arrays and unexpected keys reject.
Pool-created handles frozen by the built-in operation reuse their validated
shape through a weak identity check. The validity check still reads the
receiving pool's slot bounds and live header. Other input goes through the
own-DWORD reader.

## Primary-backed mechanics

The supplied EXE has SHA256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The four exports below compare Ghidra bytes with independently mapped PE bytes.
CE source address comments supply navigation, not replacement primary evidence.

`004E4CD0` initializes backing capacity to `0x2000` slots, one bucket, zero live
and free counts, free-index capacity `0x1000`, permanent-ID table capacity
`0x400`, zero cache entries and a null requested handle. It sets the warning
threshold to `0x80000`. The PE-backed DWORD at `005B9258` is **4 bytes**, so the
native element stride is the caller's object size plus four, with `0x2000`
elements per bucket. The kernel models numeric state, without allocating those
native byte buffers or asserting the caller's object size.

Initialization calls `0058B846(0)` and derives generation as
`(returnedWord & 0x3FFFFF) * 2 + 1`. The retained primary proves that arithmetic,
but does not identify the provider's clock domain or establish seconds. The
pure helper accepts that word explicitly. The authority registry instead uses
the declared modern seed 1.

`004E58C0` constructs a handle as
`((slot * 0x4000000 + generation) * 8 + 2)` in wrapping 64-bit arithmetic.
`004E5900` extracts the slot by signed 64-bit shift right by 29. The low three
bits identify a handle with tag 2. Header status occupies the low eight bits;
`004E5980` stores `(oldHeader & 0xFF) + (generation << 8)` with DWORD wrapping.
`004E59A0` reads the header's upper bits with an arithmetic right shift by eight.

Normal allocation `004E4E60` first tests **equality** of the live count with the
native ceiling. Otherwise `004E5640` pops the last free index when the signed
free count is positive. With no free index, it uses the current live count and
calls growth only when that count equals capacity. Acquisition increments the
live count and marks the slot `0x48` (`H`). Allocation constructs the handle,
stores the current global generation, increments it and resets it to 1 when
the signed incremented result exceeds `0x7FFFFF`.

Growth `004E56E0` adds `0x2000` capacity below the native ceiling and appends a
bucket. At the ceiling it returns zero; above it, it also logs an error. Release
`004E56A0` appends the index through `004E5770`, decrements the live count,
stores generation zero and writes status `0x50` (`P`). The free-index array grows
by `0x800` when its active count equals its capacity. Together, append and pop
give LIFO reuse for the ordinary path.

Validity `004E5470` accepts the all-zero handle. For a nonzero marked handle it
checks the used slot range, compares the signed header generation with
`(handle >> 3) & 0x7FFFFF`, then requires status `H`. Generation zero is possible
on a requested live handle and must not be rejected merely for being zero.
The TypeScript reader extracts the signed slot as `(high | 0) * 8 + (low >>> 29)`.
The signed 35-bit result is exact as a JavaScript number. Generation fits in
bits 3–25 of the low word, so the reader can compare it directly with the live
pool header.
The cache separately rejects an all-zero lookup result. Pool scanners
`004E53C0`/`004E5420` descend through `H` headers; the first scanner does not start
when the live counter is zero. Instance wrappers separately exclude prototypes.
This walk is not a loaded tile list or an unloaded Find list.

## Requested handles and snapshots

`004E5530` checks the handle tag. An existing slot must have status `P`; a slot
beyond the used range must be below the native ceiling. Extension grows capacity
as needed and appends intermediate indices in ascending order as generation-zero
`P` headers. A successful request replaces the pending handle.

For an **existing** released slot, the request only sets that pending handle.
It does not search or reorder the free array. Requested allocation restores the
selected handle's generation, marks its slot `H`, increments the live count,
decrements the active free count and clears the request. It does not advance
the normal generation counter or remove the selected index from elsewhere in
the free prefix.

This behavior is preserved even when it produces surprising state. For example,
allocate slots 0, 1 and 2; release 0 and then 1; request and allocate slot 0;
release that current allocation. The active free prefix is now `[0, 0]`.
Earlier in the sequence the prefix contains a live `H` slot and omits another
released `P` slot. The live counter need not equal the number of `H` headers.
The implementation does not repair these native effects.

Snapshots therefore preserve header order, duplicate free indices, active-prefix
order, counters, capacities, pending handle and next generation. They require
`headers.length === liveCount + freeIndices.length`, bounded indices and admitted
headers, but do not require unique free indices, `P` membership of every free
entry or equality between the live counter and the `H` count. Restoration copies
the data; it does not reconstruct history from a sorted registry.

Native unchecked pointer access, stale/double release, allocation failure and
counter corruption are not safe API guarantees. Modern admission rejects unsafe
indices and invalid releases, bounds storage and prevents requested-prefix
underflow. The kernel does not emulate heap pointers, native allocator failures,
logging/quit callbacks or undefined memory access. Its snapshot is a standalone
kernel format, not an authority checkpoint or proof of native runtime history.

## Initial authority registry

[`OriginalRuntimeReferences.ts`](../@openarcanum/agate/src/server/authority/OriginalRuntimeReferences.ts)
provides `scoped-runtime-references-v1`. `AuthorityServer` captures it after the
immutable source binding and before ownership admission. Each admitted map has
its own virtual pool and permanent-ID cache, using the identity-bound modern
seed **1**. This registration order is a modern initial source profile, not the
original process's global pool chronology.

The registry includes required source prototypes, active admitted mobiles and
selected statics. Version 1 retains only its proved selection; versions 2 and 3
have their complete admitted mobile source universe. Retired version-3 epochs
remain inert metadata without live virtual slots. The prototype universe is
explicitly `source-required-only`: `completePrototypeUniverse` and
`fullNativeBootstrap` are both false.

Selected ECS rows carry Manager allocation leases. A cached virtual handle must
remain valid in its map's pool, retain its registry entry and, for a selected
entity, retain its exact current lease. Reusing a pooled JavaScript object cannot
revive its previous allocation. Source-only targets have no ECS allocation and
gain no script, ownership, query or transfer capability through lookup.

`lookup(mapId, rawObjectId)` is cache-only and returns frozen handle/target
metadata. It provides no positional sector fallback and accepts no raw handle
as authority. `isBound` checks allocation lifetime; `assertProjected` checks
initial source aliases and must not validate legitimate later ownership changes.
`assertBindings` checks the original branded world. Disposal clears world-owned
registry/cache state; retained metadata is inert and allocation checks expire.

Registry identity contributes to content identity. This service does not convert
mutable reference fields, replay native retirement/startup, clear Teleported,
schedule refresh handlers, establish Find/loaded membership or checkpoint mutable
native generations. Modern ECS identity and native slot retirement remain
separate. See [original references](ORIGINAL_REFERENCES.md) for the baseline and
native traversal evidence.

## Evidence and verification scope

Private evidence is retained under
`local-data/research/original-ground-queries-2026-10-17/`. All four batches and
their postexit finalizers pass source/project guards. The first three reuse
existing exact functions. Batch 4 derives bounded metadata for initialization
and requested-handle admission only; growth reuses its exact existing function.
Every body and raw window is independently PE-matched. Earlier artifacts remain
unchanged.

| Batch | Exact entries                                                                      | Result / postexit finalizer                                                                                         |
| ----- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1     | `00408710`, `004E4FB0`, `00405BF0`, `004E5920`, `004E59A0`, `004E58C0`, `004097B0` | `original-pool-primary-attempt1/report.json`; `original-pool-derived-project-attempt1/derivation-verification.json` |
| 2     | `004E4E60`, `004E56A0`, `004E52F0`                                                 | `original-pool-primary-attempt2/report.json`; `original-pool-derived-project-attempt2/derivation-verification.json` |
| 3     | `004E5640`, `004E5770`, `004E5980`                                                 | `original-pool-primary-attempt3/report.json`; `original-pool-derived-project-attempt3/derivation-verification.json` |
| 4     | `004E4CD0`, `004E5530`, `004E56E0`                                                 | `original-pool-primary-attempt4/report.json`; `original-pool-derived-project-attempt4/derivation-verification.json` |

Batch 4 retains `original-pool-primary-attempt4/004E4CD0.{c,asm,bin}`,
`004E5530.{c,asm,bin}` and `004E56E0.{c,asm,bin}`, with separate bounded raw
windows and source-byte metadata in its report.

Finalizer SHA256 values, in batch order:

- `0c1238ac142742d0808dbe5d4a3dff34b56a69437021632a328062c7037d4796`
- `e1b189b05aa0bb5d77241a12b0b9a79765ea602c5f170769540545bebbfdee7d`
- `1ff70eeef78cf2f22628dbaa6e936c7e9f90cabd27380e4d1901f8f188b3614b`
- `3c382be146eb0fe54577fd0ad151c1bc8399875104ea6d1cbf571bcd80dc268b`

The fifteen dedicated pool cases cover reuse/generation invalidation, wrapping,
capacity growth, requested placeholders, the non-top request anomaly, snapshot
detachment, zero-live scanning and unsafe inputs. Eight new registry cases cover
source scope, forward references, cache-only lookup, overlay epochs, world
isolation, pooled reuse, ownership admission and real server checkpoint/teardown.
All 678 focused cases pass across 41 sequential processes, alongside the TS7
production build for 934 authored files and all 2,399 retail/nine owned modules.

Real-data startup verifies 10,875 virtual allocations: 685 required prototypes,
7,417 active mobiles and 2,773 selected statics. It checks 3,189 selected entities,
7,001 source-only targets, 10,474 source reference edges, actual GUID/prototype
cache lookups and healthy ownership. Retained registry access expires after the
real server stops. The startup takes 9.48 seconds with 482,572 KiB peak RSS;
focused tests peak at 317,820 KiB. Diagnostic limits remain 512 MiB old generation,
8 MiB semi-space and 1 GiB data, with project-local scratch.

The completed receipt rechecks 22,723 implementation/runtime/evidence inputs:
`local-data/test-results/2026-10-17-runtime-references/run2/verification.json`,
SHA256 `3dc8aff9006e33cf796053c42a7b2f15609ec94a8fd0259344cd16d5e58e0015`.
The initial literal-field typing error and receipt helper's log-path mismatch
remain preserved. Earlier reference/build/startup metrics in the linked document
remain historical. This check runs no game ticks, renderer or network session
and does not establish native bootstrap, rendered gameplay or campaign acceptance.
