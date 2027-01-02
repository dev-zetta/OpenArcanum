# Original merchant selling

The authoritative merchant service supports selling reviewed whole Food,
Generic and Written items already held by the controlled PC. Buy and Sell use
separate one-use offers from the same private merchant page. Selling transfers
the retained object to the merchant's substitute stock and pays from the
merchant's real Gold object. Equipment, stack splitting, arbitrary campaign
goods and nonempty native BuyObject scripts require further work.

Current compatibility is protocol11, checkpoint31 and rules suffix
`calendar-social-campaign-merchant-items-v41`. No older development-save
migration is maintained. A merchant lease and its offers remain session-only.

## Source evidence and admission

The reviewed executable has SHA256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
Read-only Ghidra exports for this delivery are retained privately under
`local-data/research/original-merchant-sale-2026-10-17/primary-attempt1/`
and `primary-attempt2/`. They supplement the existing barter settlement and
inventory-source research; no analysis or reference-game files are replaced.

`rules/OriginalMerchantBuy.json` opts into selling. The real loader requires
the exact branded v1 recipe catalog, the complete captured buy MES and the
selected source5 row's complete native PRO/facts closure. Twelve shared PRO
references retain their exact recipe paths and hashes; the original row also
requires thirty source-only records. Those records do not grant item-birth,
ART, runtime prototype or transfer permission. New source inputs and the
loader's content identity participate in world compatibility.

Native `004BFAA0` parses the buy row; `004BF5D0` copies an already parsed
structure. `00464200` checks a holder's own source before its exact substitute.
`004641A0` uses the Container source field or the Npc's Critter source field.
The reviewed merchant has source0 and its substitute has source5. Numeric
matching uses basic prototype identity, not an item name. `ALL` terminates the
native row parser at its first token.

The native prototype validator `004E5470` accepts a null handle. Requiring
available, complete PRO bytes is therefore an explicit stricter authority
intake policy; it does not establish native process-local handle availability.
The loader grants its brand only after its own checks. A caller-supplied
boolean or same-prototype object cannot supply that proof.

## Eligibility and price

`OriginalMerchantSaleEligibility` follows `00462170` in source order:

1. Reject raw `ITEM_WORTH` zero, even if unidentified effective worth is300.
2. Reject destroyed item ART: current ART kind6 with bit`0x400` set.
3. Below Expert Haggle, require BuyObject17 to return exactly1, then require
   the buyer's source list to accept the item. Expert/Master bypass these two
   checks only.
4. Read the current Fence NPC flag after those checks. Without Fence, reject
   the current Stolen item flag.

Native wrapper `00441980` supplies the merchant as ATTACHEE, the PC as
TRIGGERER and the item as EXTRA. The reviewed merchant's slot17 is absent.
The adapter proves both its candidate and live binding empty and pins that
proof through commit. A replacement script fails explicitly. It is never
silently treated as a no-op.

`OriginalBarterRules.originalPcSellQuote` follows `00461F80`. Effective worth
is `max(rawWorth, 2)` for an identified item or one with nonpositive complexity;
otherwise it is300. Raw worth0 remains a separate eligibility rejection.
Capture effective worth before eligibility; read current Haggle, retail
multiplier and item condition after it. When retail exceeds100, set
`worth = trunc(worth * (100 + trunc(3 * (100 - retail) / 8)) / 100)`.
Multiply that worth by
`trunc(Haggle / 2) + 50` and divide by100. If current HP is below maximum HP,
multiply price by current HP and divide by maximum HP. Negative results become0;
exactly1 becomes2. Other zeros remain0. Multiplications and truncating divisions
retain their native order. Rejecting signed32-bit intermediate overflow is a
modern authority policy: native arithmetic can wrap, and native division can
fault. The adapter rejects unsupported overflow/division paths explicitly.

Item maximum HP is raw `HP_PTS + HP_ADJ`; current HP subtracts `HP_DAMAGE`.
These source arithmetic results are not clamped. The PC-seller formula has no
buyer reaction-price multiplier. Its source and social inputs remain explicit.

`00578330` rejects a zero native quote before cash clamping, then calls
BuyObject17 again for a positive quote, including for Expert Haggle. That
additional call's refusal warning does not itself zero the price. The current
empty-slot adapter proves this extra call is also a native default. Click code
`00575360` caps the captured positive quote to the merchant's current Gold.
An empty wallet can therefore produce a valid offered payment of0.
Native UI preview and caching determine actual hook invocation counts. Batch
quoting and stale-offer revalidation are admitted only under the proved empty
slot17 profile; they do not reproduce arbitrary per-hover/per-click scripts.

## Settlement and private commands

`OriginalMerchantSale` stages the ordinary `00578EA0` PC-sells branch in one
real ScriptEngine draft: transfer goods PC→substitute stock; read fresh worth;
pay merchant→PC; apply worth-minus-paid reaction when paid≤worth; identify the
sold item. Goods hooks retain the captured offer rather than repricing it.
Payment0 skips both Gold and trade reaction but still transfers and identifies
the item. Special flag`0x10`, which skips goods and recalculates price, remains
outside the ordinary driver.

The authority rechecks funds after goods hooks and faults if they can no longer
cover the captured payment. This conserving rollback policy is stricter than
the native Gold helper's fall-through. A normal goods veto retains permitted
preceding hook effects, expires the view and makes no payment. A fault rolls
back pending ownership, Gold, social, script, RNG and attachment changes.
Postcommit publication failure revokes the replacement lease and reports
`SALE_COMMITTED`; it cannot undo the sale or authorize an automatic retry.

An authenticated `sell-merchant` command accepts only `targetId`, `sessionId`,
`offerId` and `expectedRevision`, alongside the common command envelope. The
client never submits a price, quantity, item identity or stock holder. Buy
tokens cannot authorize Sell, and vice versa.

The optional paired `pcItems` and `sellOffers` fields require the existing
`offers`/`pcGold` pair. PC rows obey the120-cell grid; stock rows obey960 cells.
Item IDs are disjoint across the lists, and offer tokens are unique across both
directions. Buy prices must be positive; Sell prices may be0. All rows, tokens,
prices and balances stay in the requesting owner's ACK. Public summaries retain
only command kind and outcome.

The client discards both lists, both offer sets and balances while a request is
pending or uncertain. It retains only the exact close capability. Successful
Sell requires a replacement lease and removal of the sold PC row and consumed
token; that same object may now appear in stock. Only an authenticated, freshly
validated `merchantUnchanged:true` rejection can restore the prior view. Stale
or unknown submissions never retry automatically.

## Verification boundaries

Focused checks cover source identity and proof drift, HP/retail/Haggle arithmetic,
script order and Expert bypass, zero/partial cash clamping, goods veto effects,
late faults, exact retained allocation and reciprocal PC/stock grids. Full
merchant-sale baseline and original-source acceptance receipts are recorded in
[development verification](../DEVELOPMENT.md#original-merchant-selling): strict TS7
and production builds, all 2,897 Node tests,130 rendered cases / 1,149 assertions,
the native inventory workshop and original wine buy→sell→rewind/fresh restore.
The combined private receipt SHA-256 is
`626c41aa34cd0a9338e9792caf2f9c3b7568af6394fe42519258dd1cffc1f1cb`.

The subsequent [ordinary shop-entry witness](ORIGINAL_SHOP_ENTRY.md) adds the
real Electron/TCP client, original door Use and indoor movement, automatic roof
uncovering, visible Gaylin, Talk/Barter, Buy/Sell and ordinary UI Save/Load.
Normal AI callbacks, owner/observer privacy, retained source artwork and clean
teardown pass. Its two client fixes pass 69 related tests and a strict production
build; the full baseline suites above were not rerun.

The reference-game Wine harness remains available for unresolved behavior.
These byte-backed source and authored regression checks alone do not certify
Wine parity, a walk from the original spawn, arbitrary trade or full campaign
completion. The newer native witness covers only the selected shop profile.
