# Original scripted potions

The fixed potion profile admits the installed Food prototypes10094,10154,
10155 and10156 with their actual Use attachment30282. It keeps Food typed as
Food through inspection, pickup, container transfer, drop and destruction.
The real AuthorityServer/socket pilot has passed with all four byte-backed
potions and the imported30282 program. The default-driver Electron pilot and
full TS7 production build also pass. The combined verification records 428
focused tests across 32 files and both final native scenarios; see below.

The subsequent [created-character expedition](CREATED_EXPEDITION.md) composes
these suppliers with creation, purchased skills and two-map gameplay. It also
fixes mixed owned/native list normalization while keeping icon cells separate.
Its current integration evidence is recorded in that guide; the standalone
potions receipts below retain their original verification scope.

## Source program and suppliers

The whole raw PRO, SCR, description MES, item ground/inventory MES and selected
ART suppliers are pinned by explicit path, entry and SHA256. The runtime joins
the complete converted instance and canonical prototype to the Manager's actual
loader inputs and allocation leases. A matching prototype number or Food label
cannot grant this profile. No archive winner is inferred from enumeration order.

The item ART tables use the shared bounded `parseOriginalMes` reader. Accepted
primary bodies004D4A60/004D4B50/004D4CA0 establish that the native lexer skips
all bytes outside brace fields: a literal `*` before a row does not disable it,
and `//` has no separate comment rule. The whole source tables remain unchanged
and hashed. The admitted subset rejects NUL, nested/incomplete fields, fields
over1999bytes, nondecimal/out-of-range IDs and duplicate addresses; it does not
claim native malformed-input recovery. The stricter description reader remains
unchanged. The source diagnostic and copied-project closure are retained at
`local-data/research/health-recovery-2026-10-18/potion-mes-diagnostic-attempt1/report.json`
and `original-mes-lexer-primary-attempt1/report.json` in that same directory.

The four source Use headers have flags0 and these byte counters:

| Food prototype | Resource | Amount | Initial FX | Mode | Complexity threshold |
| -------------- | -------- | ------ | ---------- | ---- | -------------------- |
| 10094          | HP       | 20     | 35         | 0    | 50                   |
| 10154          | HP       | 80     | 37         | 0    | 80                   |
| 10155          | Fatigue  | 30     | 39         | 1    | 50                   |
| 10156          | Fatigue  | 70     | 41         | 1    | 80                   |

These are source facts, not replacement healing recipes. The editable private
`30282_genericmagicpotion.ts` executes the imported control flow. A full selected
resource returns SkipDefault without consuming the item. Otherwise it destroys
the attachee **before** reading the user's aptitude and applying interference,
item effectiveness, FX and healing. Threshold failure still consumes and plays
effect47. The script increments the FX counter when aptitude is nonpositive,
then uses operation91 to adjust the amount. Attachment counters and the consumed
allocation remain available to later instructions in that same draft.

Purchased technical ranks affect this admitted profile. A potion can be
consumed while restoring no HP, and the user's interference threshold can
prevent healing even when the selected recipient has neutral aptitude. The
earlier full-resource check still retains the item. This does not enable
general spell effects or arbitrary magick/technology interference.

Healing Salve10079 binds item spell150 and is outside this profile. Its installed
SpellList records are10500–10506: an item-used Begin Heal20 followed by
EyeCandy2. An earlier audit associated it with unrelated row7507. Checking the
native loader's record offsets corrected that association; the generic item
trigger, casting and effect paths still need full verification and implementation.
Other modes and attachments of30282 also need their reached host operations;
this four-template admission grants none.

## Runtime services

The SDK supplies `game.stat(target,16)`,
`game.adjustItemPower(value,item,target)` and
`game.playEyeCandy(target,definitionId)` for operations33,91 and120. Existing
`hitPoints`, `fatiguePoints`, `healHp` and `healFatigue` implement107/108/75/76
over the same canonical combat ledger. Stat16 and complexity reads require
declared current aptitude inputs and immutable item evidence, including after
Destroy. Missing inputs fault the whole script candidate.

The FX catalog pins the complete ScriptEyeCandy/name/sound MES suppliers, raw
animated ARTs and converted Meta/Stage/PNG files. The reached35–42/47 definitions
use actual front/back layers, frames, fixed scale and palette selection; source
palette1 falls back to the verified palette0 where required. The selected sound
row24070 is empty. Server reservations and publication retain the source slot
and cadence rules on the pause-gated presentation clock. Clients use exact-byte
resource leases, release late decodes after retirement, and never substitute a
message or placeholder graphic for operation120.

The held-item Use command has an explicit target. The owner receives the private
Use capability and current admitted target list; Food type alone never enables
Use. The source NoRangedUse path motivates approach/range checks. Current line of
use uses the owned world's wall/Portal opacity policy; it does not certify the
native ray traversal. The original outer Use charges four action points after
SkipDefault; the modern real-time combat model does not claim that AP behavior.
There is no added self-only or conscious-target-only rule. Native NPC combat AI
and general original item/spell use remain outside this delivery.

## Inventory, decay and persistence

`OriginalPotionContent` and `OriginalPotionInventoryProfile` admit explicit fixed
placements of these byte-backed templates. They do not mint original MOB lineage
or loosen merchant birth profiles. Ground pickup uses the actual WholeItemTransfer
Get4/insertion sequence and preserves the item's native pose while held. Held
transfer retains that pose. Drop uses Remove28 with the old effective parent,
then the current holder tile and zero offset under the explicit owned placement
policy; native junk-pile merging is not inferred.

Individual container Take/Put uses an owner-private
`original-potion-transfer-v1` capability from the genuine source and current
holder. The client and interface share this eligibility check; Food type or a
Use button alone grants no transfer. Native removal compacts the source's
owner-list indices. The mixed owned/native adapter also normalizes the
destination's movable list rows before appending at its prior item count.
Ordinary gear transfers involving a holder with admitted Food use the same
dense-list rule; legacy-only holders retain their sparse behavior. This avoids
duplicate indices on a second potion insertion and displaced native indices
when preceding gear is put away. Immutable rows that cannot be renumbered
reject before mutation. Icon-grid coordinates stay unchanged.
The client requires a real private transfer capability before accepting this
normalization and checks canonical wire order, dense indices and exact survivor
identities/non-slot metadata. The server owns the surviving items' order; a sorted private view
cannot reveal every prior physical array position. Holder-specific Use/Drop
actions may change on the moved item. Source identity, label,
weight and transfer permission remain consistent. Containers holding Food disable
Take all, and direct batch requests reject before sending an RPC. Native Food
batch insertion remains unfinished.

The client correlates an ownership notification with the active command's
exact completed revision and world/map lifetime before deferring it to the
private acknowledgement. A later mutation still invalidates the private view.
Lost acknowledgements trigger one ownership refresh, without resending the
action; superseded ground actions leave their pending state. This prevents a
successful native pickup from being left at “Picking up item…”.

Mixed owned gear requires `rules/OwnedInventoryGeometry.json`. Every declaration
pins the whole initial instance JSON, explicit dimensions and its own authored
`Item.invLocation`. The cap checks the real ownership record, allocation,
components and canonical prototype. There is no inferred1x1 footprint or slot
from list order. The private combat pilot deliberately declares1x1 **owned layout
metadata** for its gear; that is not a retail ART derivation or Food override.

The saved type25 ItemDecay event uses the ScriptEngine's candidate Game clock
and ordered queue. Its timestamp retains the low DWORD of
`days*86400 + floor(milliseconds/1000)`. Zero interval becomes one game millisecond.
Eligibility rejects null/editor objects and ITEM_FLAGS NoDecay0x20000; ordinary
held items are ineligible, except basic parent3023 (runtime prototype3043).
All four selected potions lack NoDecay. Eligible scheduling replaces matching
type25 events; cancellation removes them only when the item is now ineligible.
An enabled due event uses the real destruction lifecycle. A disabled processor
tries a60000-game-millisecond requeue. The signed processing counter and queue
commit and rewind together.

Fresh fixed-world placements start a two-day expiry with an explicitly declared
owned date origin and enabled count1. This is modern initialization, not an
import of original pending events or an attested native startup global.

One authenticated script draft owns consumption, resources, attachment state,
inventory, decay and FX reservations. Later faults restore the candidate before
publication; failure after irreversible publication reports a committed outcome.
Undo barriers halt a world that cannot safely restore its installed state.
Checkpoint schema47 and protocol14 use the rules suffix
`skill-purchases-script-health-recovery-potions-eye-candy-item-decay-canonical-resources-item-spell-goals-v65`.

## Evidence and current verification

The accepted copied-project evidence is under ignored
`local-data/research/health-recovery-2026-10-18/`, including the original healing,
healing-FX/held-Use and potion-use/material batches. The supplier audit remains
under `local-data/research/healing-2026-10-18/`. These keep source hashes and
unchanged-original guards; they do not claim Wine gameplay parity.

FX core, resource and client integration checks and the owned default-GPU pixel
witness have passed. The actual private AuthorityServer/socket pilot passed
all eight checks in
[server-pilot-attempt3/report.json](../local-data/test-results/healing-potions/server-pilot-attempt3/report.json)
(SHA256 `e2683032ee5db0bfa58f62559952ab702bccaf15a53f26bd8b967115377c18c7`).
It covers all four initially ground Food objects, genuine pickup and timer
cancellation, drop/re-pickup with two-day expiry, mixed ARMORY gear cells20–23,
full-resource SkipDefault without consumption or FX, self/other Use with public
approach, unconscious-target wake-up, same-host timer rewind and fresh-world
consumption/resource/privacy restore. Neutral aptitude adjusts source amounts
to10/40HP and15/35fatigue with the canonical zero-damage clamp; committed FX
definitions36/38/40/42 reach owner and observer without disclosing item IDs.

The wound starting condition is an explicit restore through the genuine
canonical combat ledger. It establishes deterministic deficits and unconscious
life state, without shadow `Base` health writes or claiming another native
combat-damage witness. The actual healing then runs through socket Use30282.
The pilot reports unchanged source data and stopped servers. Independent review
also matched the complete1459-file staged census (3,841,226bytes),14 unique
selected suppliers and all six archive stat guards.

A separate real AuthorityServer/socket pilot passed six checks after buying
technical ranks through normal owner commands. It used the same source 10094
potion, whose base amount is 20 and complexity is 50:

| Purchased raw technology points | Injured recipient | HP restored | Consumed | FX  |
| ------------------------------- | ----------------- | ----------- | -------- | --- |
| 1                               | User              | 9           | Yes      | 36  |
| 9                               | User              | 0           | Yes      | 36  |
| 10                              | Neutral NPC       | 0           | Yes      | 47  |

The normal branches save FX counter 36; threshold failure leaves it 35 because
that branch runs before the increment and item-effectiveness calculation. The
neutral recipient in the last case distinguishes the user's threshold from
the target's effectiveness. Expected stat16 values from the verified formula
are −5, −49 and −55; this pilot witnesses the resulting script branches, resource
deltas and FX rather than a separate direct stat16 read.

The private variant changes only the owned starting CP budget 5→32. Intelligence,
Perception and Dexterity then rise 8→12 through public purchases, followed by
the technical ranks. A genuine canonical wound setup and socket checkpoint
rewind isolate each case. Saved checkpoints retain the exact purchase history,
technology counter, consumed allocation and attachment counters. Independent
review matches both complete 1,459-file censuses; only the declared owned
`rules/Progression.json` budget differs, with all retail scripts and suppliers
unchanged. The report SHA256 is
`483bc990ed4eaa04719f83b771049d36e733ee7c6d730163de0b42ece32ac63f`.
Owner/observer FX agree, character details remain private and the server stops.

The actual-source Electron pilot passed in 23.967 seconds with 37 recorded native
UI intentions. Its report and capped supervisor receipt are
[private-potions-native-attempt10.json](../local-data/test-results/2026-10-18-healing-potions/private-potions-native-attempt10.json)
and [the adjacent receipt](../local-data/test-results/2026-10-18-healing-potions/private-potions-native-attempt10-receipt.json)
(report SHA256 `04d188f8b2c648c2e1c8b659f19982f8474a05052e651713c385e8a7a597a443`).
The ordinary interface exposes all four source ground Food objects; native
pickup and Use consume 10155 and 10094. Before consumption, actual Put/Take
moves 10094 through the ARMORY, whose private item counts are 4→5→4. UI-created
checkpoints preserve the four gear grid cells 20–23 and the Food cell 0, with no
held decay timer. Source metadata and holder-specific actions remain consistent;
the observer receives no private capability, grid or undisclosed gear data.
An actual unarmed attack supplies one HP and one fatigue wound on the NPC.
Each potion restores 29→30: this witnesses
the maximum clamp, not an observed 15/10-point resource delta. The server pilot's
larger canonical deficits remain the amount/formula witness.

The native run verifies paused FX clocks, animation expiry, source-bound
held-item checkpoint restore and owner/observer privacy. Paired stage PNGs hide
only the actual FX groups: source Boost40 changes 515 pixels and source Cure36
changes 77 pixels while retaining the same actor allocation and body textures.
The combined verifier independently decodes the PNGs to check the full-image
change counts and all 24 recorded RGBA point pairs. The default driver uses no
software override; the observed main-process heap limit is 562,036,736 bytes
and its data limit is 1.5 GiB. The supervisor exits 0, application errors and
failed requests are empty, and the child server reports stopped with no PID.
All pinned inputs and the 1,459-file staged source census still match. Failed
attempts remain separate, including the pickup-notification race and the sparse
inventory response mismatch found before the final implementation.

The production build in `local-tmp/logs/healing-potions-production-build-attempt8.log`
passes all TS7 and production stages, checking 1,196 authored source/declaration
files and compiling 2,399 private original scripts plus 12 owned scripts. All
428 focused tests across 32 files pass, including native inventory response
ordering and snapshot/invalidation/acknowledgement interleavings. The final
unmodified Bates regression passes in 91.546 seconds, with no application errors
or failed requests, unchanged bundle inputs and a cleanly stopped server.
The [combined verification receipt](../local-data/test-results/2026-10-18-healing-potions/verification-attempt1.json)
keeps the exact logs, source guards, pixel checks and retained failed attempts.
Its SHA256 is `bccf651895291e973334d00ee392c42b84e409b9f9a931496fb1f4bc49b5cb86`;
8,046 verifier inputs match before and after the audit, including the original
executable and nine untouched Ghidra project files.
The full Node suite and Ember QUnit suite were not rerun for this increment;
the three new UI cases were typechecked and the live controls were exercised.
Full native framebuffer/Wine
parity, general retail campaign combat, healing salve, poison, resurrection,
injuries, resting and natural HP recovery are not claimed.
The earlier verified owned recovery station remains described in
[HEALTH_RECOVERY.md](HEALTH_RECOVERY.md).
