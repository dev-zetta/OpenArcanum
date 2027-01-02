# Original merchant opening and trading

## Authority and private client integration

`AuthorityOriginalMerchants` binds the exact inventory, currency, script, social
and restock services to one world. Only an offered original DLG Barter reply
opens it; no direct open or stock-inspection command exists. Opening stages the
source dialogue close, substitute Gold sweep, identification, proven repair
no-ops, horizontal icon arrangement and saved type22 scheduling in the same
script transaction. Final hook changes to Off or party membership reject the
whole candidate. The captured substitute must also pass original distance20.

The repair proof supports the controlled PC's reviewed starting clothing,
authoritative Gold and purchased source items, and the captured stock's source
or recipe items. It reads the independent count, reciprocal dense list and
projected Inventory bit; a
newborn's uncommitted raw flags are not authority. Arrangement uses source
inventory ART footprints and the sole ownership location writer. A no-room
plan preserves the prior locations according to the native kernel.

Protocol11 returns ordered stock, source inventory ART metadata, merchant Gold,
PC Gold and one-use offers only in the owner's private ACK. Offers and PC Gold
are an optional pair, preserving read-only browse fixtures. Each offer contains
an opaque identity, an exact current item identity and the server's price.
Buy prices are positive; cash-clamped Sell offers may be0. Public snapshots
and command summaries carry no stock rows, offers, prices or balances. The
client validates and detaches the bounded stock/PC grids, renders controls only
for offered items and sends an exact opaque lease token to close.
Closure is allowed while paused or incapacitated and returns to the world;
source line82 is never automatically resumed. An uncertain close retains its
token. Rejoin, disconnect, map changes, teardown and subsequent mutations revoke
private authority; leases and offers are not saved. An optional paired PC list
and Sell offers supports reviewed ordinary whole items, including valid
cash-clamped payments of0. Equipment trading, stack splitting and item dragging
remain unavailable. See [selling](ORIGINAL_MERCHANT_SALE.md) for source-list,
slot17, pricing and reverse-payment rules.

## Bounded PC purchases

The current implementation uses protocol11, checkpoint31 and rules suffix
`calendar-social-campaign-merchant-items-v41`. `buy-merchant` accepts only
`targetId`, `sessionId`, `offerId` and `expectedRevision` in the authenticated
command envelope. The client cannot choose a price, quantity, item or stock
holder. One offered whole Food, Generic or Written allocation moves from the
source-verified substitute stock to the exact controlled PC. Copied NPC
equipment and arbitrary campaign inventory are outside this admission.

`stageOriginalMerchantPurchase` follows the reviewed ordinary `00578EA0` order:

1. Validate the exact socket, player, merchant, lease, offer, source ownership
   and current quote; require that quote to match the old offer and reject
   insufficient Gold before permission hooks.
2. Run native whole-item transfer, including Transfer32, removal/insertion
   checks, RemoveItem28, reciprocal insertion and InsertItem21. PC placement
   uses actual carry weight/capacity and source inventory ART, preserving the
   retained item's identity, native location and offsets.
3. Retain the captured offered price through goods hooks, check the current payer
   against that same amount, then transfer real Gold from PC to merchant and
   stage native trade reaction using fresh post-goods worth.
4. Validate final delivery and PC inventory, then replace the consumed lease
   and offers in the same script draft. The replacement survives its own
   mutation publication; outside mutations still invalidate it.

Primary assembly `0057902D–00579034` and `00579443–0057946F` preserves the
captured price for this ordinary branch. Only flag `0x10`, which skips goods
transfer, recalculates the price; that branch is not implemented by this driver.
The fresh worth read is at `00579481`. Same-draft Haggle and reaction changes
affect newly computed next offers, not the ordinary purchase's captured amount.

A legitimate permission veto or insertion/removal rejection commits permitted
preceding hook effects, expires the old offer view and makes no payment. A
preparation/application fault rolls back goods, Gold, shared state, RNG and the
lease together. Held PC and stock outcomes use a checked no-decay branch; ground
and junk-pile outcomes still require their missing saved event service.

An explicit authoritative rejection may carry `merchantUnchanged:true` only
after fresh validation of the retained lease, exact offer and complete private
view. Only that receipt can preserve the displayed page. Timeouts, stale replies
and unverified failures clear goods, prices and balances without resubmission.
Successful replies require a new token with the purchased item and old offer
absent. If snapshot publication fails after the purchase commits, the server
retires the replacement lease and returns `PURCHASE_COMMITTED`; delivery and
payment remain committed. The client must refresh inventory and talk again.

The historical protocol10 original-source purchase and separate-process restore checks below passed
against the corrected captured-price code. The final strict TS7 production
build passed 811 authored files, 2,399 original scripts and eight owned modules.
All 2,843 Node tests passed without failures, cancellations or skips. Rendered
UI regression passed 126 cases / 1,100 assertions with no application errors
or failed requests and a stopped host. Production UI restore also passed.
The inventory-workshop regression drove actual Electron, its renderer and local
authority through renderer evaluation in 2:12.02, with `nativeInput:false`.
Application errors and failed requests were zero, and the child host stopped.
This is a bounded workshop regression, without OS-input, source-native merchant,
TCP or Wine gameplay certification.

## Current purchase verification

This protocol10/rules-v40 receipt is historical. Current protocol11 selling
acceptance is recorded in [development verification](../DEVELOPMENT.md#original-merchant-selling).
The preceding merchant-sale baseline passed 2,897 Node tests, strict TS7/production builds, 130 rendered
cases / 1,149 assertions and the native inventory workshop. Recorded application
errors and failed requests are empty, both Electron hosts stop, and all 13,284
source/fixture hashes plus the original-data closure remain unchanged. These
acceptance scopes remain separate from Wine parity. The subsequent
[ordinary shop-entry witness](ORIGINAL_SHOP_ENTRY.md) adds the selected original
interior and real Electron/TCP owner/observer path, normal near AI, visible
source artwork, Buy/Sell and UI Save/Load. Its client fixes pass 69 related
regressions and a strict production build; the full baseline suites above were
not rerun. A walk from spawn and arbitrary shop behavior remain unfinished.

The run4 October 16 protocol10/checkpoint31/rules-v40 witness used the unchanged
191-row Gaylin Talk program and an offered `B:` reply through the authenticated
authority command path. It bought the exact retained wine allocation
(Food prototype10113, NAME3608) for an independently calculated 24 Gold. The PC
held 376 Gold, the merchant 1,167 and the stock 26 items after settlement. Exact
delivery, native inventory grid, carrying weight, identification, opaque offer
replacement, replay/expired-offer rejection and owner/observer privacy passed.
Same-world rewind/replay reproduced the purchase checkpoint; a separate fresh
process restored that checkpoint and reopened the remaining stock with new
private capabilities. Both worlds stopped, and all 373 recorded runtime hashes
and the complete original input closure still matched.

Run4 pins the corrected ordinary-buy captured-price implementation. The earlier
run3 receipt remains preserved as historical evidence without price-changing
hooks; it is superseded for current source acceptance.

The scenario used a fully validated current checkpoint whose only changed
gameplay field was `actor.location`, placing the PC near the ordinarily born
NPC. It did not walk there, run near physical AI, connect over TCP or render
the shop. These receipts establish the bounded source command/service path,
not Wine parity or arbitrary campaign trading. Earlier failed attempts remain
preserved separately and are not included in the passing claim.

Private receipt root:
`local-data/research/original-merchant-purchase-2026-10-16/runs/run4/`.

| Receipt                     | SHA-256                                                            |
| --------------------------- | ------------------------------------------------------------------ |
| `manifest.json`             | `03f722d766d1d5639e3f957becf1ce85a9eaedbcc49391fefc4dca2dd0bf6a14` |
| `purchase/run1/report.json` | `3ae9ad57c2c0484d9c1cad835f7db5414bf65ecb42b49c0728935e360a36cedd` |
| `restore/run1/report.json`  | `483f64522ef0ad24af9d58a0c51fccd74b1a7c03aef1b546d9b33976def74ae8` |

Final combined receipt:
`local-data/test-results/2026-10-16-merchant-purchase/verification.json`,
SHA-256 `b9ca089a1c24016e5cb5ef4ea94a47f066760a4f68acef2f254dfc0fc960f790`.
After all checks, the 373 runtime inputs and complete original closure still
matched; all 13,276 non-Markdown source inputs were unchanged. Markdown
documentation is the sole excluded input category. The receipt preserves the
separate build, Node, rendered UI, production UI restore, workshop and original
source purchase scopes.

## Idle state, restoration and historical verification

Native NPC callbacks may advance their saved deadlines while browsing remains
open. The AI adapter classifies a near callback as scheduling-only only when
the heartbeat is provably unbound both before and after dispatch, no physical
branch ran, and the NPC flags stayed unchanged. A bound heartbeat remains a
mutation even when its only effect is a Gold change. The current driver performs
no additional script-capable work after that proof; future callers that do must
recheck at the end of the draft or retain conservative mutation classification.

Fresh checkpoint restoration prepares generated dialogue targets from the
candidate script attachments and the admitted complete dialogue program. The
target registration participates in rollback and is published only after the
restored script state commits. A copied NPC therefore retains its actual source
dialogue identity without inheriting a stale initial attachment.

The source program and complete source descriptor must be explicitly admitted.
Compilation, authored service tests, original-source headless evidence and
rendered/Wine acceptance are separate verification boundaries.

The historical October 16 protocol9/rules-v39 headless receipt restored the
actual saved source world into one fresh AuthorityServer, bound copied Gaylin
to complete DLG2816, and repeated an offered Barter reply. Its 27 identified rows
remained private; the NPC retained 1,143 Gold and the PC retained 400. Six
ordinary 250 ms ticks advanced six native AI callbacks and 12,000 game ms while
preserving the exact lease, stock order/grid, RNG and scheduled refresh. Owner
Close succeeded; foreign and expired tokens rejected. A fully validated
checkpoint then positioned the PC outside the stock's interest region and
aligned every world AI clock with the script/calendar clock just before the
existing native22 deadline. One ordinary tick matched all 47 independent source
draws, reset 27 old rows and created 29 ordered items plus 1,131 stock Gold in
the native 960-cell grid. All 371 recorded implementation hashes and original
inputs matched after teardown.

This receipt uses commands through socket facades, not a TCP or renderer session.
It deliberately reuses the earlier saved world rather than repeating its walk
or waiting twelve real hours. That immutable predecessor proves the first
1,143-Gold sweep and 32-proof late-fault rollback, but its final synthetic clock
setup failed and is not a completed acceptance run. The later strict setup passed
without weakening checkpoint validation. Reports remain private under
`local-data/research/original-stock-refresh-2026-10-16/merchant-session-current/runs/`.

That historical Linux Electron regression passed 122 tests / 1,063 assertions, including
four merchant cases / 46 assertions for ordered escaped labels, private state,
paused Close, stale-page clearing, uncertain requests and teardown. Application
errors and failed requests are empty, and the local host is stopped. These
authored UI cases do not establish Wine or retail interior-frame parity.

`stageOriginalMerchantOpen` stages the reviewed native mode1 sequence through
required synchronous host capabilities in one `ScriptTransactionDraft.guard`:

1. Validate the PC, NPC, source admission and private owner generation, then
   stage dialogue close and meeting-memory finalization.
2. Resolve substitute stock and transfer each current typed Gold pile to the
   merchant using its exact retained handle and captured quantity. Reread stock
   after every transfer, including lifecycle and inventory hooks.
3. When the merchant has no recursive PC leader, identify every current merchant
   item and then every captured substitute item. Newly created merchant Gold
   participates. Identification ORs1 without replacing other item flags.
4. Resolve substitute stock again, assign the private PC-to-stock UI lease,
   repair PC and stock inventories, and arrange non-PC stock whose merchant's
   immediate leader is not the opening PC
   horizontally when fewer than two PC UI owners hold it. Packing failure
   retains the original icon positions and still permits opening.
5. Run the real saved stock-refresh service and the PC ItemStolen flag branch.

The source basis is `00572510`, `00572640`, `005727B0`, `004643D0`,
`005761D0`, `004670A0` and `004640C0`. Immediate leader and recursive PC leader
are separate source predicates. Stock refresh checks its native eligibility
before canceling matching type22 events and requesting a random delay with
12–24 game-hour bounds; a rejected gate must not consume that RNG draw. The
callback owns saved event identities and the original multiplayer adjustment.

Those requested bounds do not establish a uniform native delay. Fixed-byte
checks of `004CEF00`/`004CEF50` show that this executable's sampler returns only
15 bits. The resulting stock delay is 43,200,000–43,232,767 milliseconds, before
the multiplayer right shift. Equal random bounds consume no native draw. The
ScriptEngine now saves an explicit RNG profile; reviewed merchant worlds select
the original LCG, and typed stock events share its game clock, queue and draft.
The [stock-refresh kernel](ORIGINAL_STOCK_REFRESH.md) preserves native gates and
generation order. The authority adapter binds real retained item births and
source services to merchant opening. Wine parity still requires its own run.

The kernel provides no ownership, currency, repair, refresh or identification
ledger. The host must bind real services, reviewed source facts and exact
instance/registry guards through commit and rollback. Every capability is
required; a source-bound proof that a branch is already a no-op can fulfill it.
No capability may independently commit or publish. Failures identify their
operation and poison the enclosing draft, including caught failures.

The October 16 primary executable export of `005764B0` confirms its parent
repair gate. It calls `004612A0`, which requires an item with the Inventory
flag and reads the complete parent handle. An exact match with the expected
holder returns without mutation; a missing or different parent warns and
force-removes the item. The admitted source lists already require reciprocal
parents and unique item identities. `stageOriginalInventoryRepair` now also
preserves the complete reviewed loop: duplicate tail compaction, selective
count rereads, parent checks and ART repair before equipment/hotkey exemptions.
It requires real staged drop/arrange/check/transfer capabilities for the mutable
ART branch; an unchanged source inventory does not authorize those operations.
Seventeen focused tests cover ordering, stale-slot behavior, asynchronous
capability rejection and transaction rollback. The authority adapter supplies
source-bound repair no-op admission, saved stock due dispatch and private
session binding for the captured merchant profile.

The bounded authority rejects a zero/nonprogressing Gold sweep instead of
reproducing the native infinite retry after a Destroy veto. It requires current
reciprocal positive Gold and rejects unsupported inventory/profile states.
Barter mode1 preserves the substitute's lock/trap state and does not authorize
direct Container Use. The bounded purchase driver above builds on these opening rules. The
complete admitted source dialogue drives opening, and the saved due service
uses the original stock-generation kernel.

`stageOriginalMerchantClose` requires the exact current immutable session,
owner generation, PC, merchant and stock lease. It releases that lease and
returns `destination:'world'`; it never automatically runs source line82.
Native `00572510 -> 00551A80` closes the dialogue on barter opening, and
`00573440` tears inventory down to the main UI. This initial authority profile
has no item-drag state; a host with a live drag must reject until it supports
native drag settlement. Private leases are not persistent item ownership.

## Saved item identification and Gold recipients

`InventoryOwnership.bindIdentificationProfile` accepts a synchronous immutable
source review before dynamic births. Only approved items acquire an
`identified` checkpoint field. Identification sets the original bit0 while
preserving every other source flag, the ECS/Flags objects, prototype and item
permissions. `isIdentified` reads this explicit saved bit; it is not the native
effective-identification predicate for ordinary or technologically simple items.
Future retained Gold resets to its source flags on prebirth rewind and restores
the saved bit when reactivated. The ownership participant is the sole physical
flag writer; source guards validate the ledger before comparing source flags.

`AuthorityGold.stageRecipient` explicitly enrolls a reviewed active NPC with an
original null Gold cache. It requires source-lineage attestation and the native
grid profile. Currency reads and adjustments do not auto-enroll unrelated NPCs
or scan their inventories to manufacture a balance. Enrollment, the reciprocal
dense owner list, real Gold allocation, quantity and cache update share one
transaction. Checkpoint restore reconstructs the exact additional cache-owner
partition; rewind removes future recipients and resets their retained caches.
Fixed source owners remain required. Superseded flags, recipient partitions,
components and owner lists reject rollback before shared RNG can rewind.

Original Gold births now require a branded SEC/MES terrain witness at the
recipient's actual birth location. Creation adds Dynamic and sets or clears
Wading according to native metadata, preserving DisallowWading. The source
witness includes that terrain identity; grid/template review accepts the
corresponding flags only through the currency service's retained lineage.
Terrain drift is checked before registration/ownership apply. Gold snapshot2
and checkpoint31 retain the identity through fresh restore and exact
rewind/replay; the current integrated rules identity is v41. Owned workshop Gold
records a null terrain identity; it cannot
import original terrain lineage. This covers creation, not subsequent wet/dry
drop transitions.

Original startup worlds can declare `OriginalItemBirthTerrain.json` without a
stock recipe or non-Gold birth service. Existing fixed startup piles remain
usable without that catalog, but creating replacement Gold then rejects without
changing balances, caches or allocations. A declared catalog requires the
reviewed original startup currency profile; it does not opt in merchant stock.

The strict `OriginalMerchantInventoryContent` loader separately verifies all
28 source stock items and seven copied NPC children against MOB/PRO bytes,
complete converted documents, attachments and selected original ART frames.
It retains footprint, weight, effects, ordered-list and barter facts without
granting access to the locked substitute container. Production merchant
admission consumes this intake and the kernels through the adapter above.
`AuthorityServer` loads an explicit `rules/OriginalMerchantInventory.json`
against real source instances before startup births. The captured definition
is read-only host content and its hashed inputs join content identity. Missing
generator provenance or invalid declared inputs abort world loading. It adds
no public stock metadata or general trade permissions. Source-generated
dialogue targets require a separate admitted program and exact attachment
binding. Checkpoint restoration derives those targets from the restored
script candidate after its attachment transaction applies; removed or replaced
Dialog9 bindings therefore restore and roll back with their actual code identity.
Source lookup uses the canonical converted `sourcePath`. The real Manager
registry uses each captured runtime `entity.id`, which can differ from that
path; both identities and their exact instance references remain guarded.

## Source Talk conditions

SCR2816 checks `objHasSurrendered` and `objIsDead` before opening dialogue.
Primary `004451B0` cases25 and22 delegate to `004AF210`/`004AAB00` and
`0045D8D0`/`0043D600`. Surrender requires native NPC type16 and
CRITTER_FLAGS bit0x4000, with Fleeing bit0x10 taking precedence. Death reads
effective maximum HP minus HP_DAMAGE; a null scalar handle is dead. Empty
quantified selections still match neither any nor every.

ScriptEngine uses synchronous draft-aware host capabilities for present objects.
The original merchant host admits the captured healthy source copy only, proves
its native maximum HP85 and unchanged damage/effects/flags, and rechecks the
source witness at commit. This does not implement general surrender or combat
transitions. Generated greetings resolve names through the immutable source
actor path while retaining the runtime copy's separate identity.
