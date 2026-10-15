# Original barter implementation

The engine now has source-backed pricing, whole-item transfer and gold
settlement kernels, plus real runtime Gold objects, cached character references,
saved quantities and retained births. Their host capabilities operate inside
one authoritative script draft. A playable merchant session still requires the
bindings listed below; the existing `B:` dialogue handoff remains unavailable.

Effectful orchestration requires a host guard bound to
`ScriptTransactionDraft.guard`. This revocable synchronous boundary poisons the
entire transaction on an escaped error, including a helper's own validation or
overflow fault. An outer driver catching that error cannot commit earlier
debits, item moves or hook effects. Promise-returning preparation is rejected.

## Pricing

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

| Source state | Original sequence |
| --- | --- |
| Held item | Transfer32 on the recipient, with old holder as triggerer and item as extra; removal check; insertion check; remove; insert; cancel decay; request two-day decay if currently eligible |
| Ground/new item | Get4 on the item, with recipient as triggerer; insertion check; pickup; insert; cancel decay |

Permission hooks run before subsequent checks. A veto or rejection can retain
permitted hook effects in the caller's draft. Removal resolves the current
parent after those hooks. Insertion includes RemoveItem28/InsertItem21 and
reviewed owner maintenance through the host capabilities. Decay eligibility
must observe placement after insertion hooks. Cancellation clears matching
events only when the item is currently ineligible for decay; an eligible ground
item retains its existing timer. The original held path includes
a NoDrop check absent from one inspected community implementation.

Equipment, explicit slot overrides, stacks, weight effects, grid footprint and
broader item maintenance need their complete source policies. These kernels
cannot make unsupported items transferable by calling eager Take/Put methods.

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

The original purchase handler checks quoted funds, transfers goods, settles
currency and then applies the trade reaction adjustment. The future adapter
must bind that whole sequence to one rollbackable transaction and publish
private views only after success. Client commands carry server-issued offers,
not prices or resulting balances.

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

Checkpoint schema20/rules v26 stores currency births, quantities, cached handles
and an allocator alongside the sole ownership parent/list/tombstone partition.
An older checkpoint deactivates future births while retaining their entities.
Replaying the same birth declaration reuses its identity; a different birth
pose/map advances past the occupied ID. Fresh hosts reconstruct the candidate
universe before validating ownership, equipment, carrying weight, script timer
targets and AI registry identity. Old development saves reject.

Creation currently requires an explicit `owned-single-cell-v1` insertion
profile and declared PC/container recipient IDs. This modern owned module policy uses list
cells and checks supported carrying capacity; it does not certify original
icon footprints or inventory-grid placement. Original merchant creation needs
that separate binding. Source Gold is weight0; quantities are never a second
wallet balance. See the [owned currency workshop](../examples/economy-workshop/README.md).
New Gold registration combined with a party AI transition in the same draft
rejects until their participant ordering is coordinated. Quantity-only changes
do not introduce a registry change. NPC births and original merchant placement
remain outside the owned insertion profile.

## Runtime work still required

- Bind effective item weight, footprint, effects, current reaction and Haggle
  services, original transfer hooks and trade reaction effects.
- Add private server-owned trade sessions, stale-offer checks, atomic buying,
  observer privacy and explicit close-to-stored-dialogue continuation.
- Add a reviewed merchant region/profile and legitimate starting/acquired
  player funds. Normal character creation's original economy remains pending.

Gaylin's original barter dialogue and substitute stock contain an actual wine
bottle. That stock is locked and trapped; ordinary container access stays
protected. The merchant's Elf/Human racial reaction adjustment differs from
Sogg's reviewed pair, and his original effects/generator flags need their own
profile. The stock wine needs a separate lifecycle review. Full playable Sogg
wine acquisition and its low-reaction dialogue page remain unfinished.

## Evidence

The supplied executable, source headers and data are retained unchanged.
Private research is under
`local-data/research/source-barter-settlement-2026-10-15/`, including 40 completed
read-only Ghidra exports, fixed byte witnesses and original table checks.
Owned tests cover pricing boundaries, phased gold reads, transfer ordering and
shared ScriptEngine commit/rollback. They establish the declared kernels;
original Wine trading parity and a playable purchase are separate acceptance
requirements. Retail data and research exports stay private.

The runtime currency delivery passes all 1,730 Node tests, strict TS7 checks
for 672 authored files, production builds and all 2,399 original script modules.
Rendered UI validation passes 118 cases / 1,017 assertions. Native currency,
workshop and original Sogg regressions pass without application errors or failed asset requests;
currency checks include visible balances, retained exhaustion and exact
same/fresh-host restoration. Six new read-only executable exports, 15 byte
witnesses and the real guard's cached 37 Gold verify the cache/script boundary.

The preceding kernel delivery passed all 1,655 Node tests, including 48 new barter/guard
cases, strict TS7 checks for 660 authored files and the production build with
all 2,399 original script modules. The 116 rendered UI cases / 1,000 assertions
and native workshop/Sogg regressions also pass without application errors or
failed asset requests. Native checks cover existing gameplay; they do not
establish a playable original purchase.
