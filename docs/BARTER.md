# Original barter implementation

The engine now connects source-backed pricing, whole-item transfer and Gold
settlement to private merchant offers. An offered original `B:` reply opens the
reviewed shop; the controlled PC can buy and sell offered whole Food, Generic or
Written items through one authoritative script draft. Real Gold objects, cached
character references, quantities, ownership and retained births supply the
state. Original startup creates the reviewed PC's real 400 Gold and carried
clothing before fixed ownership is captured.

Current compatibility is protocol11, checkpoint31 and rules suffix
`calendar-social-campaign-merchant-items-v41`. The original-data sale witness
buys the retained wine for24 and sells that same object for5, leaving PC381,
merchant1162 and27 stock items. Independent source arithmetic, exact identity,
privacy, rewind and separate-process fresh restore pass. See
[selling and its verification boundaries](re/ORIGINAL_MERCHANT_SALE.md).
The preceding merchant-sale baseline passed 2,897 Node tests, strict TS7/production builds, 130 rendered
cases / 1,149 assertions and the native inventory workshop, with no recorded
application errors or failed requests and stopped child hosts. All 13,284
non-Markdown source/fixture hashes and the original closure remain unchanged;
see the [combined receipt](DEVELOPMENT.md#original-merchant-selling).

The newer [ordinary shop-entry witness](re/ORIGINAL_SHOP_ENTRY.md) passes original
door Use, indoor movement, automatic roof uncovering, visible Gaylin,
Talk/Barter, buying/selling and ordinary UI Save/Load through the real
Electron/TCP client. It adds normal near AI callbacks, private observer checks
and source sprite/stage pixels before and after load, with no recorded errors
or failed requests and a stopped host. Two client lifecycle fixes pass all 69
related regressions and the strict production build; the full baseline suites
above were not rerun. The setup starts at a labelled outdoor checkpoint,
without establishing a walk from spawn or Wine parity.

The historical protocol10/rules-v40 run4 original-source purchase and
separate-process fresh restore passed against the corrected captured-price
implementation. The final strict TS7 build passed 811 authored files, 2,399
original scripts and eight owned modules; all 2,843 Node tests passed. Rendered
UI regression passed 126 cases / 1,100 assertions with no application errors
or failed requests and a stopped host. Production UI restore and the actual
Electron/local-authority inventory workshop passed. That workshop used renderer
evaluation (`nativeInput:false`), with no application/request errors and a
stopped child host. That historical receipt did not certify original merchant/TCP behavior.
Wine parity is unverified. Historical receipts below describe earlier deliveries.
Equipment trading, stack splitting, nonempty BuyObject scripts and arbitrary
campaign trade remain incomplete.

Effectful orchestration requires a host guard bound to
`ScriptTransactionDraft.guard`. This revocable synchronous boundary poisons the
entire transaction on an escaped error, including a helper's own validation or
overflow fault. An outer driver catching that error cannot commit earlier
debits, item moves or hook effects. Promise-returning preparation is rejected.

## Pricing

The PC-seller branch adds source-ordered raw-worth/destroyed-ART gates,
Expert Haggle and buyer-list eligibility, final Fence/Stolen checks, retail
reduction, Haggle and item-HP arithmetic. Positive native quotes are distinct
from cash-clamped offers of0. Its formula and empty-slot17 admission are
documented in [original merchant selling](re/ORIGINAL_MERCHANT_SALE.md).

`server/trade/OriginalBarterRules.ts` implements the original NPC-sells/PC-buys
branch: identification and effective worth, packed Haggle points/training,
Willpower caps, extraordinary Intelligence, local-PC difficulty, merchant
eligibility, retail markup, reaction adjustment and the final minimum price.

Every effective input is explicit. The caller must derive current effects,
stats, difficulty, identification and reaction from the actual participating
objects. There is no assumed neutral reaction or fixed wine price. Multiplication
order and division toward zero match the original in the supported range.
Signed 32-bit intermediate overflow rejects explicitly; reproducing wrapped
negative prices is outside this adapter's policy.

The current merchant authority explicitly binds the single controlled, reviewed
PC to the original local-PC pricing branch and reads difficulty from the
identity-bound campaign definition. Source `004C62E0` compares the exact local
PC handle before applying difficulty; this does not authorize that adjustment
for every PC or an observer. Missing campaign pricing context rejects instead
of assuming a difficulty.

The original values called **worth** and **price** differ. An unidentified item
has effective worth 300; an identified item's worth is at least 2. The quote
then applies retail/Haggle arithmetic, reaction and minimum-price rules.
Master Haggle bypasses the original WontSell/worn-slot eligibility filter;
transfer authorization and equipment removal still require their own checks.

## Item transfer

`server/trade/OriginalWholeItemTransfer.ts` orchestrates ordinary, unworn whole
items at the original default inventory location. Its host supplies current
candidate ownership, original hooks, removal checks, capacity/grid selection,
reciprocal insertion and maintenance.

| Source state    | Original sequence                                                                                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Held item       | Transfer32 on the recipient, with old holder as triggerer and item as extra; removal check; insertion check; remove; insert; cancel decay; request two-day decay if currently eligible |
| Ground/new item | Get4 on the item, with recipient as triggerer; insertion check; pickup; insert; cancel decay                                                                                           |

Permission hooks run before subsequent checks. A veto or rejection can retain
permitted hook effects in the caller's draft. Removal resolves the current
parent after those hooks. Insertion includes RemoveItem28/InsertItem21 and
reviewed owner maintenance through the host capabilities. Decay eligibility
must observe placement after insertion hooks. Cancellation clears matching
events only when the item is currently ineligible for decay; an eligible ground
item retains its existing timer. The original held path includes
a NoDrop check absent from one inspected community implementation.

Equipment, explicit slot overrides, stack merging, weight effects and
broader item maintenance need their complete source policies. These kernels
cannot make unsupported items transferable by calling eager Take/Put methods.

`OriginalInventoryGrid.ts` implements the original default insertion checks and
rectangle search. Critters have 10 columns by 12 rows; containers have 10 by 96.
Inventory ART dimensions round up in 32-pixel cells. Equipment locations
1000–1008 and hotkeys 2000–2009 do not occupy grid cells. The builder retains
ordered-list index + 1 in occupied cells and scans rows, then columns, for the
first complete free rectangle. List indices and grid locations are separate.

Permission reads run in source order: key-ring/weight checks, Technophobia,
Gold/Ammo stack matching, then icon space. Source Ammo weight multiplies the
adjusted unit weight by quantity **before** division by four. This corrects the
different arithmetic found in the inspected community implementation. Native
signed overflow, missing ART and malformed overlapping/out-of-bounds layouts
reject explicitly. The original missing-ART 1×1 fallback is not certified here.

The supplied inventory artwork verifies Gold as 2×1 cells and wine as 1×3.
Ground artwork is a different field and cannot supply these dimensions.

## Gold and settlement

`server/trade/OriginalGoldTransfer.ts` exposes phased planning and synchronous
draft-scoped execution. A critter's original `CRITTER_GOLD` field caches an
object handle. The balance lives on that Gold object's quantity; a container
finds its first matching standard Gold prototype. Source basic prototype 9056
corresponds to converted prototype 9076.

The original sequence captures the source quantity, invokes InsertItem21 on
that pile with the recipient as triggerer, ignores the default decision, and
then partially debits or calls high-level object destruction. An exhausted pile
retains its identity and destruction-hook semantics. The recipient's pile is
resolved **after** those effects. Existing credit adds to its quantity; absent
credit creates a real Gold object at the recipient's current location and uses
normal default-location transfer. Self-transfers and hook-modified ownership
therefore require fresh reads within the same draft.

The authoritative adapter rejects missing/insufficient payers, overflowing
quantities and failed insertion of newly created credit. These are explicit
host policies where the native helper can fall through or ignore failure.
Destroy vetoes also require purchase-level conservation validation before
commit. No separate scalar wallet is introduced.

The ordinary original purchase handler checks quoted funds, transfers goods and
settles Gold using the captured offered price. Goods hooks do not reprice that
purchase. Fresh post-goods worth supplies the trade-reaction calculation. The
authoritative conserving policy rechecks funds against the same captured price
before payment. `AuthorityOriginalMerchants` binds the driver to native transfer,
Gold and the same pending social/progression candidate, validates final delivery,
and replaces the consumed lease/offers atomically. Client commands carry opaque
server-issued offers, never prices, quantities or resulting balances.

Primary assembly `0057902D–00579034` and `00579443–0057946F` distinguishes this
ordinary path from flag `0x10`, which skips goods transfer and recalculates price;
`00579481` supplies the fresh worth read. That special branch is outside the
current whole-item driver. The before-purchase quote must still match the old
offer. Same-draft Haggle and reaction changes affect newly computed next offers,
not the captured amount paid for the ordinary purchase.

A legitimate transfer veto retains permitted preceding hook effects, expires
the offer view and makes no payment. Faults roll back the transaction, including
shared state and RNG. An insufficient-funds preflight runs no permission hooks
and commits no candidate. Safe page recovery requires a fresh authoritative
`merchantUnchanged:true` rejection; uncertain submissions discard private
stock/prices/balances and never retry automatically. A postcommit snapshot
failure retires the new lease and reports `PURCHASE_COMMITTED` without undoing
delivery or payment. See [merchant integration](re/ORIGINAL_MERCHANT_OPEN.md) for
the exact command and client lifecycle.

`OriginalTradeReaction` uses the captured paid amount minus fresh worth. Candidate
Haggle, effective PC stats and reaction come from `OriginalConversationState`,
bound to the actual world ScriptEngine. No fixed wine price or neutral reaction
is substituted. Fresh source/view checks guard quotes through commit and rollback.

## Runtime currency

`AuthorityGold` binds the kernels to real ECS Gold components and the same
ownership ledger used by inventory and item destruction. Allocation reserves
an entity without registration, dirty entries or notifications. Registration,
ownership, quantities and cache changes commit together; creation events and
private inventory invalidation follow the commit. Preparation faults and unused
transactions dispose reserved objects and release their IDs and pool entries.

Original `hasGold` condition2 compares signed quantities inclusively. Its
any/every selectors require a nonempty matching set. `adjustGold` action35
selects one object: a positive delta grants, a negative delta removes, and a
null target or zero adjustment does nothing. An insufficient original-script
debit leaves the pile unchanged. Negating INT32_MIN and overflowing credit are
explicit faults. Readable scripts use `goldAmount`, `hasGold`, `adjustGold` and
`transferGold`; all observe the current draft. Direct queries of a destroyed
Gold object retain its positive source quantity, while its former owner's
cleared cache reports zero.

The original loader resolves stored cache IDs without scanning inventory to
repair null values. The converter preserves omitted and explicit null fields;
explicit handles resolve through the original object/ownership graph. Invalid
or contradictory references reject under the import policy.

The currency representation introduced with schema28/rules v34 stores births,
quantities, cached handles and an allocator alongside the sole ownership
parent/list/tombstone partition; the current integrated checkpoint is schema31/rules v41.
Its immutable `originalStartup` marker records opt-in initialization provenance;
restoration validates it and never grants starting money or clothing again.
An older checkpoint deactivates future births while retaining their entities.
Replaying the same birth declaration reuses its identity; a different birth
pose/map advances past the occupied ID. Fresh hosts reconstruct the candidate
universe before validating ownership, equipment, carrying weight, script timer
targets and AI registry identity. Old development saves reject.

The `owned-single-cell-v1` insertion profile retains its declared PC/container
recipient policy for owned modules. `original-grid-v1` additionally requires
live source insertion capabilities, complete candidate-layout validation and
central NPC CheckWield staging. It can admit reviewed NPC recipients. It appends
the ordered inventory list while independently saving the native grid location;
removal compacts list indices without moving surviving icons. Fresh-host restore
validates saved icon positions against the candidate universe, including newly
allocated Gold, before applying anything. Unsupported native host bindings have
no one-cell fallback. The ordinary JSON Gold module loader retains the owned
profile. `rules/OriginalStartup.json` selects the source grid for the reviewed
Human male/background 0 startup PC, using source-checked templates and raw ART
metadata. That startup binding manages only the PC cache. The currency kernel
also supports explicit, source-attested lazy NPC enrollment through
`stageRecipient`; reads never enroll unrelated NPCs. A production merchant
binding can opt into the source inventory/grid profile described below. The carried starting suit
has weight-only admission without equip, appearance or transfer permissions.
Source Gold is weight0; quantities are never a second wallet balance. See the
[owned currency workshop](../examples/economy-workshop/README.md).
New Gold registration combined with a party AI transition in the same draft
rejects until their participant ordering is coordinated. Quantity-only changes
do not introduce a registry change. NPC births and original merchant placement
remain outside the owned insertion profile.

If a critter cache is null while a matching Gold stack already exists, the
native merge path remains unsupported and rejects at its original lookup point.
It never appends a duplicate pile or repairs the cache by assumption. Equipped
and hotkey entries count toward ordered-list indices without consuming grid
cells, so native restore checks those limits independently. Rollback preflights
the complete registration/ownership/currency group before undoing any member;
ScriptEngine performs all declared rollback preflights before shared state or
RNG can rewind. A stale reference in that group leaves the committed state intact.

## Source merchant inventory binding

The [recipe parser and stock-refresh integration](re/ORIGINAL_STOCK_REFRESH.md)
preserves native ordered entries, scheduling, due gates and lifecycle order.
Reviewed item/Gold births, restoration, native drops and the explicit
server-owned interest/vicinity policy support the admitted source5 stock.
This bounded profile does not authorize other merchants or recipes.

`rules/OriginalMerchantInventory.json` opts into the recovered stock and copied
item definitions. Its runtime host binds the 28 fixed stock allocations and seven
exact copied children to source ART footprints, original icon positions and item
flags. The original seven selected NPC items stay in order; one separately born
native Gold pile can extend that inventory through an explicitly enrolled cache.
Identification and ordinary stock arrangement share the central ownership writer.
Worn/hotkey positions keep their original identities. Source field changes reject
both stale apply and rollback before other state or RNG rewinds.

The earlier original-source headless authority witness swept all 1,143 stock Gold to the
copied merchant, identified current merchant/stock items, arranged stock, checked
native AI's bow/armor/external Ammo selection and restored same/fresh/prebirth
checkpoints. Locks, traps, owner-list order and the PC's 400 Gold stay intact.
Native zero magic-weight adjustment is verified, including nonneutral complexity;
nonzero adjustments need the full aptitude service. This is no permission to move
arbitrary source stock or change the seven selected NPC items. That receipt
predates the current dialogue/purchase integration and does not certify it. Evidence is in
`local-data/test-results/2026-10-16-merchant-runtime/`.

The current host admits the exact PC's purchased source allocations for repair,
grid validation, carry weight and private inventory projection. Ordinary held
insertion preserves source identity and uses the actual default-PC background,
complexity, capacity and inventory ART. Both held PC and stock outcomes are
checked ineligible for native decay; an insertion hook that redirects the item
to ground or a junk pile faults until those event policies exist.

## Runtime work still required

- Extend the [bounded generator/native AI integration](re/ORIGINAL_GENERATORS.md#bounded-native-npc-ai)
  beyond the passed birth, restoration and selected ordinary shop-entry checks.
  A complete route from the original spawn and broader physical AI remain
  unfinished. Unsupported native branches still fault explicitly; the generated
  NPC is not a complete campaign merchant or AI implementation.
- Extend the recovered zero-adjustment weight profile with broader aptitude and
  effects, equipment trading, stack merging/splitting and seller-direction rules.
  The seven selected copied NPC items remain outside ordinary trade admission.
- Extend the passed source purchase/sale, TCP privacy, rendered controls and
  restore checks beyond the selected shop to full travel and Wine acceptance.
  Native Close returns to the world and does not automatically resume the
  stored dialogue continuation.
- Expand beyond the reviewed merchant/default-PC profile to other merchants,
  campaign dependencies and creation/background/tool grants. Direct access to
  the locked/trapped substitute remains a separate permission.

The expanded private fixture's 13 recipe-owning containers are admitted through
`rules/OriginalInventorySources.json` only after source-byte, inherited-field,
runtime-alias and loaded-instance checks. Recipe IDs, original locks/scripts and
existing stock remain intact. This is preservation, not recipe execution,
merchant stock refresh or transfer permission; it does not make locked wine
available through ordinary Take/Put. The [module calendar](re/ORIGINAL_GENERATORS.md#saved-module-calendar)
is likewise a saved source-time prerequisite, not a completed merchant AI.

Gaylin's original barter dialogue and substitute stock contain an actual wine
bottle. That stock is locked and trapped; ordinary container access stays
protected. The merchant's Elf/Human racial reaction adjustment differs from
Sogg's reviewed pair, and his original effects/generator flags use their own
reviewed profile. Its effective MOB overrides the prototype's empty inventory with seven
immediate items. A real birth must duplicate those objects and reparent their
list entries. Read-only executable tracing now establishes the copy-stage
cached Ammo policy: the generic field copier duplicates the handle value
unchanged, while recursive inventory copying replaces and reparents the seven
list entries. The resulting Arrow cache still targets the seed's original Ammo,
not the copied Ammo. Gaylin's inventory source is zero, so the refresh gate returns
before clearing or regenerating inventory and does not repair the cache. The copy
adapter preserves this distinction through the admitted world profile. His verified same-tile birth location has no original tile Use
script. These static facts alone do not constitute a complete world-initialization or live
generator implementation.
A generated Gaylin copy clears Off/Invulnerable, gains Dynamic and
Generated, keeps the substitute-stock handle and receives birth-location day/
night standpoints. The hidden seed must remain unchanged. Opening original
barter first transfers the stock's Gold into the NPC and identifies stock when
the NPC has no PC leader; it does not unlock the trapped container. Full source
Gaylin dialogue compiles all 191 rows and uses required transactional training,
healing, quest and story service capabilities; those bindings do not establish
arbitrary campaign completion. MA reads effective original stat16, TA its
negation; both use inclusive signed thresholds. Full playable Sogg
wine acquisition and its low-reaction dialogue page remain unfinished.

## Current purchase evidence

The run4 protocol10/rules-v40 source witness ran the original 191-row Gaylin Talk
and offered `B:` command, then bought the exact retained Food/wine allocation
(prototype10113, NAME3608). Independent native integer arithmetic gave 24 Gold;
settlement left the PC with 376, the merchant with 1,167 and 26 stock items.
Delivery, native grid, carrying weight, identification, one-use/replay rejection
and private owner/observer projections passed. Same-world rewind/replay and a
separate-process fresh restore preserved the purchased allocation and balances.
All 373 runtime hashes and the complete original input closure matched after
both worlds stopped. The [receipt identities and verification boundary](re/ORIGINAL_MERCHANT_OPEN.md#current-purchase-verification)
are recorded separately from historical results below. Run4 uses the corrected
ordinary-buy captured-price code. Run3 remains preserved as an earlier-tree
receipt without price-changing hooks; it is superseded for current acceptance.

Only `actor.location` changed in a fully validated current checkpoint to place
the PC near the ordinarily born merchant. This proves the command/service
path, not a walk, TCP connection, renderer, near physical AI route or Wine
gameplay parity. The final strict build, full Node suite and authored rendered
UI regression passed with the counts above. Production UI restore and the
inventory-workshop renderer-evaluation regression also passed. The detailed
merchant document records the final receipt; none of those receipts certifies
source-native merchant, TCP, OS-input or Wine behavior.

## Historical evidence

The following receipts predate the protocol10/rules-v40 purchase change. They
remain evidence for their recorded source, kernel, opening, restock and renderer
scopes, without certifying a current complete purchase.

The earlier source headless generator receipt passed natural birth, distant AI
recurrence, pause/RNG/calendar freeze and retained same/fresh-host restoration,
with real 400 Gold and a carried starter suit. All 341 source inputs match and
18,380 private fixture files remain unchanged. The earlier near-route receipt
remains partial after its later private pause-baseline assertion failure.

The earlier native acceptance passed 95 inputs, 812 observer snapshots, four restores
and exact moving/waiting/dismissed AI/calendar state, with no application,
asset-request or privacy errors and a stopped host. Its four load acknowledgements
took 1.53–1.60 seconds. The 94 focused cases and strict production build passed;
the 118-case UI baseline passed. Source atlas attachment and roof occlusion
were verified; a visible frame awaits ordinary interior entry. That receipt did
not claim a private merchant session, purchase or original Wine trading parity. See the
[precise verification scope](re/ORIGINAL_GENERATORS.md#current-verification-scope).

The preceding copy/starting-inventory delivery's actual-source headless witness passed real 400 Gold, carried
clothing, source grid/weight checks and same/fresh-host restoration. The separate
actual-source ECS-copy witness passes the exact eight-object graph, source cache
and child placement, publication, rollback/pool cleanup and fresh identities.
Its 1,946 Node tests, strict TS7 checks for 693 authored files and production
builds passed.
Native acceptance passed 93 inputs/read checks, including five starter-inventory
checkpoints and Sogg dialogue/orders, source motion, travel and same/fresh-host
restoration. Application errors, failed asset requests and privacy errors are
empty; host cleanup passed. Rendered UI regression passed 118 cases / 1,017
assertions. The native run covers the existing Sogg/startup slice; it does not
establish a live generated merchant.

A subsequent 16 completed read-only exports trace typed field copying, source-zero
refresh gating, AI registration and birth-tile script lookup. Fixed executable
bytes support the cache policy above. Original MOB/SEC checks establish the exact
birth tile and a byte-exact sector roundtrip retaining all 24 tile-script records;
no script is attached to the seed tile. This remains static source evidence; at
that stage live NPC birth, other initialization callbacks and merchant purchases
were still to implement.
A further 13 completed read-only exports establish the bounded birth
initialization order and tile metadata path; the copy adapter implements that
reviewed branch without claiming world admission.

Additional read-only exports and independent inventory ART witnesses are kept
privately under `local-data/research/original-merchant-runtime-2026-10-15`.
These establish format/arithmetic/source facts; they are not a native witnessed
merchant-purchase result. Tests distinguish those facts from host integration
and remaining gameplay.

The supplied executable, source headers and data are retained unchanged.
Private research is under
`local-data/research/source-barter-settlement-2026-10-15/`, including 40 completed
read-only Ghidra exports, fixed byte witnesses and original table checks.
Owned tests cover pricing boundaries, phased gold reads, transfer ordering and
shared ScriptEngine commit/rollback. They establish the declared kernels;
original Wine trading parity and a playable purchase are separate acceptance
requirements. Retail data and research exports stay private.

The preceding runtime currency delivery passed all 1,730 Node tests, strict TS7 checks
for 672 authored files, production builds and all 2,399 original script modules.
That delivery passed 118 rendered UI cases / 1,017 assertions. Its native currency,
workshop and original Sogg regressions passed without application errors or failed asset requests;
currency checks include visible balances, retained exhaustion and exact
same/fresh-host restoration. Six new read-only executable exports, 15 byte
witnesses and the real guard's cached 37 Gold verify the cache/script boundary.

The preceding kernel delivery passed all 1,655 Node tests, including 48 new barter/guard
cases, strict TS7 checks for 660 authored files and the production build with
all 2,399 original script modules. The 116 rendered UI cases / 1,000 assertions
and native workshop/Sogg regressions also pass without application errors or
failed asset requests. Native checks cover existing gameplay; they do not
establish a playable original purchase.
