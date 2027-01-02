# Owned ground membership and order

`OwnedGroundOrder` adds persistent link history for explicitly declared, fixed
authored Generic items. The inventory workshop declares two loose stones and
its initially container-held ballast. The authority preserves each allocation
through pickup, drop, destruction and checkpoint restoration. This profile
does not admit retail ground membership or original Near queries.

## Opt-in and workshop content

An optional `rules/GroundOrder.json` contains:

```json
{
  "format": "openarcanum-owned-ground-order",
  "version": 1,
  "items": ["complete stable item source paths"]
}
```

The declaration must cover the complete supported authored Generic ground
universe. Each item must already be a reviewed movable whole item with
`Item.groundTransferSupported: true`, supported static Item artwork and a
retained canonical Manager allocation. Native items, Gold, generated owners and
dynamic item births cannot enter through this rule. A native source-world
census and this owned membership profile cannot be combined.

The workshop's declaration contains:

| Item                                   | Initial ownership | Initial location |
| -------------------------------------- | ----------------- | ---------------- |
| A: `owned-workshop-pebble.json`        | Loose             | `(4, 7)`         |
| B: `owned-workshop-second-pebble.json` | Loose             | `(5, 7)`         |
| `owned-workshop-ballast.json`          | Ballast box       | `(11, 2)`        |

A and B use the same prototype, ordering flags and zero offsets. Ballast is
declared while held; inclusion grants no free pickup, weight exemption or
public disclosure of its container inventory. Without `GroundOrder.json`, the
existing one-ground-item-per-tile placement policy remains in effect.

## Independent orders

The world-bound `AuthorityGroundLedger` keeps two separate structures:

- Loaded tile buckets retain insertion order under the shared original
  ordering kernel. Only explicit insertion establishes loaded membership.
- Sector Find lists retain attachment history, including the held ballast.
  Attachment prepends; relocation within the same sector preserves its list
  position, while relocation to another sector prepends there.

The initializer applies declaration-order Find attachments and inserts only
the items explicitly authored as ground items. This is an owned bootstrap
recipe. It does not claim to reproduce native aggregate loading, SEC folding
or reference resolution.

For an equal-key example, pick up A and B, move to a clear tile, then drop A
followed by B. The floor order is `[A, B]`. Pick up A and drop it again without
moving: the order becomes `[B, A]`. Both items retain their exact identity and
pose. Sorting by source ID or reconstructing from final ownership would lose
this history. The public floor list follows committed order; held inventory
and container contents remain private to their existing owner-only replies.

Pickup/drop commits physical ownership, tile/sector collections and ordered
links together. Exact entity, component, prototype and registry guards prevent
rebinding a stable ID. Rejected operations and late faults restore the prior
state and collection identities. Link queries materialize their result before
callbacks; ordinary inventory permissions remain with `InventoryOwnership`.

## Checkpoints and destruction

Current worlds use checkpoint schema **33**, rules **v47** and protocol **12**.
The full rules identity ends in `-merchant-items-containers-ground-v47`.
The mandatory checkpoint field `groundOrder` is null without the opt-in. An
enabled world stores a version-1 `openarcanum-authority-ground-ledger` document
with profile `owned-explicit-history-v1`, initializer identity, exact loaded
sector coverage, ordered loaded tile IDs and separate ordered Find IDs.

Restoration installs saved lists directly rather than replaying them through
the insertion comparator. Validation requires the declared item universe,
exact allocations and consistent candidate ownership/poses. The checkpoint
participant applies and rolls back with the existing world transaction;
its before-world guard rejects a stale prepared candidate before any physical
write. Owned script contributors recheck that guard during preflight as well.
Discarded preparation releases its pending capability. Same-world rewind keeps
the exact entities. A fresh authority resolves saved stable IDs to its own
verified allocations. Older development saves are not migrated.

Owned item destruction distinguishes prior floor membership from held state:

- Destroying an item already on the floor preserves its loaded membership.
  The explicit offset-reset relocation unlinks and reinserts it, even at the
  same LOCATION with an already-zero offset, so neighbor order can change.
  Destroying A in an equal-key `[A, B]` bucket leaves raw order `[B, A]`;
  the Destroyed filter returns only `[B]` to normal floor queries and public
  floor rows.
- Destroying a held item does not insert a floor node. The retained item's
  physical destruction pose and Find location still update through the same
  candidate.

The ownership participant writes the tombstone and zero destruction offsets.
Rewinding restores the saved live ownership and original offset, including
nonzero authored offsets. The retained allocation is not destroyed or replaced
by a rendering copy.

## Evidence and limits

The real-authority tests in `owned-ground-order.test.cts` cover equal-key
reinsertion, save/load, fresh restoration, invalid declarations, late rollback
and authenticated owner/observer privacy. `owned-ground-order-destruction.test.cts`
adds real script-driven ground and held destruction with nonzero offsets and
same/fresh restoration. A third real-authority regression covers the
same-location zero-offset `[A, B]` to raw `[B, A]` transition, visible `[B]`,
same/fresh saved order and late-fault rollback. Two further cases verify that
stale script drafts and checkpoint candidates reject before physical writes.
All five cases in that file pass. These are owned integration checks; they do
not certify retail startup or Wine behavior.

The final owned-workshop verification passes the strict TypeScript 7.0.2 build
for **901 authored files**, all **2,399 private retail scripts** and **nine owned
modules**. The complete Node inventory passes **3,426/3,426 tests**, with no
failures, cancellations, skips or TODOs, across 256 unique per-file processes.
The 255-file partition runs sequentially; the launcher-contract file is checked
separately. The final resume retains independently validated results for 200
files and fresh results for 55, with their provenance preserved.

The full Electron workshop witness uses actual mouse input for pickup/drop and
checkpoint buttons (`nativeInput: true`). Its ground-order slice observes
`[A, B]` → `[B, A]` → `[A, B]` → `[B, A]` through ordinary pickup/redrop and
save/load. Both sprites remain visible, uniquely registered and attached to the
same retained entities, with exact tile/sector membership and matching picker
order. Authenticated owner and observer agree on public state without exposing
private contents. The renderer scenario takes 148,181 ms; the complete process
takes 2:32.57 with peak RSS 284,704 KiB. It records zero application errors and
failed requests, then stops the local host with a null PID. This is bounded
workshop evidence, not a general performance or retail-world result.

The final receipt is
`local-data/test-results/2026-10-17-ground-ledger/run2/verification.json`, SHA256
`c56f1842c3f335aada5de3129aa7ca4e75fc7c4ea56bbe994133af9bb3c83ff1`.
It rechecks all 24,939 pinned source inputs, 473 transitive artifacts and the
prepared evidence after verification. Earlier failed or partial attempts remain
preserved; this receipt identifies the accepted current tree.

The separate [native query investigation](re/ORIGINAL_GROUND_QUERIES.md) documents
the remaining bootstrap obligations: actual VFS suppliers, absent or applied
save overlays, aggregate retention, reference-induced sector loads and the
event-pump boundary. The mutable oracle currently contains a `mobile.mdy` and
cannot stand in for an untouched fresh-save baseline. Native source provenance
alone grants no ground-query capability. Junk-pile formation, original Drop/Get
hooks, throwing, stack behavior and full-world/Near parity remain separate
work; the existing source-backed Container birth and rendering feature is not
automatic pile formation by these authored drops.
