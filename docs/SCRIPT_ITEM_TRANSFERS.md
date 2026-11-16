# Scripted item gifts

`game.transferItemNamed(nameId, from, to)` is the readable server API for original
SCR action 41. Converted editable scripts already call `actions.transferItem`;
normal builds compile those modules without rewriting their source.

```ts
function giveHerb(ctx: ServerScriptContext): ScriptFlow {
  const herbName = 3608; // The module's item NAME identity.
  ctx.game.transferItemNamed(herbName, ctx.attachee, ctx.triggerer);
  return flow.runDefault();
}
```

The operation reads the current authoritative inventory candidate. It caches
the original inventory count, visits logical slots in order and transfers the
first matching `NAME`. Prototype numbers, display names and array order do not
select the item. A missing match or null source does nothing. A normal permission,
NoDrop, weight or space veto retains permitted earlier hook effects and lets the
next script row execute. It does not try the next item with the same NAME.

Held transfers run recipient Transfer32, removal/insertion checks, current-parent
removal, NPC maintenance and Remove28, insertion, recipient NPC maintenance and
Insert21, then the appropriate decay checks. Notification returns do not veto
insertion. Nested hooks use the same ownership, script state, RNG and transaction.
A fault reverses pending effects; no inventory service commits independently.

The native lookup is verified against original executable `00462480`, action
dispatcher `00447220`, and held transfer `00461810`/`00461CA0`. The authority
requires a reciprocal, dense reached inventory prefix. Sparse-hole reads and a
matched item with a null recipient have no reviewed supported outcome and fault.
These are admission limits, not claims about native no-op behavior.

## Fixed original keys

An optional private `rules/OriginalKeyLifecycle.json` composes the complete
`OriginalKeys.json` census with exact MOB/PRO bytes and facts, item MES tables,
selected ground/inventory ART frames, footprints and weight. The capability is
bound to the actual loaded Manager, prototype registry, components, world and
ownership ledger. A structural callback, public record flag or copied proof
cannot grant it. Edited source fields fail validation before publication. The
loader also bounds the total retained source bytes to 64 MiB, including delegated
key-proof reads, rather than relying only on individual file limits.

The initial lifecycle domain transfers captured held Keys into the controlled
PC's reviewed inventory. It shares the existing PC rectangle grid, weight,
identification and checkpoint machinery. `WontSell`, `Persistent` and `NoDecay`
remain source flags; they do not become invented gift vetoes. Keys receive no
merchant membership or sale offer from using common inventory metadata.

Native `00466A00` runs after Insert21 and queries the **original recipient** for
a KeyRing. The implemented branch proves that the actual candidate inventory
has no Ring. Positive Ring handling appends the key ID, consumes the standalone
Key and changes Ring ART; it needs a separate lifecycle implementation. An
unconditional callback returning false cannot stand in for that check.

Current rules v47 use protocol 12 and checkpoint schema 33. The fixed Key uses the
existing native pose, parent, inventory-grid and identification fields; saves
from earlier rules reject. Source metadata also participates in content identity.

## Coverage and remaining work

The focused suites separately cover SDK dispatch, native first-match/control
flow, transaction rollback, complete byte-backed source proofs and shared PC
inventory services. Independently authored test bytes prove integration without
redistributing retail data. Source preparation and an actual retail script
witness are distinct evidence.

The v44 TS7 production build passes for 839 authored files, 2,399 retail scripts
and eight owned modules. All 3,076 Node tests and 66 focused cases pass. Actual
Electron/TCP checks initialize all six original Keys through the real services,
then pass the existing entrance, source-sprite pixels, Talk/Buy24/Sell5, private
observer and UI Save/Load route. The rendered owned inventory workshop also
passes. Both record zero application errors or failed requests and stopped hosts.
This original-world check proves Key metadata/enrollment startup; it does not
execute a retail gift or acquired-key door route.

All 24,716 implementation/runtime/script input pins and 65,651 native input pins
remain unchanged after verification. Six installed archive directories and four
relevant packed/raw MES/ART payloads are rechecked; whole DAT archives are not
freshly rehashed. The archive's differing MES tables remain recorded separately;
their key entries and ART bytes agree with the installed game. Private receipt:
`local-data/test-results/2026-10-17-key-gifts/run3/verification.json`, SHA256
`1f8a75e855ab0abf98f288ef53b82519ee86c0efac538d023772ef18715f4769`.
Failed launch/timing attempts are preserved. Extending the workshop time allowance
changes no production or test input; the receipt proves equivalence to the input
plan recorded before the full Node run. Memory limits remain unchanged.

## Original dialogue items

DLG `IN` and `NI` conditions now use the shared native NAME lookup in worlds
with the reviewed item services. Positive NAME searches the PC, then the
current ordered **direct** followers. Negative NAME searches the NPC first;
only a miss reaches the native substitute-inventory gates: NPC type, no
immediate leader, nonnull substitute and current LOCATION distance below21.
An early match avoids reading later inventories. Nested party and inventory
changes use the same candidate. Cross-map substitutes remain an explicit
unsupported admission case. The older array facts remain for bounded drivers
without the native capability; they are not used as a fallback after a native
lookup fault.

Lookup read proofs follow the common Manager registration through commit and
rollback. A draft can inspect an existing item, create Gold or another item,
and inspect a pending item without mistaking its prepared registry for a
stale world. Before registration the original registry must remain installed;
after registration only the exact prepared registry is accepted. Every
selected pending allocation must be present in that candidate. Replacing
either registry or a selected source allocation still faults the transaction.

The v45 verification passes the TS7 production build for 846 authored files,
all 3,150 Node tests and 136 focused cases, with no skipped or failing tests.
The real original-world TCP/Ember/Pixi run passes entrance, source NPC rendering,
Talk/Barter, Buy for 24 Gold/Sell for 5, privacy and ordinary UI Save/Load. Five owned diagnostic
calls through the actual native condition service follow the wine's changing
holder without changing script state or item revision. The rendered inventory
workshop also passes. Both runs report zero application errors/failed requests
and stopped hosts. These condition diagnostics do not execute a retail gift.

After all runners, 24,842 implementation/script/runtime inputs and 65,653 native
inputs match their frozen plans. The receipt is
`local-data/test-results/2026-10-17-dialogue-items/run3/verification.json`, SHA256
`bbaaa3bf89efa379ff72e3e265c2b3b2552769c637da43d43ace633f954ec2e0`.
It preserves the two reproduced transaction failures and their regressions,
earlier harness failures and the source-only compilation/pile/decay proofs.
The full suite takes 12m06s with peak RSS 3,147,776 KiB; the workshop takes 130,263 ms.
All runners retain the project-local scratch policy and existing memory caps.

`GF` and `LC` conditions/effects share the original SCR world flags and the
physical Dialog attachment's four counters. NPC entry effects precede text and
response filtering; chosen PC reply effects precede continuation. Counter
writes retain the low byte, as original `00445020` does. Strict DLG input
currently admits indices0..3 and values0..255. References expire with the
draft and cannot write a replaced attachment. Faults roll back flags, counters,
social state, ownership and pending private presentation together.

Strict syntax also recognizes `PS`, `XP` and argument-free `FP`. `PS` tests
effective Persuasion11, not its training tier. `XP` retains the source reward
identity instead of treating it as an amount. XP/fate effects still require
their actual authoritative services; parsing an operation does not implement
its world effect. The complete unchanged Lukan DLG1041 compiles all280 rows,
including all five NAME4402 Key-gift rows. This is source syntax coverage,
not a witnessed campaign conversation or gift.

The reusable gift driver implements original `00415BA0` case9: retain the
first selected handle, attempt normal transfer, then read its fresh parent.
A failed positive gift to an NPC with no ultimate PC leader uses high-level
Destroy2, whose normal veto does not abort dialogue. Other failed gifts force
removal, read the destination's then-current LOCATION and invoke the full
drop driver. There is no duplicate retry or success-only fallback.

The drop driver implements original `00466E50`/`00466EF0`: applicable deferred
operation27, ordered existing junk-pile lookup, direct insertion, lazy creation
of basic prototype3023 when collecting existing ground items, ordinary
ground-item transfers, incoming slot recheck, ground placement if needed, and
the native172800000ms decay request. Its host must implement each reached leaf
using the same transaction. Owned ScriptEngine tests cover the branches,
reentrant hooks, veto continuation, rollback and rejected asynchronous hosts.
These kernels are not yet installed as a retail DLG gift capability.

Private source preparation separately verifies current/pristine runtime
prototype3043 bytes, its native fields/attachments and actual Container ART.
The original EXE's type25 table and processor are byte-backed. The subsequent
[Container integration](ORIGINAL_JUNK_PILES.md) implements private allocation,
ownership, live declared-module registration, save restoration and separate
client rendering. Native query ordering, pile-collapse removal, actual decay
scheduling/persistence and runtime control bindings still need authoritative
integration. A subsequent source-only Ghidra export confirms
`00463540`: a recursion guard, a conditional execution-state gate, basic 3023
matching, empty-pile Destroy2, and single-item removal followed by a fresh
pile LOCATION read, Destroy2 and redrop. Normal destruction vetoes do not
change its reported handled result. `00460E70` initializes the decay counter
to 1; `00468180/190/1A0` increment, decrement and return it. These raw behaviors
do not yet admit a retail gift/decay service or prove a Wine scenario.
Private C/ASM and completion records are in
`local-data/research/original-key-gifts-2026-10-17/primary-attempt8/`.
Lukan also needs his own reviewed social
profile, heartbeat2774/reputation support and a legitimate funded toll route.
The source heartbeat must not be removed to manufacture a successful witness.

Original KeyRing append/consume, ground-key pickup/publication, dynamic Key
births, arbitrary recipients, worn equipment and Gold/Ammo action-41 merging
remain outside this delivery. NPC maintenance and each actual campaign gift
route require their own source admission. The fixed-key gift routes found in
Lukan's and the bank teller's original dialogue use DLG `IN` effects; those need
dialogue integration rather than being relabelled as SCR action-41 witnesses.
This API does not unlock NPC inventory
inspection or client ownership writes. Full campaign coverage and Wine behavior
comparisons remain work in progress.
