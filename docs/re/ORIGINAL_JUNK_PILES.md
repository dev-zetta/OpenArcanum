# Original junk piles

Source-bound basic prototype 3023, runtime prototype 3043, now participates in
the selected original world's [Gold](../GOLD_GROUND.md) and
[ordinary-item](ORIGINAL_ORDINARY_ITEMS.md) ground services. Mixed-pile removal
uses full singleton collapse, with ownership, References, source-ground links,
Light and decay in the enclosing transaction. Current checkpoints require
schema 54 / rules v76 and protocol 19. The sections below retain the earlier
Container foundation and workshop evidence; broader dialogue gifts and native
Container GUI acceptance remain unfinished.

## Source intake

`OriginalContainerBirthContent` reads hashed PRO, complete parsed facts, the
Container MES table and decoded ART. Facts must match the bytes, including
native defaults and field spans. The catalog and template have private runtime
brands; copying their JSON does not produce an accepted source capability.

The initial profile preserves Base flags `0x404430`, Container flags `9`, all
source health and appearance fields, empty script attachments and the original
Container artwork. It grants no Item, merchant, NPC AI or KeyRing capability.
Birth flags add native Dynamic and terrain-derived Wading without rewriting
the prototype. Containers remain outside the critter/projectile simulation
index even when their native Dynamic flag is set.

Only two missing-field aliases are admitted during source prototype
initialization: a proved null native LOCATION can become `[0,0]`; a proved null
inventory list with count 0 and source 0 can become `[]`. Every other serialized
and effective field must match. The legacy converted 3043 document differs in
render data and component fields, so it is rejected rather than overwritten.
Retail source data and generated artwork remain private local content.

## Authority lifecycle

`AuthorityContainerBirths` uses the actual world Manager, the existing shared
item transaction coordinator and the sole `InventoryOwnership` writer. A new
Container gets a privately minted owner record, not an ItemRecord or a copied
NPC inventory permission. Pending owners are visible only to the current
draft. Container, ordinary item and Gold allocations share one registration
and one reciprocal inventory commit.

| State               | Ownership                                            | Allocation and spatial collections                                    |
| ------------------- | ---------------------------------------------------- | --------------------------------------------------------------------- |
| Pending             | Draft only                                           | Unpublished staged allocation                                         |
| Active              | Private owner and saved lifecycle row                | Registered in its birth tile and sector                               |
| Destroyed           | Saved owner tombstone; initially empty only          | Retained allocation with Destroyed flag                               |
| Future after rewind | Outside active owner map; physical inventory emptied | Allocation retained for matching replay; removed from tile and sector |

Birth declarations preserve source identity, map, location and terrain
identity. An unchanged replay reuses the exact retained allocation and owner
record; a changed location receives a new identity. Same-world and fresh-world
restoration compose Container, item, generated-NPC and Gold proof tokens under
the exact final registry. Failed drafts restore inventories, flags, registry
identity, pools, RNG and saved events before unpublished resources are released.

Container movement and nonempty destruction are not admitted by this initial
profile. Source review is separate from final sector validation because sector
rollback can precede inventory rollback. Each participant guards its own
collections, and the service checks the complete world after all participants
have applied.

The ownership snapshot gains a strict `nativeOwners` census only when this
profile is bound. World loading reads `rules/OriginalContainerBirths.json` and
initializes item and Container source prototypes together, retaining one exact
registry. Container-only owned modules need a byte-backed terrain declaration
but require no retail startup or currency grant. Item/merchant startup gates
remain independent. The catalog contributes to content identity. The preceding
Container delivery introduced `originalContainers` at checkpoint schema 33 /
rules v47 and protocol 12. Current versions are stated above. The separate
[owned ground-order profile](../OWNED_GROUND_ORDER.md) stores its `groundOrder`
state in that same checkpoint without granting Container pile formation.

Owned server scripts call `ctx.game.createContainer(3023, mapId, [x, y])`. The
optional host capability stages creation in the current authoritative draft
and resolves the immutable object there. Invalid arguments, missing source
permissions or a late participant fault abort the transaction. This modern
SDK API does not claim to implement an original SCR creation opcode.

The workshop's **Pile builder** at `[2,9]` creates one empty pile at `[3,9]`.
Its readable TypeScript uses a saved shared flag to prevent duplicate creation.
Saving before Use, creating, loading and using it again demonstrates retained
identity replay. The example authors its own PRO/MES/ART/SEC bytes and PNG from
the same indexed pixels; it reads no retail files.

## Client allocation

`NativeContainerPresentation` exposes a canonical Base/Visual rendering
document. The public presentation projection omits inventory, health, scripts,
locks and keys; wire readers reject extra private fields, accessors and malformed arrays.
Artwork retains its original AID and resolved Container selectors.

`Manager.stageNativeContainerPresentation` allocates only Base and Visual and
does not inherit private gameplay components from a loaded prototype. It uses
a separate staging kind, exact component ownership and collection guards,
atomic registration, guarded rollback and terminal retirement. Returning an
entity to a pool clears the Container presentation marker before reuse.
The separate `nativeContainers` publication contains only public templates,
pose and visible/hidden/destroyed/inactive state. Each connection remembers at
most 4,096 disclosed identities; hidden poses remain frozen and a fresh
connection receives no previously unseen inactive identity. Client templates
are hash checked, replicas share the common atomic registration and sector
transaction, and retirement releases their components and asynchronous artwork
loads. AI restoration accepts only the privately reviewed Container registry
capsule, which grants membership without NPC brains or item permissions.

## Native behavior and remaining integration

Original `00463540` handles empty and single-item piles under its recursion
guard and execution-state gate. A single-item collapse removes the item,
reads the pile's then-current LOCATION, invokes high-level Destroy2 and
redrops the retained item. Ordinary Destroy2 vetoes do not change the reported
handled result. The removal hook is attachment point 28.

Original `0043CCA0` sets Destroyed bit 1 after common cleanup. Normal
`0043A330` initialization sets the location-query exclusion mask to 3, and
both loaded and unloaded `004407C0` paths exclude Destroyed and Off objects.
The authority tombstone model preserves identity and permits that observable
filtering. It does not assert universal native physical retention: transient
light/render caches and other cleanup paths are distinct from serialized PRO
facts.

Native pickup `004417A0` removes the loaded spatial-bucket entry before setting
Inventory and the parent, while retaining LOCATION and offsets. Held-to-held
transfers keep that distinction. Loaded location queries traverse bucket links;
the unloaded query path explicitly filters Inventory. A raw retained ECS tile
or Manager enumeration therefore cannot substitute for the native ground list.
Normal Container/item insertion compares signed projected Y then X and places
equal keys after existing equals; Flat/UnderAll and Wall/Portal have additional
ordering rules. Initial loading order and the remaining exact splice helpers
are documented in [original ground queries](ORIGINAL_GROUND_QUERIES.md),
including the verified unlink, move, base/diff loading and Find-list splices.
The shared kernel is used by follower Near. The selected original-world item
path now supplies the complete source census and transactional saved-order
authority; broader admissions remain separate. GUID sorting would invent a
different order.

Basic 3023 returns before the ordinary inventory-spill loop in `004639E0`.
Nonempty pile decay therefore needs its own child-ownership policy; generic
container destruction must not be substituted. The saved native type 25 event,
eligibility checks, cancellation/rescheduling and decay-control counter now
have live authoritative integration in the selected item path.

The earlier foundation lacked the live retail Container catalog, canonical
prototype installation, ordered location queries, direct insertion,
collapse/removal integration and decay scheduling. The selected Gold and
ordinary-item paths now compose these services. Broader retail dialogue gifts,
nonempty pile child-spill policy, arbitrary survivor script mutations and
rendered/Wine witnesses remain separate. Gift/drop kernels require reached
capabilities explicitly and refuse missing services.

See [scripted item transfers](../SCRIPT_ITEM_TRANSFERS.md) for gift/drop control
flow and the previously accepted v45 build, full-suite and native receipts.

## Verification

The live integration passes the strict TS7 production build for **871 authored
files**, all **2,399 retail scripts and nine owned modules**, all **3,271 Node
tests** and **133 focused cases**, with no failures, cancellations or skips.
The full Node suite takes 12m30s with peak RSS 3,374,548 KiB.

The full rendered inventory workshop passes in **136,456 ms**, with real mouse
input, zero application errors or failed requests, and a stopped host. Its
64×64 owned pile texture has 1,868 opaque pixels. The actual scene contributes
**1,689 matching source-color pixels in six colors**, proved by a synchronous
visibility comparison of that specific sprite. The witness restores visibility
before continuing. It also verifies separate Base/Visual replicas, owner/observer
agreement, prebirth rewind, replay using the retained instance, active save/load
and idempotent station use. This is an owned-content witness; retail-world
Container admission and Wine comparison remain pending.

After all runners, all **24,901** pinned implementation, runtime, script and
selected evidence inputs match the prepared plan. The receipt is
`local-data/test-results/2026-10-17-container-integration/run8/verification.json`,
SHA256 `f394c06528f670cd77e8ba49685f48c44a32e8bb8531cf8314023336cd0df98a`.

The retained diagnostics distinguish two harness issues from the exporter bug.
A fresh Electron window reproduces stalled animation callbacks under this
host's Xvfb setup; the final command explicitly uses
`--disable-frame-rate-limit`, while application defaults remain unchanged.
Extracting an already rendered Sprite in the installed Pixi version promotes
its render group without refreshing its cached batch transform, so the final
witness reads the texture and actual stage instead. The exporter now preserves
the source ART's rotation, palette and timing metadata; the real strict Sprite
loader has matching red/green tests. Privacy regressions validate the canonical
Container codec and hash before exempting only public template `Base.nameIndex`
from a generic field-name scan. Whole-snapshot private identity checks and
forged-field rejection remain enforced. Failed plans, logs, exact expectation
corrections and the earlier count transcription correction are preserved.

### Previous foundation verification

The previously accepted foundation TS7 build passes for 855 authored files, all 2,399 converted
retail scripts and eight owned modules. All 3,210 Node tests and 128 focused
cases pass with no failures, cancellations or skips. The full suite takes
12m11s with peak RSS 3,508,088 KiB. The rendered inventory workshop passes in
129,998 ms with zero application errors or failed requests and a stopped host.
That run verifies the existing workshop; dynamic original Container rendering
and Wine comparison remain pending.

After all runners, all 24,937 frozen implementation, compiled runtime, script
and selected source inputs match their plan. The receipt is
`local-data/test-results/2026-10-17-container-foundation/run3/verification.json`,
SHA256 `cb05fedfe4968e61ba3d4128952862c8a67deb9f28308cd4ff37ecc167815449`.
It retains the two abandoned verification plans, immediate TAP diagnostics,
coordinator test-double correction, deterministic idle-revision regression and
the failed pre-application Xvfb launch. A separately pinned finalizer supplement
records the corrected local tool path without changing the implementation
plan. Project-local scratch and the existing memory ceilings remain in use.
