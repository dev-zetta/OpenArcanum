# Original item spells

Healing Salve (prototype 10079) is an original item-spell consumer. Gaylin's source 5 stock
can supply it through the existing merchant implementation. It has no SCR Use
attachment: its native fields contain spell 150, followed by four 10000
sentinels, and the native mana-store field is 1. Giving it script 30282 would change the
original behavior. The four scripted potions remain a separate supported path.

The server composes a selected owned real-time Salve execution profile when a
world explicitly declares it. Ordinary imported catalogs alone do not enable
execution. The owned native UI witness now buys a genuine Salve, uses it on a
wounded controlled actor, heals 20 HP and captures the paired effect before
natural expiry. Pending-cast checkpoint and fresh-host restoration have separate
server evidence; the native scenario does not exercise them.

## Source indexing and conversion

The shared `OriginalSpellList` reader retains all 223 slots: 80 college spells,
60 extended definitions and 83 technology definitions. A slot's first record is
`1000 + 50 * spellId`, with an additional 2000 for IDs 140..222. Spell 150 therefore
starts at 10500. The former 7500 association selects slot 130.

Each definition retains five header addresses, 44 component addresses and the
reserved record 49. Component loading stops at the first absent address. A
present empty string does not count as an absent address. Records after a gap
remain in `ignoredAfterGap` for inspection and editing; they do not enter the
active component prefix. Missing required header addresses are reported.

The installed whole SpellList supplier has 223 complete required-header pairs
and 1,016 components before those stops. Six later records are preserved as
inactive. Its complete decoded SHA256 is
`450dce8f15be4236ba124f933460146da37e014211be0de096dc77eb0b129f4a`.
The supplier audit pins the compressed member, decoded bytes and unchanged DAT
descriptor; it does not hash the entire archive or replace the earlier VFS
selection audit.

The converter emits `OriginalSpellList.json` alongside its existing 80-college
`SpellList.json`. Both derive from one captured byte source. The legacy
projection now also excludes records after a gap and reserved record 49.
The new catalog retains exact text and the hash of the entire MES, including
annotations. Intake limits regular files to 4 MiB before allocation and checks
file/path identity around bounded reads. Catalog objects are detached and
frozen. A catalog is data; it grants no spell execution or source permission.
The older college projection still has incomplete targeting/effect parsing.

## Item and client boundaries

The native item metadata facet captures all five signed spell slots in order,
the original mana-store field, item flags and complexity. It follows genuine
fixed stock membership or a retained source birth. Missing instance overrides
must already have been resolved against the canonical prototype; this reader
does not replace missing slots with invented sentinels. Current allocation,
canonical prototype, active source membership and candidate universe remain
part of the check. Copied facades do not carry source authority. Teardown
revokes the facet. These are immutable source facts, not a mutable charge ledger
or a permission to cast.

The client accepts an explicit owner-private capability:

```ts
{profile: 'original-item-spell-use-v1', targetIds: ['stable-target-id']}
```

Every ID must join the current private target-label list. The shared picker can
show the union of several items' targets, while each row's Use control checks
that item's subset. An empty subset disables Use. No Food type or prototype
number implicitly enables the action. The first client contract admits only
unstacked Food without equipment semantics. A successful item-spell receipt
must report the default-action literal `run`; the existing potion receipt still
reports `skip`. Stale epochs, revisions and acknowledgements retain the current
one-refresh/no-resend policy. The client predicts no healing or consumption.

## Canonical prototypes at startup

Real merchant data exposed an ordering failure: native-null prototype fields
were normalized after source and object-reference identities had already been
captured. The canonical objects then differed from the pinned objects, and the
world correctly refused to finish loading.

The server now loads the byte-backed recipe and container catalogs immediately
after the prototype registry, and finalizes their canonical templates before
loading map instances or the player. Source history and reference capture stay
before starting inventory creation. Merchant, terrain and startup admission
checks remain required. Canonical identity checks have not been relaxed.

A private check loads the actual merchant world and reads 27 fixed-stock item
facets, including two Healing Salves with slots `[150, 10000, 10000, 10000,
10000]`. Shutdown revokes all 27 retained tokens. This check creates no stock,
advances no clock and performs no trade or spell use.

## Original execution order and remaining work

The accepted item-use export and nineteen additional bounded original executable
functions establish this initial path:

1. `Use1` runs before the permitted default item action.
2. Item_Used walks up to five native slots, stopping at the first 10000.
3. The event's trigger flags select the supplied target. Item_Used 150 is not
   restricted to self: event 0x1000 matches the definition's 0x3000 mask, which also
   selects the supplied extra target. Invocation uses the original low byte of the spell ID.
4. The invocation captures source, source location, effective parent and target;
   the friendly path queues a goal.
5. Consuming Food clears the source handle/reference/type from matching runs
   before destroying the object. It retains the queued run, parent and target.

The selected 150 records specify a Begin Heal 20 and EyeCandy 2. Its explicit target
mask excludes dead and mechanical critters; the native Damaged predicate accepts
HP damage or an injury flag. It declares no undead, consciousness or self-only
restriction. The loader also adds an implicit no-invulnerable constraint. Generic
target guards handle other object states; an adapter cannot reduce them to a
single current-HP comparison.

Twenty-eight further bounded functions and 33 initialized data regions establish
the selected parser defaults, masks, invocation checks and Heal/EyeCandy
delegation. Absent damage type and damage flags initialize to 0. The range leaf
is now verified: literal `20` decodes to equal bounds, and the equal-bound
sampler returns without advancing RNG. The shared ASCII parser also preserves
native delimiter/cursor and decimal-prefix behavior. It splits at the first
hyphen before converting numbers: `-5` consequently means `0..5`, and `5--2`
means `5..-2`. Overflow and unsupported characters reject explicitly.
Nondegenerate native RNG remains outside this implementation.

Sixteen additional functions establish pool allocation, recovery order, consumed
source detachment and retirement. Recovery visits source, parent, target and
both owned lists without short circuit. Nineteen more whole functions establish
target-list/component dispatch and postprocessing callers. One exact eight-way
direction switch is independently checked against its PE guard, forced-zero
entry path and complete inline table. The original failed export remains
recorded; it is not counted as verification. The selected goal/AP path now has
a kernel with mandatory host operations, as described below. Complete live
world integration remains unfinished. Static analysis of a caller does not
verify all of its delegates.

The narrow `parseOriginalItemSpell150` reader now turns the two complete byte
suppliers into typed defaults, five action masks and ordered Heal/EyeCandy
components. The separate `Rules/magictech.mes` name table must establish the
original dispatch identities11/12, including first-match behavior. Its whole
hash joins the SpellList hash. Modified component grammars reject explicitly;
AI text is retained as opaque source data. A parsed definition grants no target
eligibility or permission to cast.

`OriginalSpellRuns` models the512-slot pool with first-free allocation, ordered
recovery results, consumed-source detachment and retirement/cancellation plans.
Allocation preserves fields the native allocator does not reset. Recovery uses
the actual444020 outcome contract, including valid null handles; it visits all
slots even after a failure and retains earlier partial updates. Consumption
matches source or parent, clears only source state and retains parent/target.
Retirement selects event5 records with matching run ID and mode1 and returns
owned-list release data. It executes no reference lookup or memory-free hook.

Candidates support preflight, apply, rollback, publish and discard. Modern
epochs, generations and revisions reject copied/stale keys and reused slots.
Initial empty storage is an explicit modern policy. This detached model is not
the original run struct/save format. The authoritative reference facade and
goal scheduler below compose its transactions; pending-run checkpoint
integration remains unfinished.

Retail actors use a separate source-backed profile in `AuthorityResources`;
a merchant world cannot silently opt them into owned encounters. The selected
profiles and current write limits are documented in [health recovery](../HEALTH_RECOVERY.md).
The spell implementation still needs coherent saved pending casts, restored
object references and charge state, cancellation, effect lifetime and
public/private replication. Generic salve gameplay, original Wine behavior
and pixel parity remain unverified.

## Original resources and spell artwork

`OriginalCritterResources` implements the verified resource formulas and six
effect operators. It aggregates effect families before applying percentage,
multiplication, division, addition and bounds; repeated effects, signed32
arithmetic and truncating division retain their native meanings. The supported
effective-stat subset explicitly requires the reviewed background/poison
context. Unsupported contexts and native division faults reject. These are
arithmetic helpers. `AuthorityResources` now owns admitted actors' mutable
damage and joins these calculations to the world transaction.

`OriginalCritterHpHealing` produces an ordered HP-only change plan after its
caller has established the living critter and supported packet. It preserves
the native amount/damage gate, signed32 subtraction and sign clamp, conditional
Resting request and required health invalidation. Reaching zero damage skips
the Resting request without cancelling existing events. The reaction tail stays
explicit even when no HP write occurs: real-time returns, while turn-based
requires its remaining reaction/visual host. The plan executes no callbacks,
timers, damage writes or network traffic.

A bounded check against actual converted source data gives PC16086 maximum
30 HP / 30 fatigue. NPC17190 has effective ST9, CN6, WP10 and level12 after
effects82/68: maximum58 HP / 50 fatigue, with its existing HP damage3 giving
55 current HP. This check creates no damage or game-state changes. The retail
resource host now joins the same canonical saved resource owner used by
scripts, combat, replication and AI, under the selected source profiles.

Spell artwork has its own namespace and content brand. The original mapping is
`runtimeId = spellId * 6 + component`, while the MES address is
`spellId * 10 + component`. Salve150 component2 therefore uses runtime902 and
MES1502. The installed row selects `TechBoost` art373, including foreground
and background files. It is not ScriptEyeCandy35, nor MES9020.

The native loader stops at the first missing base group, then exposes six
entries per loaded group. The installed source has223 contiguous groups and
1,338 active entries; later2240/2250 records are retained as unaddressed data.
Missing component text and present-empty text remain distinct. The modern
224-group intake bound rejects an additional contiguous group explicitly.

The separate importer validates the entire rules/name/sound suppliers, raw ART
files, physical palettes, stage geometry, frame cadence and indexed PNG pixels.
The selected sound24070 is explicitly empty. Identical imports are no-ops;
changed inputs produce a separate candidate and preserve accepted output.

```sh
npm run import:spell-eye-candy -- --manifest manifest.json --data captured-source --output converted-spell-fx
```

The manifest format is `openarcanum-original-spell-eye-candy-inputs`, version1,
profile `native-item-spell-eye-candy-v1`; the importer API exports its typed
document. It currently admits only the verified150/2 static resource profile.
Separate spell/script readers reject namespace substitution even when the
underlying artwork is shared. This supplies resources; it grants no cast,
effect lifetime, client event or original Wine/pixel parity.

## Queued execution work

`OriginalItemSpellContent` loads the complete SpellList and component-name
suppliers into a privately branded definition150. `OriginalSpellGoalContent`
loads both complete512-byte goal tables as immutable numeric data. Changed
supplier bytes change content identity. Normal builds do not extract retail
tables or overwrite edited scripts.

`AuthorityOriginalSpellRuns` captures a genuine held item's source, parent,
target and explicit modern NULL attacker in native order. It preserves captured
source LOCATION and each40-byte saved-reference slot. Lazy ObjectID/cache writes
remain private until the same transaction installs its final reference universe.
Consumption detaches the source before actual Food destruction and retains the
parent/target allocation leases. One ordered batch owns allocation, replacement
and retirement; a late failure rolls it back with inventory and reference state.

`OriginalSpellGoalEngine` executes the selected friendly49→ordinary1B path with
named mandatory host operations. It supports216 goal cells, ordered batch starts,
normal capacity refusals and reversible receipts. Its raw animation clock2 uses
eight native units per ordinary millisecond, the original pump threshold and
250ms clamp. It does not use SCR delayed calls. Suppressing callbacks while
paused is an explicit modern host policy. Kernel snapshots retain queue order
and failed-recovery prefixes; saved numeric references alone grant no authority.
Schema50 enlists the run, goal and optional source-word snapshots in the outer world checkpoint.
Restoration joins consumed origins to validated ownership tombstones and installs
references, resources, runs and goals through one reversible world barrier.
It also saves the separate authored empty-light owner when that profile is
used. Older checkpoint schemas are incompatible.

The accepted executable checks also distinguish the real AP4 call, the
retained200000 flag across the goal transition and the repeated cleanup after
termination. A missing callback, nonempty unsupported casting animation or host
fault aborts preparation. The required host must stage real world effects in
the caller's authenticated script transaction.

The server requires an explicit `rules/ItemSpellExecution.json` declaration as
well as source item/goal/effect catalogs. The owned profile additionally requires
authored combat services. Its first private capability selects only the wounded, conscious controlled player,
with one150 slot and no concurrent held-item use while casting. Native default
Food consumption detaches and destroys the source in the start transaction.
The idle clock pumps the goal independently of movement. The unarmed context
reads actual inventory order and canonical effective Backstab; a wielded native
weapon or nonzero Backstab requires further native context work.

Before consumption, the private capability and actual Use transaction check
canonical effective Backstab, dense native inventory/counts, absence of a
wielded native1004 item, current combat status and wounded living self. Guards
recheck the final staged state; they do not retain the inventory that Food
consumption legitimately removes. Pending casts block interfering owner
actions, including script-running object Examine. Read-only panes, null-target
Examine clearing, pause and atomic checkpoints remain available.

The owned action-status reader checks the genuine Combat/Resources owners,
current actor allocation and canonical bindings, state/epoch and pending-draft
phase. It omits equipment permission validation from this read-only observation.
A callback-free resource revision fence rejects a same-value resource restore
during the read. Full backend validation and effect preparation retain
Equipment/Ownership checks: corrupt reciprocal inventory still rejects before
queued Heal or artwork. Status facts grant no item or effect permission.

`spellStorage` explicitly selects either absent storage or a pinned present
empty component. The latter supports a neutral original PC without treating
missing data as proof. Replacement, new flags or nonempty storage revoke the
profile. The declaration and policy identity join content identity.

```json
{
  "format": "openarcanum-item-spell-execution",
  "version": 1,
  "profile": "owned-realtime-salve-v1",
  "actorId": "16086.json",
  "spellStorage": "empty-current-component"
}
```

Scratch overlay/light index0 is a real cleanup target. The shared effect owner
clears only the selected foreground/background slot, retaining its paired
layer. Ordered clears are a third public event lane; protocol15 clients must
support them before slot reuse. Underlay mutation remains unsupported.
The light owner stops the selected animated node's timer, resets its fields,
clears the render bit and synchronizes all five fields in native order.
An owned profile declares five empty fields explicitly, separately from source
light state. Both owners enlist actual reversible changes in the transaction.

This profile does not opt retail NPCs into owned combat or fabricate damage.
General NPC targets and source skill contexts remain unfinished.
The default game data is not modified to enable this work-in-progress profile.
A composed backend test is distinct from a native Electron Salve UI witness.

Two additional native leaf exports now close their instruction bodies and
96 bytes of raw windows. `503E20` returns AID bits 6–10 only for native art
types 2, 12 and 13, and zero otherwise. `4EA960` loads the real effect-table
pointer and calls `4EA6C0`; its assembly retains the returned EAX despite a
misinferred void decompilation. Both strict exports and the final original
project guards pass. This does not establish an actor's current AID, an empty
runtime skill-effect table or a complete source-actor backend. Evidence:
`local-data/research/spell-engine-2026-10-18/original-item-spell-source-status-leaves-primary-attempt1/report.json`.

## Selected source overlay words

The explicit `originalCurrentWords` profile supplies one private foreground[7],
background[7] and underlay[4] row for each of the selected source PC16086 and
NPC17190 allocations. Immutable initial source evidence remains separate from
these current words. The owner requires the actual ObjectLights map registry,
genuine CurrentAid, Resources and Scripts services, and verified spell content.
Copied state or matching IDs do not supply those bindings.

The NPC's own `D0302000` current AID supplies rotation4 and autoscale4; its
canonical `2A002000` Critter prototype does not replace it. The PC's `28002000`
supplies rotation4 and the native race0 autoscale3 branch. With admitted ART373,
the resulting fore/back words are `EBA80918/EBA80958` for the NPC and
`EBA80916/EBA80956` for the PC. Physical atlas rotation0 and palette fallback
do not change these requested selectors. Two additional whole-function Ghidra
exports close the race/size bit getters, with all original-project guards intact.

Spell150/2 playback, scalar6/7 clears and animation advance share one ordered
draft candidate. Required background exhaustion compensates an already reached
foreground write; it does not pretend the foreground setter never ran. A
missing retained lane ends the pair at its next continuation, following the
original foreground-before-background order. Cleanup retains light index-1 for
this component and preserves an unrelated source light0 field. The four
underlay words participate in occupancy checks; public kind8 playback stays
unsupported.

Word, slot, continuation and clock changes install through the common world
commit. Only the two derived `HasOverlays`/`HasUnderlays` flag names are changed,
preserving earlier unrelated flag writes. Render147 masking and reached light
removals use the same ObjectLights candidate. A later fault restores words,
flags, clock, lights and render state together and publishes no event. Reads
never expire source words. Disposed catalogs, replaced allocations and stale
resource/AID lifetimes reject further work.

The normal single-continuation path uses the declared pause-gated animation
clock: frame0, 13 verified frames at15fps and66ms intervals, retaining fractional
elapsed time. Reused slots may be advanced by more than one continuation, and
the paired lanes may hold different frames. Current words therefore remain the
frame and retirement authority; an original play's age is not an expiry rule.
Native random-frame/run-flag scheduling and exact dirty-rectangle callbacks
remain separate obligations.

### Prepared images and source bindings

The strict private image retains7/7/4 words per selected actor, per-lane play
provenance, the normalized clock/fraction, sequence and ordered continuations.
It joins exact native/converted source and spell-content identities; parsing
an image grants no actor, source binding or write authority. Initial source
emptiness remains evidence separate from this mutable image.

Prepared source binding generations authenticate the actual Manager
registration, reference-allocation candidate and Resources restore candidate.
They preserve the selected allocations and source/selector proofs while
changing only the admitted registry edge and Resource epoch. Ordinary reads do
not silently adopt a restore. Reservations and transition guards protect
provider calls, and derived undo remains quarantined until the outer reference,
Resources and registration rollback completes. Callers must compose the word
participant with the common light/render transaction; it does not prepare a
second independent render writer. Releasing a receipt cannot replace the
outer rollback-complete step.

### Authoritative lane presentation

The optional public `originalOverlays` snapshot carries each visible lane's
committed frame and play identity. The dedicated source controller reconciles
these lanes without replaying old events or deriving frames/expiry from age.
It loads an initially paired foreground/background together, reuses artwork
for repeated state, handles partial lanes and reused slots, and rejects stale
asynchronous publication across actor/context/epoch changes. ClientEngine and
the network reader join the selected catalog, current map, actors and epochs;
source mode suppresses transient spell/clear replay and refuses script events.

The selected presentation proof requires native effective `BLIT_SCALE`100,
current converted render scale100 and a dry actor without Shrunk, Wading or
WaterWalking. These are genuine source/current facts, not modern stats or the
client sprite's scale. Native drawing code3 selects87% for PC16086; code4
selects100% for NPC17190. Both use the same verified atlas. Geometry retains
integer percentage composition, separate F32 products and the explicit modern
nearest-even rounding policy, without claiming native raster/pixel parity.
Legacy50/100 geometry and transient event shapes remain unchanged; a transient
`sourceScale` field is rejected rather than treated as source state.

### Server composition and compatibility

`AuthorityOriginalSpellWorld` now constructs the genuine source Aid, Modifiers,
Pool and Backend owners together. Server startup requires the exact selected
PC16086/NPC17190 pair, native100/dry proofs, source catalogs and an explicit
execution profile. `selected-source-realtime-salve-v1` requires certified native
runtime-aggregate history for the range/ray adapter.
The private inventory target joins canonical Resources without requiring an
authored Combat roster. Use approaches a native range2 endpoint and rechecks the
actual ray before consuming the item. The client does not predict the healing.

The separate `selected-editor-source-realtime-salve-v1` profile selects
`editor-source-occupancy-spell-admission-v1`. It uses the original range/ray
kernels over current authoritative tile occupancy with a deterministic modern
ordering policy. It does not grant native loaded-list history. This distinction
matters: the supplied editor MOBs differ from the installed runtime aggregate
in thousands of records. Assigning aggregate ordinals to editor records by GUID
would combine different datasets. The original native-history checks remain
required for the native profile, and each execution mode has a distinct content
identity. The selected source actors, resources and spell/effect definitions
retain their genuine byte-backed facts in either mode.

The experimental Source PC-motion profile separately admits this native Salve
only while the controlled PC is centered, idle and already in range. It does
not schedule an item approach or enable other item-use profiles. Its actual
Source compatibility check consumes the Food item, keeps the pending cast while
Lukan queues goal53, freezes both during pause, applies one Heal and completes
both queues through the real owners.

Casting due work currently commits before the separate actor-turn drain; their
allocation/event stores are still owner-local. This is not native global
ordering for mixed or equal deadlines. See the [queued-turn scope and bounded
receipt](ORIGINAL_DIALOGUE_AND_PARTY.md#scr-floating-speech-boundary). Native UI
checks separately cover speech turning; Salve coexistence here is real
server/socket evidence.

Schema50 requires `originalOverlayWords`: null for default worlds, a strict
private image for an opted-in source world. Restoring it joins source generation,
Backend bindings, Pool words, runs and Casting to the common reference/light
barrier. Late rollback retains their quarantine until the outer registry,
Resources and script state have also rewound. Rules v69 and protocol16 reject
the preceding save/wire versions; old-save migration is intentionally absent.

The original-world startup check exposed missing map lighting and then missing
scenery shadow ART. The source data now includes byte-backed mapinfo/SEC hourly
schemes and the complete selected native light-field ART closure. Their import
changes no source actors, damage, geometry or clock. The explicit editor-source
world now starts with the genuine selected actors and serves real owner and
observer sockets. The selected original-world merchant/Use loop and genuine
pending/active checkpoint checks and selected native rendering now pass as
described below. Broader retail casting and reference-game parity remain
separate work.

## Current verification

The private Source6 startup case passes with canonical NPC55/58 Resources,
original positions, private inventory targeting and no authored Combat roster.
An early source-allocation baseline allows legitimate starter inventory
registration before the admission adapter is constructed. The composed spell
world receives the loader-branded campaign content rather than its detached
public definition.

The same case verifies that a genuine clock-only word transaction advances its
animation clock without rebuilding the reference/light population. An explicit
empty word clear still uses that full prefix. The subsequent selected-binding
startup run takes 18.67s with 612,588KiB peak RSS under a 512MiB Node heap,
8MiB young generation and 1.5GiB writable-data cap.

Genuine runtime registrations now rebind the source semantic owners without
resetting Resources, committed runs, current words or their clock. Mixed
registration and pending source-draft receipts remain explicitly refused.
Rollback retains the source quarantine until the outer state has rewound.
The retained-receipt lifetime test also exposed a closure that held its object
argument strongly despite a WeakRef; separate object/primitive factories now
release the world while retaining the same four-turn GC checks.

Selected actor composition and immutable ambient/epoch reads avoid unrelated
render-roster work while full population and mutation checks remain intact.
One broadcast shares its immutable public light frame across recipients;
native item and Container histories remain connection-specific. Primitive
component names have a bounded string cache, and registration guards freshly
scan Map order without materializing another whole-map array per review.
The preceding increment reports 201 distinct cases across 11 files, including
64 owned-world/network cases. These overlap earlier baselines and must not be
added to their totals. Build39 passes every TS7 production stage for 1,334
authored files and 2,411 compiled script modules, including the portal lighting
correction described below.

Actual Source6 commands now complete both original routes, the shop door Use,
normal Gaylin generation/approach and a public Save in 1.538s. The retained
14,856,131-byte image also loads into a fresh world. Assertions verify
that world's own actors/references, saved location, NPC55/58, empty spell state,
merchant identity and both sockets' new epochs. The first diagnostic failed
at Talk after 14.459s against the unchanged 12s acknowledgement limit.
Selected light-seed reads now avoid repeating whole-registration validation
for each existing actor while retaining full population/commit barriers. All
86 reference, seed and population cases pass, including phase, expiry, GC and
unrelated-corruption refusals. On the same retained image, fresh Load improves
from 8.442s to 3.280s and Talk completes in 1.863s. The complete fresh
Load/Resume/Talk diagnostic passes in 21.77s at 633,404KiB peak RSS with the
same limits. Its log is `source-spell-world-fresh-before-talk-attempt2.log`.
The selected Source6 continuation now passes ordinary Talk, canonical DLG2816
barter Reply, Buy10079 for 84 Gold, movement along a real 52-point route and Use.
Use consumes the actual held Salve before its queued goal finishes, clears the
native injury55→58 through Resources, publishes paired902 to both sockets and
retires the effect naturally. This replay begins with the hash-verified public
pre-Talk Save from the genuine spawn/shop approach, and takes 102.30s at
693,420KiB peak RSS. No source actor, item, damage, pose or clock is assigned.

This path required the original numeric NAME condition20 (including native
MindControlled-before-NAME order) and correct light-seed context selection:
standalone ownership destruction does not grant a sealed common Gold draft.
Gold's sealed-candidate guard remains intact. Thirteen name/tile cases and 37
Gold/seed cases pass; the seed cases overlap the 86-case group above.

The complete scenario also passes from the original spawn, without loading a
shortcut checkpoint: both approaches, the shop door, merchant generation,
dialogue, purchase, patient approach, consumption, healing and effect retirement.
This run takes 226.38s at 683,692KiB peak RSS and asserts zero runtime error logs
through command execution and teardown. Its log is
`source-spell-world-actual-commerce-attempt13.log`.

Actual pending and active public Saves also restore in fresh worlds and again
in the same worlds after their first timelines finish. Pending Load restores
the consumed run/goal and 55HP, then naturally heals and retires902. Active Load
restores 58HP and exact native words/owners/clock/frames, with fresh public actor
incarnations and no recreated Salve. The clean two-timeline pending case takes
53.23s; active takes 47.64s. Both assert zero runtime error logs as well as
current-epoch socket delivery, retirement and no duplicate healing. An earlier
canonical-state pass exposed a publication fault in its logs: registration now
publishes after dependent light/reference consumers release their genuine
restore scope. Apply/rollback ordering and full validation are unchanged.
The private `editor-verification-attempt2.json` receipt remains historical;
failed diagnostics are preserved and scratch/profiling output stays in
`local-tmp/`. Native startup9 exposed a client portal-lighting-side validation
failure. Source portals retain their requested direction in the original ART
ID while their single-rotation atlas uses physical North and has no legacy
`side` field. Light sampling now uses the validated original direction; Sprite
continues to own hotspot placement. All seven sampling cases pass, including
four actual source descriptors and unchanged legacy behavior.

Final native startup19 and active20 pass all 14 and 23 checks respectively on
Build39. They use the script manifest declared by the genuine staged module.
An earlier desktop configuration selected the live manifest instead; its added
original-script provenance changed the content identity despite identical
source and compiled script hashes. Load correctly refused that incompatible
configuration. The save bytes and compatibility checks were preserved.

Active20 loads the genuine public active Save through trusted Pause/Load/Resume
controls. It restores the exact saved clock, native words, frames and healed
58/58 Resources, without recreating the consumed item. The paired902 drawables
contribute 473 GPU pixels at saved frame zero, with maximum channel difference
211 against an otherwise unchanged render with those drawables hidden. A native
window screenshot records the visible effect. While paused, rendering continues
without advancing the source clock. Resume advances observed frames 0, 1, 5 and
9, then naturally retires both layers at animation time 41,875ms while retaining
58HP. Startup takes 59.77s; active restoration/capture/retirement takes 105.929s.
Application errors, failed requests and server diagnostic faults are empty;
all staged/runtime inputs remain unchanged and both process groups shut down.
The process log retains host Mesa RADV and Chromium MIME-cache messages.
These checks establish this selected modern rendering path, not Wine raster or
timing parity, arbitrary late-frame restores or broader spell coverage.
The private `editor-verification-attempt3.json` receipt binds these results to
Build39, both native runtime baselines, the declared module's 4,799 suppliers
and four genuine public Save identities. It records eleven test invocations
with their overlaps and expected negative cases explicitly, without summing
them into a new distinct-case claim. Earlier receipts remain unchanged.

The Server-composition baseline passes 193 distinct tests across eight files:
four execution-loader cases, ten source-capsule cases, four owned Server opt-in
regressions, 88 client cases, 60 network cases and 27 desktop host/session cases. The accepted network suite
includes current schema50 save/load and malformed-image refusals. The subsequent
lighting increment adds 65 distinct passing cases across six files: ten source
scheme cases, 34 renderer/client cases and 21 legacy light-world/Server cases.
Together these are **258 distinct tests across 14 files**. The first legacy run
found an outdated owned fixture's converted BLIT_SCALE and old diagnostic text;
correcting those fixtures preserved the native bytes and production checks.
Build35 passes every TS7 production stage for **1,328 authored files and 2,411
script modules**.

Native potion31 passes all eight existing regression checks on Build35 with no
runtime errors or failed requests, unchanged staged/runtime inputs and clean
server teardown. It covers script30282 potions on owned combat geometry. It
does not certify source spell150/2, source checkpoints or source overlay pixels.

The failed Source3/Source4 startup logs and measured memory diagnostics remain
in `local-tmp/logs/`. The full original-world load reached the 1GiB writable-data
reservation cap with about 248MiB live JS heap; its source-specific retry keeps
the 512MiB heap and 8MiB young generation while allowing 1.5GiB writable data.
That retry exposed the missing shadow supplier rather than an allocation fault.
These startup attempts are not counted as accepted source gameplay.

The preceding source-overlay restore/presentation increment passes 163 distinct targeted
cases across 10 files, with no failures or skips in the accepted runs. This
includes real registry/Resources/Script/reference/light restoration, combined
Backend/Pool rollback and retry, independent current lane frames, source scale
proofs and actual client/network integration. Garbage-collection checks run
with `--expose-gc`; repeated restores release the later predecessor registries
while the original source loader retains its intentional baseline witness.
Production build33 passes every TS7 check for 1,319 authored files and all
2,411 script modules. Source Server activation, checkpoint schema integration
and source pixel acceptance remain separate work. Receipt:
`local-data/test-results/2026-10-19-source-overlay-restore/verification-attempt1.json`.

Native potion29 passes all eight regression checks on build33 in24.195seconds,
including ordinary scripted potion effects, mixed Food/equipment storage,
pause, checkpoints and canonical resources. All1,459 staged suppliers and868
captured runtime inputs remain unchanged. The report contains no runtime errors
or failed requests; server exit/close are0, PID is null and the process group is
gone. This is the existing script30282 path on owned combat geometry, separate
from source-word rendering/casting acceptance. Potion28 stopped before Electron
because an outer hard allocation limit prevented the nested launcher applying
its limit; its log/receipt are preserved. The corrected supervisor ordering
retains the same512MiB game heap and1.5GiB game allocation cap.

The preceding source-word increment passes 137 distinct targeted cases across 11 files:
19 current-word cases, 22 light/render transaction cases, 34 population/world
commit regressions, 52 shared-pool/current-AID/source-backend cases and 10 actual
server regressions. There are no failures or skips in those accepted runs.
Production build32 passes every TS7 check for 1,311 authored source/declaration
files and all 2,411 script modules. The earlier sandboxed build31 reached script
compilation before an `EPERM` compiler-spawn restriction; it remains recorded.
The successful rerun keeps the same memory limits. Current-word fixtures use
independently authored native PRO/MOB/ART inputs, including ART373 and13-frame
suppliers admitted through the real converter and content loader. They do not
constitute retail/source-Server or new native-pixel acceptance. Receipt:
`local-data/test-results/2026-10-19-source-overlays/verification-attempt2.json`.

The separate native potion27 regression passes on build32 in 24.309 seconds.
The unchanged native driver verifies scripted potion healing/effects, mixed
Food/equipment storage, pause, checkpoints and canonical resources on owned
combat geometry. There are no reported runtime errors or failed requests;
all 1,459 staged suppliers and captured runtime inputs remain unchanged. The
local server records clean exit/close events and the process group is gone.
This exercises the existing script30282 path, not the new source-word profile.
The preceding potion26 supervisor refused before launching because it expected
a verbose-time exit-status field absent from build32's actual custom-format log;
that refusal is preserved. No game-driver or memory-limit change was needed.

Native26 on production build30 passes all 20 acceptance checks through ordinary
native controls. Talk and Buy spend 84 gold on a genuine Healing Salve; real NPC
combat wounds the player, retreat command70 completes, and Use74 consumes the
Salve and heals HP4-to24. The default-GPU screenshot captures the same foreground
and background drawables before and after capture. Both are first observed
ready at effect frame0 with the full858ms lifetime; after two natural frames they remain at
frame3 with608ms left during capture, then retire naturally. Observer privacy,
clean application logs, unchanged inputs and complete process-group shutdown
also pass. The run takes295.662 seconds. This is the owned workshop profile;
it does not establish retail source-NPC casting or pending-cast save/restore.
That production build passes all TS7 checks for1,309 authored
source/declaration files and all2,411 script modules. Final receipt:
`local-data/test-results/2026-10-19-combat-read-movement/verification-attempt2.json`.

The preceding selected ART/renderer increment passes172 distinct targeted cases
across13 files:19 codec/content,20 current-AID,45 spell-backend/admission/Heal
and88 rendering cases. A further68 related cases pass with overlap, so they
are not added to that total. Production build29 passes all TS7 checks for1,309
authored source/declaration files and all2,411 script modules. Native25 fails
before Use: the exact retreat Tile dispatch is recorded at7HP/7FT, but the
client rejects movement because a combat request is pending. No move intention
is emitted; the player later dies. CombatSession background status reads share
the same busy getter as mutating commands. Concurrent hover Examine73 is a
separate request and is not a proven cause of that lock. Logs, inputs and
teardown checks pass; no new pixel acceptance is claimed. Receipt:
`local-data/test-results/2026-10-19-spell-preparation/verification-attempt2.json`.

The subsequent movement correction preserves CombatSession's UI/read pending
state while command admission uses a separate attack/cancel lock. Movement
retires the older private read and its target capabilities before its RPC;
late success or failure cannot publish into the successor view. Reads also
retain their player, transport, world/Manager, map and authority epoch context.
The existing bounded refresh scheduler recovers even a rejected move with no
new snapshot. All20 combat-client,73 Examine/item-use/spell integration and21
selected engine movement/combat/pause cases pass,114 distinct cases across
five files. Native route, deadlines and acceptance checks remain unchanged.

The preceding NPC/source-overlay increment passes 272 distinct targeted cases
across 17 files, strict engine compilation, test typechecking, and production build28
including all 2,411 script modules. Source Heal55-to58 now requires the genuine
initial-empty overlay policy. Native23 on build27 preserves clean logs and
inputs but fails retreat after player death; it never reaches Use or effect
capture. The input/command sequence needs further observation before assigning
that failure a cause. The combined receipt is
`local-data/test-results/2026-10-19-ai-ground-pro/verification-attempt1.json`.
The following paragraphs retain earlier verification stages and their limits.

The preceding focused pass is 108 cases: nine action-status, 19 activity-reader,
16 owned-backend, 18 owned-heal-context, 14 combat, 15 combat/resource and
17 canonical-resource cases. They include provider-induced state/epoch and
pending-journal changes, same-value resource restore, and genuine inventory
corruption rejected before queued effects. Another 42 census/equipment/Gold
cases pass for the combined inventory change, including its nine new cases.
Production build17 passes all TS7 checks for 1,287 authored source/declaration
files and 2,411 scripts. Load21 passes all 22 source-world startup checks, and
restore5 passes all 23 checks against the unchanged original pending image.

Socket19 passes all 33 gameplay checks in 291.504 seconds under seal19/build17.
It uses the original offered dialogue reply and merchant to buy Food10079 for
84 gold, enters through the real practice-room door and takes ordinary NPC
damage from 30 to 29 HP. A canonical Backstab purchase rejects use before
consumption; the test then loads its genuine wounded baseline. Ordered public
Use/Examine/Save completes in 7.906 seconds against the unchanged 12-second
bound (Use 4.304 seconds, Save 7.800 seconds). Examine rejects `CASTING_BUSY`.
The actual disk checkpoint contains one consumed invocation and matching goal,
with the wound still present. This does not claim the original live host is
still pending after its Save acknowledgement.

A distinct healthy host pauses while empty, loads those exact new checkpoint
bytes, rejects interfering and stale-epoch actions, then heals to 30 HP through
the normal timer on Resume. Owner and observer each receive one source902
event; the source stays consumed and run/goal storage retires. Both hosts stop
with zero registered allocations, closed listeners/archives, unchanged inputs
and no runtime faults. This is server/event acceptance; native pixels remain
separate. Receipt:
`local-data/test-results/2026-10-19-live-salve/owned-shop-socket-attempt19-supervisor.json`.

Equipment's initial and current held-item reads now combine one fresh complete
ownership validation with the ordinary detached actor inventory projection.
The private census exists only for that invocation. Fixed source-zero actor
admission, sorted quantities, capacity and genuine native/carried-armor weight
providers are retained; projection callbacks precede the terminal quarantine
and world-input drift checks. No validation token, cross-call cache or supplied
projector escapes the operation. Standalone and draft inventory reads keep
their existing paths.

The native peaceful-NPC adapter now reads authenticated owned AI/combat activity
and canonical health. Idle enrollment and ordinary navigation no longer imply
native fighting. Callback reviews precede the existing world checks and end
with pure AI-state checks. The latest registration fix passes 15 light-system
cases. The preceding 15 backend cases and 151 other checks remain evidence for
unchanged functional paths; those 166 cases were not rerun on this registration
change. Full production build16 passes all TS7 checks for 1,285 authored
source/declaration files and 2,411 scripts. Native Electron potion/storage regression25 passed in
23.814 seconds against the preceding build14, with unchanged inputs, no application errors or
failed requests and clean shutdown. It covers the existing script30282 potion
and storage route; the source-world merchant/Salve check remains separate.
Receipt:
`local-data/test-results/2026-10-18-healing-potions/private-potions-native-attempt25-receipt.json`.

Actual-source load14 exposed a generated-NPC gap: the new activity reader
required a loader document from the genuine unmanaged Gaylin birth. The server
halted explicitly and shut down with no remaining allocations, sockets or
archives. That failed run is preserved. A real staged-registration regression
now verifies the corrected negative-observation path, including rollback and
allocation reuse; managed actor admissions retain their source checks. Load15
then passed all 22 startup, idle, privacy and cleanup gates. Socket9 reached the
real source door and the generated Gaylin conversation approach, but exposed an
early captured-null combat service before any purchase. The adapter now binds
its genuine services once, after combat construction. A fresh source-world run
is required for the combined fixes and the Salve sequence.

With those fixes, load16 passes all 22 startup/idle/privacy/cleanup gates.
Socket10 opens the source door, approaches the publicly generated Gaylin,
receives the original dialogue and buys Food10079 for 84 gold through its real
merchant offer. It then stops on an explicit `STALE_REVISION` before spending
an attribute point: nearby native AI bookkeeping advances the world mutation
revision while that purchase command is in transit. The world remains healthy;
its stop call completes in 7.119 ms and the supervisor confirms the process
group is gone. The required two-host cleanup aggregate remains failed because
the second host was never started. No wound, Salve Use, pending checkpoint or
fresh-host healing witness is claimed from socket10.

The next revision classifies a nearby callback as private progress only after
the source adapter proves all reached hooks absent, no hook invoked and flags
unchanged. It retains native assertions, RNG, schedules and transaction guards;
bound hooks and real state changes still invalidate views. Seventy-three
selected NPC AI regressions pass, including a bound WillKos hook's Gold/shared
effects. The combined build and existing native potion regression pass. Load17
passes all 22 startup/idle/privacy/cleanup gates. Socket11 then repeats the real
84-gold purchase and successfully buys one Dexterity and two Dodge increases
while the world runs, resolving the prior stale-purchase failure. Its next Move
is rejected at `(84101, 90223)`, a solid Scenery4045 location on unblocked grass.
The test must choose a reachable combat approach from actual navigation/LOS
data. This failed route contains no wound, Salve Use or pending-save witness.

The bounded geometry diagnostic then confirms that the nearby walkable tiles
with line of sight are inside a closed room. The north exterior is reachable
but its wall blocks perception; the room's south door is at `(84100, 90230)`.
The diagnostic passes its source, scheduler, transport and cleanup checks and
leaves actor state unchanged. It establishes current geometry only. The next
gameplay route must use the actual door before approaching the NPC.

Socket14 uses that door at game hour 15, completes the original 84-gold purchase
and character upgrades, takes real NPC damage from 30 to 29 HP and retreats beyond
the NPC's leash. The Backstab admission rejection preserves the held Salve.
After restoring the real wound, public Use consumes it and nonnull Examine is
rejected with `CASTING_BUSY`. The resulting unmodified schema49 file contains
one consumed spell150 run and one pending goal, with the wound still present.
The original host subsequently heals to 30 HP, but reports a retirement
publication error, and the queued Save acknowledgement takes 13.559 seconds,
exceeding the unchanged 12-second test bound. Socket14 remains failed and does
not prove fresh-host restoration or a native visual effect.

The retirement fix discards conversation invalidation's boolean result in the
actual server notification callback. Its synchronous no-result guard remains
strict. All 15 backend cases pass, including genuine Heal/902 execution, rollback
without notification and exactly one successful publication. Build15 passes;
the real pending-file restore and current native Salve checks remain separate.

Fresh pending-file restore attempts1/2 validate the actual saved image but reject
its application. The private error observation identifies the canonical render
registration guard: the server omitted the common entity registration when
preparing owned spell lights. The fix forwards the existing registration through
the existing API. It retains the exact registry, allocation and pose checks.
All 15 light-system cases pass, including the genuine fresh-Manager regression
for omitted registration, installed registration, late-fault rollback and retry.
Build16 passes in 64.47 seconds with peak RSS 1,707,152 KiB; it retains 1,285
authored source/declaration files and all 2,411 scripts. Actual-source load19 passes all 22 startup, idle, privacy and cleanup gates in
43.58 seconds. Uninstrumented pending-restore3 then passes all 23 gates in
50.292 seconds against that same source/build. A fresh host loads the unchanged
6,111,539-byte pending image, remains paused at 29/30 HP with one run and one
goal, rejects six busy commands and two stale-epoch commands, and permits its
read-only operations. Public Resume completes the normal timer, applies the
20-point Heal capped at 30 HP, retires the consumed source/run/goal and sends
exactly one source902 event to each owner/observer. Application diagnostics are
empty, all allocations/listeners/archives are released and all source inputs
remain unchanged. This proves fresh-server restoration, not native effect pixels
or the original source route's queued Save deadline.
Receipt:
`local-data/test-results/2026-10-19-live-salve/owned-salve-pending-restore-attempt3-supervisor.json`,
SHA256 `0c0bbfa30a55603b8868352b657afe096d94f36c2498cc7c41d17e6e42507f0c`.

Native Salve attempt4 completes the original dialogue, actual Buy, character
upgrades and public room-door Use with no application errors or failed requests.
It stops while trying to select roof-hidden interior floor from outside the
room. The next native test uses the ordinary visible entrance tile before the
deep interior tile. It does not disable roof occlusion or move actors directly.

Native Salve attempt5 again completes the original dialogue, Buy, character
upgrades and room-door Use. Its entrance floor has finite visible bounds, and
seven trusted drags move the viewport. The eighth drag ends over the right
Containers panel, so its pointerup never reaches the canvas and the test fails
before selecting the entrance floor. The application remains healthy, with no
reported application errors or failed requests; shutdown and input-byte checks
pass. This is a failed native-input witness. The next authored driver checks
the actual DOM canvas at every drag point, reduces the vector within the
existing bounds and requires an unobscured floor point. Its route and gameplay
acceptance checks are unchanged.

Native Salve attempt8 reaches the same purchase, upgrades and open room door,
but its third trusted camera drag also issues a gameplay movement command.
Every sampled drag point is on the canvas, and the viewport moves by the full
384 by 270 pixels. The raw Pixi `pointertap` handler has no displacement filter;
the viewport separately classifies clicks using its drag threshold. This run
correctly fails before room entry or healing. Application errors and failed
requests are empty, inputs remain unchanged and the server/process group stop.
The production input correction uses the viewport's completed `clicked` event,
accepts only an inside `pointerup`, and retains the actual target and hover
handlers. Seven genuine Pixi/Viewport event cases pass: ordinary floor/entity
clicks, the real movement threshold, a coalesced same-object drag that still
emits raw `pointertap`, outside release, cancellation, leave/re-entry and pinch.
The fixture registers real event mixins and runs Pixi's transform phase without
a GPU. Build18 passes TS7 for 1,288 authored files and 2,411 scripts. A fresh
native witness is still pending; prior server acceptance remains scoped to
seal19, whose 15 server source identities are unchanged by this client fix.

Native attempts9 and11 retain the player's position through every camera drag,
confirming the input correction in the real client. They stop before wounding
or Salve Use because the requested room-entry tile is behind opaque wall ART.
Attempt11's passive decoded-pixel trace separately identifies rectangular
picking of transparent Wall, Critter and adjacent Tile pixels. At the actual
doorway (84100,90230), the existing five-point selector finds visible floor at
its center plus eight pixels; the next tile (84100,90229) has no exposed floor
in a 45-point diagnostic grid. These runs remain failed gameplay witnesses,
with clean application logs, unchanged inputs and stopped server/process groups.
The next correction must preserve opaque object hits and enter through the
doorway; it must not treat NoBlock as ClickThrough or change wall collision.

World Sprite attachments now use the existing dynamic alpha hit area. It reads
the current texture, frame, trim and anchor, so door-frame changes and mirrored
ART retain pixel-accurate selection. Exact Texture.EMPTY produces no hit until
artwork arrives; malformed decoded sources still fail explicitly. Frame bounds
are checked before CPU pixel acquisition because Pixi invokes hit areas while
pruning distant sprites. Nine genuine Sprite/EventBoundary cases pass, including
zero off-frame source copies, plus ten existing gesture/placement cases. Build19
passes TS7 for 1,289 authored files and 2,411 scripts. This verifies the client
code and focused behavior; same-build startup and native Salve pixels remain
pending. The 15 server replacements and their five staging intersections stay
identical to seals19/20; seal21 records the two additional client file changes.

Source-world startup23 passes all 22 gates on seal21/build19, with no runtime
faults and zero retained allocations, listeners or archives after shutdown.
Native12 then proves the corrected transparent-pixel picking through a trusted
floor click and completed movement to doorway (84100,90230), command47. The
connected six roof cells disappear naturally. The deeper room floor at
(84099,90224) now has five exact, opaque floor hits, while the intermediate
(84100,90229) and old retreat tile remain behind opaque walls. Native12 stops
at that unnecessary intermediate waypoint; its logs and shutdown are clean.
It is not a wound, healing or rendered-effect acceptance. The next native route
uses the exposed deep floor directly and returns to the known safe outdoor
tile, centering it through ordinary drag input for the effect capture.

Native13 takes that direct route and reaches NPC attack presentation, where the
client fails explicitly on missing Villager/Unarmed/Attack artwork. The original
supplier has a fist Attack clip (Default weapon); it has no corresponding
no-weapon Attack clip. This remains a failed native witness, with unchanged
inputs and stopped process groups. It supplies no accepted wound, Salve Use or
source902 pixels.

Owned combat presentation now requests detached source-art descriptors: unarmed
Attack selects Default/fists, Hit selects Stunned with fists and no shield, and
Unconscious/Death select FallDown without a weapon or shield. This is an explicit
owned presentation policy, not verified original combat-status parity. Stored
appearance/current-AID selectors remain unchanged. Reading the render fields
through the genuine Prototype inheritance interface preserves sparse instance
appearance; a shallow spread alone would lose those inherited values. Eight new
cases and 33 existing combat, movement, alpha-picking and placement cases pass.
Production build21 passes TS7 for 1,296 authored files and all 2,411 scripts;
build20 remains preserved as a sandbox `EPERM` subprocess failure. Missing
artwork still fails explicitly.

The actual twelve-clip import then passes all four palettes/eight directions,
producing 384 sheets. Its 195 collisions with the old owned stage are identical;
the independent stage2 adds 598 missing files and preserves all 18,819 base
files. Native14 rejects that copied stage at startup: `Original generators:
complete prototype projection differs from source`. The current converter now
retains fields omitted by the old source templates. No gameplay or animation
acceptance comes from this run. Inputs remain unchanged and the process group
stops. The next stage must use the freshly converted source templates, replay
only the reviewed owned configuration and retain that configuration's separate
execution profile. Source comparisons remain strict.

Stage3 now starts from the freshly converted source stage described below. It
replays only the owned workshop's seven opt-in fields across the controlled
PC/prototype and practice NPC17102, its 35 added files and the reached original
combat clips. It omits that owned profile's unused GroundSources activation
descriptor; the unowned source stage retains the complete descriptor and proof.
All other source documents and derived references remain current, with no rule
hash rewrites. The resulting independent stage contains 27,537 files.

Native15 and16 load stage3 and exercise actual dialogue, Buy for84 gold,
character upgrades, door Use, doorway/roof hiding, deep room entry, an NPC hit
(30 to29 HP) and an outdoor retreat. No combat clip is missing. Both stop
before a Salve Use press. Native15 encounters a transient missing inventory
row; native16 records the underlying UI defect: a pending inventory refresh
clears the explicitly selected target, so the restored ready Salve row remains
disabled despite its fresh private target permission. These failed runs have
clean application logs, unchanged inputs and stopped process groups. They do
not establish consumption, healing or source902 pixels. The fix must preserve
selection only through a same-world pending refresh and revalidate it against
the ready authoritative reply, without enabling stale item capabilities.

That UI fix now preserves the explicit choice during a same-client/world
pending refresh. A ready reply must confirm the same private inventory owner
and global target; each item's fresh private target subset still independently
gates Use. Removed targets, terminal views, missing authority context, epoch or
owner changes and teardown clear the choice. No refresh invokes Use.

The legacy self HP/fatigue gauges now subscribe to the existing validated
resource projection, replay its current self row after widget creation and
detach on teardown. Fill is a clamped percentage; labels retain actual signed
points. Unknown readings show an empty vial and em dash, and clicks cannot run
the old random demo fill. The dialogue-target panel has separate context and
is unchanged. All159 UI cases/1,391 assertions pass once across four fresh
Electron processes at unchanged512MiB heap/1.5GiB DATA limits, with clean logs,
stopped hosts and unchanged inputs. The original per-process discovery-floor
rejection remains visible in each subset report; the independent union checks
all159 IDs and all five new case assertion counts. The single-process156-case
attempt is preserved as failed evidence of the previously diagnosed retained
Glimmer buffer limit, not as an application or native gameplay pass.

Native17 uses the production22 build and the same stage3. It reaches Buy84,
room entry and an NPC hit, then the client reports `transport close` during
retreat before any Use press. The report does not prove retreat arrival,
consumption, healing or effect902. Its process group stops and its inputs stay
unchanged. The server's existing private stderr ring was omitted from the old
report, so an empty public runtime-fault list does not establish a clean server
or explain the disconnect.

Reports now include that existing redacted, bounded server diagnostic string
and a detached latest-run lifecycle record. Stop, actual exit and pipe close
retain their own monotonic timestamps, state, code and signal. Shutdown waits
for pipe closure within the same deadlines, preserving the final stderr tail;
old callbacks cannot contaminate a restarted session. All18 lifecycle tests
pass, including UI-stop-before-abnormal-exit and close-without-exit ordering.

An independently confirmed GUI lifecycle defect is also corrected: each
widget retains its authored background animation across unchanged rerenders,
cancels it before sprite/configuration replacement, and cancels on teardown.
Identical canonical resource readings do not schedule redundant gauge writes.
All160 UI cases/1,418 assertions pass exactly once across four fresh capped
Electron processes, including a real DOM test of one retained infinite
animation per vial and zero after teardown. The original154 per-process
discovery floor remains intact; the independent exact160-case union accepts
only that floor rejection. These results do not establish the cause of Native17
or replace the subsequent full native gameplay witness.

Native18 repeats the retreat failure on production23 with the new diagnostic
fields. The retained child output identifies the server's actual halt:
`Authoritative original generator halted: Original NPC AI peaceful-targets:
unsupported owned target activity or canonical life`. It occurs in the
generated NPC's native event10 after the practice NPC hit. The combined guard
does not identify which predicate failed. The child exits0 only after the
client requests shutdown; that exit does not make the gameplay run successful.
Inputs remain unchanged and the process group stops. Consumption/healing/902
pixels remain unverified, and the HUD lifecycle fix is not established as this
disconnect's cause.

Native19 uses production24 and the unchanged route/gates. It does not reproduce
the AI halt: server diagnostics contain no halt or application error. Real
purchase, NPC damage and retreat complete, including the final authoritative
arrival at(84100,90231). The next15-second private capability wait fails because
inventory remains `rejected`, `known:false`, with `The actor is already moving`
after movement is already complete. The controlled actor is still conscious
(4/30HP,9/30FT), with no active action. A resource-triggered query during
movement had been rejected; later invalidations skipped the unknown view and
arrival did not refetch it. This establishes a client refresh dead end, not an
ongoing movement refusal. No Use/consumption/healing/902 pixels occurred; all
inputs remain unchanged and the process group stops. The exact failed predicate
in Native18 remains unknown; Native19's clean run does not repair it.

The client now retains one deferred read only for the exact moving rejection.
It waits for that command's authoritative completed/interrupted result, with no
movement remaining, then reads once. A pre-acknowledgement command cannot be
confirmed by an older idle snapshot. World, Manager, player-allocation, map,
script and inventory epochs revoke stale tickets; unrelated BUSY reasons and a
second refusal are terminal. The recovery never sends Use. All35 item-use client
cases pass, including both reply orders and Manager replacement. All60 network
cases pass, including real movement/read/private-observer behavior. Engine and
test compilation pass. The new network fixture explicitly declares an empty
player inventory on both prototype and instance; older fixtures retain their
missing-metadata semantics. These checks do not establish native healing pixels.

Native20 on production25 passes that former capability gate and issues a
trusted native Use for the purchased Salve. The retained before-Use screenshot
shows4HP/6FT; final canonical state shows24HP/6FT and command75 completed, with
the consumed item absent and the private completion message retained. The
visual monitor reaches a ready fore/back pair but rejects it after scrolling
the canvas and awaiting two ordinary animation frames: the effect has retired
or its drawables changed before the next sample. The report does not retain
that first pair's timing, and its effects array is assigned only on full success;
an empty failure array does not prove no event was received. Thus consumption
and recovery are witnessed, while the full rendered-lifetime/902/privacy join
still fails. No duration, game clock, input route or screenshot gate is relaxed.
Application/server logs are clean, inputs unchanged and the process group gone.
Receipt: `local-data/test-results/2026-10-19-live-salve/owned-shop-native-attempt20/supervisor.json`.

Native21 retains the intended visual diagnostics but stops before Use: the
precise NPC guard reports target30HP/30FT conscious and player2HP/0FT
unconscious during retreat. The source-backed correction removes only the
unrelated player-consciousness requirement for the proved living-NPC
zero-assistance branch; the player is outside the observer radius. Both native
focus-eligibility results converge to the same negative assistance result under
the preserved faction0/class4, no-party and source conditions. Direct
unconscious PC/NPC candidates remained refused at that delivery. All12 owned-activity cases and45
existing AI cases pass, including a real selected fight and committed canonical
Resources fatigue-zero transition. A new native run is required after the fix;
Native21 provides no effect timing samples. Inputs remain unchanged and cleanup
completes. The separate test-only vitals correction reads the actual combat
panel when enabled, rather than its intentionally hidden resource panel.

Production26 passes with those changes. Native22 reaches retreat but stops at
a different guard: `target life/effects/alignment needs native processing`.
That combined check runs before the owned-NPC activity bridge and does not
retain the target identity or which predicate failed; the final client world
has already been torn down. An unconscious direct player candidate is a
hypothesis, not an established reason. No Use or visual samples occur. This
failed run retains unchanged-input and process-cleanup evidence. The next
diagnostic splits only those existing predicates and labels available facts
without adding Resource reads or weakening target admission.

A fresh bounded Ghidra export verifies three additional actual executable
functions against their instruction bytes and control flow. All nine original
project files and the executable remain unchanged. The target-decoy predicate
`4AF800` reads the target's native NAME field and can succeed only for6719;
the controlled player16086 has source and converted NAME6000. `45EDE0` checks
native CRITTER_FLAGS bit1 for PCs/NPCs. `4AB990` can recurse into target
selection, so modern fatigue or unconsciousness cannot be substituted for its
eligibility result. This supports a narrow result-convergence proof, conditional
on unchanged source/name, no concealment/effects/party, the reviewed reaction
and alignment, and absent live and staged WillKos22 hooks. It does not identify
Native22's missing predicate or establish new runtime admission by itself.
The export and unchanged-input verification are retained under
`local-data/research/original-npc-ai-2026-10-19/original-npc-ai-direct-pc-primary-attempt1/`
and its sibling derived-project directory.

The selected controlled-PC correction now passes17 activity and21 ScriptDraft
cases plus98 related AI/activity/attachment regressions. It permits canonical
unconscious or dead PC16086 only while the original/current NAME6000, native
flags0, genuine canonical component chain, no-party relation, positive reaction
and alignment proof remain current. An Engine-owned required-absence set checks
the final detached attachment candidate after dialogue processing; late same-draft
WillKos22 installs abort before physical application. Existing live-hook,
source, census, callback and publication checks remain. This does not admit
unconscious NPCs, positive KOS/protection or general native target processing.

Production27 passes. Native23 completes the purchase and reaches an ordinary
AI wound at29HP, but the retreat arrival wait fails. Final canonical state is
dead at-2HP/-1FT at the practice-entry tile, with no movement and the old entry
command55 still completed. Two trusted centering pans and a trusted DOM floor
click are retained; the report does not capture the actual Pixi dispatch,
client refusal or server acknowledgement. It therefore proves neither an
accepted retreat nor the time of death relative to that click. Unlike earlier
runs, application/server logs are clean and contain no NPC halt. The437-second
failed run stops its process group and preserves every input. No Use or effect
timing sample occurs. Receipt:
`local-data/test-results/2026-10-19-live-salve/owned-shop-native-attempt23/supervisor.json`.

Native24 on build28 reaches further: real retreat command70 completes, Use74
consumes the bought Salve, and the later diagnostic replica records HP4-to24,
conscious and stationary, at revision379/Resource sequence22. The old full
`lastState` precedes the effect and still reads4HP; it is not the final health
sample. One spell902 event is retained. Its paired drawables first become
ready at animation140970/frame11, with108ms of the858ms lifetime left. Their
refreshed bounds are on canvas, but both are gone after the required two
natural frames at animation141220. The scenario therefore still fails the
same-pair visible screenshot gate; no accepted effect capture or complete
native scenario follows from the measured heal. The291-second run retains
clean logs, unchanged inputs and source files, complete process-group teardown
and no diagnostic-listener cleanup errors. Receipt:
`local-data/test-results/2026-10-19-live-salve/owned-shop-native-attempt24/supervisor.json`.

The subsequent renderer change prepares the selected902 assets when its map
catalog attaches. At most two single-rotation atlases are retained through
verified, immutable frame leases; each play borrows those frames and retains
the original authority age and expiry. Other or multi-rotation definitions keep
the existing demand loader. Context teardown aborts preparation and releases
the retained atlas after its last borrower. Full-definition/layer matching,
late completion, paired failure, reentrant teardown, throwing error observers
and replacement contexts are covered by88 cases across six related suites,
including13 new cases. Native26 subsequently passes the unchanged complete
visible-capture scenario on build30. Native26 records first observed readiness
at effect frame0/858ms remaining, versus Native24's frame11/108ms. The
authoritative expiry and native acceptance checks are unchanged.

The subsequent native EyeCandy word increment passes19 codec/content cases
and68 related regressions, formats/strict engine compilation and test
typechecking. It retains exact source150/2 constructor facts privately after
raw MES/ART/Meta/atlas verification, including requested palette1 separately
from physical fallback. These facts and family14 setters do not yet create a
mutable actor overlay ledger or enable Server casting. Focused receipt:
`local-data/test-results/2026-10-19-eye-candy-native-codec/verification-attempt1.json`.

The exact original status gate `00502220` is also retained as C and ASM:71
body bytes/23 instructions inside a separately PE-matched80-byte window. It
returns16 if `0051AE50(aid, local260)` is nonzero; otherwise
`0052FB80(local260, 0)` nonzero gives0 and zero gives16. Both selected callers
require status0 before their subsequent playback work. The helper takes the
AID by value and returns a status. Its two callees remain unexported, so this
does not establish metadata decoding, GPU readiness or current resource
availability. The isolated export/finalizer verifies all original project
inputs unchanged. Evidence:
`local-data/research/spell-engine-2026-10-18/original-eye-candy-status-primary-attempt1/report.json`.

The source current-AID reader now passes twenty focused cases, including both
GC lifetime checks, plus45 spell-backend/admission/Heal regressions. It observes
the unchanged PC16086 word and an explicitly supplied, exact GroundSources
NPC17190 allocation. The NPC instance owns UniqueNpc/GnomeVillager word
`0xD0302000` while its canonical PRO owns Critter word `0x2A002000`; both loader graphs
are pinned, with different ART families preserved. Name-only drift, replacement
selectors or allocations, resource-provider changes, late transaction failures,
restore epochs and teardown cannot authorize a new read. Existing PC comparisons
and actual GameMap inheritance checks remain. The reader does not write an
animation ledger or grant source spell execution; the backend has not yet been
extended to consume the target word for mutable effect storage.

The source Heal modifier service separately resolves the reached effective
Backstab4==0 branch from the branded campaign content, packed current/staged
skill word and the same world's reviewed primary stats. An absent Skills rule
does not become zero, and training bits do not become invested points. Eleven
focused cases pass, including a genuine source-record fixture healing55 to58,
an earlier Resource participant publishing first, staged skill changes, later
fault rollback and disposal. Sixty-four existing resource, Heal context,
campaign-skill and social-state cases also pass. This is composed transaction
evidence with independently authored native-format records; it is not a loaded
retail-NPC or native client witness. Nonzero Backstab still requires the reached
native facing/perception delegates.

The selected source-backend composition now passes ten cases using
independently authored native-format records. It authenticates wounded-target
readiness before execution, permits that same transaction's successful Heal at
publication, and retains genuine Resource before/after guards even when its
participant was enlisted earlier. Full source-world range/ray admission,
source-current AID, actual campaign Backstab0, Heal55-to58 and spell902 compose
without an owned Combat declaration. Source-light cleanup uses the actual
References, source-ground link journal, Seeds and light-population participants
in one world commit; a later failure restores the state and emits no effect.
The unchanged87 foundation regressions and strict engine compilation pass.

This backend remains unselected by Server. It now requires its shared pool to
be paired with the exact genuine source-initial-empty LightContent, in addition
to the existing actor, map and spell catalog checks. Its composed source fixture
uses explicitFFFFFFFF7/7/4 fields while retaining the independent active
overlay-LIGHT slot0 cleanup witness. A default authored-empty pool, null/zero/
occupied MOB overrides, an equal-identity foreign content object and teardown
cannot pass. All ten backend cases and strict engine compilation pass.
The common pool now also offers explicit initial-source-empty admission for
declared raw-PRO/MOB suppliers. Existing authenticated LightContent owners retain
the detached7/7/4 raw field evidence; every selected word must beFFFFFFFF.
Literal0, null and holes do not acquire empty meaning. Eight cases and79
light/pool/backend regressions pass, including genuine default-undefined and
optional canonical prototype aliases, source/Manager/world/allocation changes
and teardown. This proves controlled-PRO initial fields and actual source-MOB
initial fields, not a mutable current-word ledger.

GroundSources now retains a compact witness from each already-read converted
canonical PRO: exact file hash, structural loader identity, native type/ID and
path. Own converted Base.type/prototype must match the native canonical row
before this witness is minted. LightContent passes it through the genuine
Sources capability; the existing source/PRO loader assertion is unchanged.
No parsed prototype graph or inherited ART is supplied by this compact witness.
All54 editor/native/overlay source and initial-pool cases pass, including an
actual native-region writer/Manager/GroundSources/captured-NPC pool composition,
wrong canonical JSON, whitespace-only identity changes and revoked-draft
publication. All79 related light/pool/backend regressions and strict engine
compilation pass. The selected backend now requires this admission; Server
source execution remains unselected.

Kind8 cleanup remains unsupported. Actual retail ConsumeFood/item retirement,
queued casting, restored-world recomposition and native source-NPC gameplay are
subsequent integration work, not established by these ten cases.

A separate fresh source-data stage retains the genuine wounded NPC17190 at
(84164,90219), damage3, and the controlled PC16086 without any owned combat or
spell-execution declarations. Conversion preserves 3,628 current-art words and
137 canonical null-parent additions, each checked against the effective native
field and its serialized bytes. All original inputs remain unchanged. This
stage has not been loaded or used to heal an NPC; its report explicitly records
`runtimeVerified: false`:
`local-data/workshops/source-salve-17190-attempt2/staging-report.json`.

Its additional light catalog now passes the genuine importer: one controlled
prototype,48 template owners,13 sectors and61 static lights, with nine source
Light ART suppliers and the actual Tile0 artwork. All39 recipe templates use
the exact staged native PRO/facts consumed by the recipe loader. Prototype10113
has a different preserved loose-file alternative; it is recorded as evidence
and does not replace the executed recipe supplier. Source2 remains unchanged.
This is an additional catalog with zero source-instance owners; the future
world composition must merge its genuine GroundSources for NPC17190 and other
source allocations. No spell-execution declaration or loaded-world acceptance
comes from this import. Receipt:
`local-data/research/object-lights-2026-10-19/source-salve-suppliers-attempt3/catalog-import-attempt1`.

Socket15 repeats the late Save (13.419 seconds against the unchanged 12-second
bound); its profile validation also fails before retaining CPU samples. These
failed runs do not grant gameplay, restoration or performance acceptance.
Socket16 records the trace size before rejection: 37,540 nodes and 13,692
samples serialize to 10,175,530 bytes, exceeding the fixed 8 MiB file limit.
No raw CPU sample artifact is retained from that run. The next diagnostic uses
coarser sampling while retaining the existing memory, output and gameplay limits.
Socket17 captures a valid 8 ms diagnostic profile: 10,928 nodes, 1,722 samples
and 2,918,741 bytes. Its Save still exceeds the unchanged bound at 13.552 seconds.
The explicit backward/right-endpoint estimator places full ownership validation
on 72.75% of weighted stacks, including nested source reviews. These inclusive
weights overlap; the trace includes the initial 239 ms Inspector gap and 790 ms
of GC samples. It is diagnostic evidence rather than an exclusive operation
benchmark. The captured bundle and raw sample hashes are joined in
`local-data/test-results/2026-10-19-live-salve/owned-shop-socket-attempt17/frame-summary-attempt1.json`.

The owner inventory view now refreshes when the controlled actor's health,
fatigue or ability to act changes. The notification contains only the existing
epoch and revision; approved Salve targets still come from the server's private
inventory response. The client coalesces refreshes, discards stale replies and
does not send a Use intention while refreshing. Ordinary hit feedback alone
does not block the native owned-use policy; stun, prone state and an active
attack do. Readiness must therefore be checked independently of the displayed
hit animation, including when stun expires before that animation ends.

The idle casting path now advances the original clock without constructing an
actor-effect host when both private cast bindings and goal storage are empty.
It preserves the normal clock/remainder calculation and transaction receipts.
Each transaction phase checks the genuine world/player binding; active casts
and backends without the empty-clock capability retain full actor validation.
Forty focused cases pass across the goal engine, casting controller and genuine
owned backend, including pause, restore, rollback, inert goal cells, lifetime
replacement and rejected asynchronous guards. These results are separate from
the preceding ownership suite below. Production build7 passes all TS7 projects
for 1,282 authored source/declaration files and 2,411 script modules in 65.39
seconds, with peak RSS 1,716,728 KiB. Large source-world responsiveness and live
Salve gameplay remain under verification.

Native Electron potion/storage regression21 passes on build7 in 24.024 seconds,
with no application errors or failed requests, unchanged inputs and clean local
server shutdown. It exercises the existing scripted potions, mixed inventory,
effects, pause and schema49 save/load. It does not exercise Salve150 or explicit
scalar cancellation. Receipt:
`local-data/test-results/2026-10-18-healing-potions/private-potions-native-attempt21-receipt.json`.

Actual-source load13 passes the measured HTTP/socket, owner/observer privacy,
idle scheduler, unchanged 18,819 staged-file and clean teardown gates. Its 27
observed source timer callbacks average 428.22 ms, versus 921.73 ms in failed
load10. These mixed startup/birth/read workloads are diagnostic observations,
not a controlled benchmark or a claim of meeting the 25 ms timer interval.
The accepted load is a prerequisite for the separate Buy/wound/Use and pending
checkpoint gameplay test. Receipt:
`local-data/test-results/2026-10-19-live-salve/owned-shop-load-attempt13-supervisor.json`.

The first gameplay attempt7 opened the real source door and completed movement,
then correctly rejected Talk to the hidden merchant generator template. The
live merchant has a different, generated ID advertised by the public birth and
conversation rosters. That failed test supplies no purchase or Salve witness;
the next attempt follows the ordinary client's Use/approach/Talk flow for the
advertised NPC. No source actor or dialogue declaration is replaced.

Attempt8 verifies that public generated-NPC selection, but the normal approach
reaches an unsupported native AI context: Gaylin's peaceful target proof rejects
the nearby source NPC enrolled in the owned practice AI. The server stops
explicitly before purchase; this is not a Salve witness. The new activity bridge
above implements the selected non-hostility/assistance boundary with current
controller, combat and resource facts. The failed attempt remains historical
evidence until a fresh run exercises that bridge in the actual source world.

The ownership increment passes 373 selected cases across 25 files, including
original stock generation/refresh, Key gifts, potion transfers and the owned
spell backend. One bulk validation now builds private ownership indexes once;
it retains all raw inventory claims and Item-parent backlinks, checks callback
drift, and reads item-specific metadata only on items and inventory holders.
The 19 census cases cover late Item/owner promotion, identity and descriptor
changes, bounded malformed arrays, quarantine reviews and fresh later calls.
Two older event assertions now follow the verified Remove28 old-parent order;
manual server fixtures use genuine resource owners. Receipt:
`local-data/test-results/2026-10-19-live-salve/ownership-census-regressions-attempt6/receipt.json`.

A subsequent TypeScript-only `never` annotation fixes strict control-flow
narrowing and emits byte-identical JavaScript. All 19 census cases pass again.
Production build6 passes all TS7 projects for 1,282 authored source/declaration
files and 2,411 script modules in 64.35 seconds, with peak RSS 2,012,748 KiB.
The original-source gameplay and native Salve checks remain separate below.

The earlier spell-execution baseline passes422 selected cases across29 fresh Node processes,
with all7,960 captured code/JSON inputs unchanged. It covers pre-consumption
guards, per-layer cancellation, source/owned lights, rollback, restored light
state, real-socket authority and schema49 checkpoints, Gold/reference context
composition, actual NPC generation and shutdown after faults. Peak focused RSS
is370,864KiB under the512MiB heap/8MiB young generation/1GiB data limits.
Metadata alone never grants execution. This is component/server verification,
not a native Salve gameplay witness.

The first expanded run caught stale-render rollback; preflight now rejects
before declaring a canonical write started. Another run timed out on old
deferred-load fixtures that released only one of two parallel layer loads.
The corrected cases release both actual loads, verify retirement and a clean
replacement controller, and have finite timeouts. All failed attempts and caps
remain recorded. The expanded source-world run also caught initialization of
equipment before Gold/weight services, a finalization query that required an
already-closed script draft, and a Gold context passed through an unrelated
NPC ownership universe. The fixes retain strict native provenance checks.
NPC test clocks now advance the actual resource/calendar/script owners using
the original8:1 game-time scale. Receipt:
`local-data/test-results/2026-10-19-salve-cleanup/focused-final-attempt1.json`.

Production build4 passes all TS7 projects for1,281 authored source/declaration
files and2,411 compiled script modules in65.00 seconds, with peak
RSS1,760,536KiB. Native potion regression20 passes in23.265 seconds with no
application errors or failed requests, clean server teardown and all1,459
staged suppliers unchanged. It exercises existing potions, storage, effects,
pause and checkpoints; it does not exercise Salve150 or scalar cancellation.

Those earlier baseline checks precede the pending-cast Examine guard and
ownership optimization:
non-null Examine can run scripts or append townmap notes, so it must be rejected
while a cast is pending. Null-target pane clearing stays read-only. Current
source-world transport and genuine Buy/wound/Salve tests are recorded separately;
their failed attempts do not count as gameplay acceptance. Native Salve UI and
Wine comparison remain unfinished.

## Previous live-item integration verification

The composed owned backend tests execute49→1B with genuine source-item,
reference, run, progression, equipment, combat and resource owners. A successful
wounded-self case consumes the Food, applies actual HP healing and publishes
source-backed902 through the class backend. Its self geometry is explicitly
scoped to the native self-range/ray branch. Further cases verify late rollback,
canonical nonzero Backstab rejection and unsupported cleanup rollback.

Script and spell effects now use one authoritative pool with seven slots per actor, shared actor
incarnations, clock and global event order. Explicit slot assignments prevent
async loading or late joins from granting extra slots. Dual-catalog clients
reject cross-lane sequence reuse, mismatched actor rosters/clocks and missing
shared slot assignments. Actual ClientEngine tests exercise the shared renderer
with genuine Manager leases; old single-catalog regressions still pass.

The world clock hook runs after due script callbacks in the same transaction.
Its test checks clock/effect rollback and a successful retry. Outer schema48
checkpoint tests retain save/load and pause behavior; consumed-source restore
requires the exact validated ownership tombstone. Protocol14 remains unchanged.

The final focused run passes188 cases across15 fresh Node processes, plus
nine actual server checkpoint cases (197 distinct selected cases). All focused
processes keep the512MiB heap/8MiB young generation/1GiB data caps; peak focused
RSS is339,840KiB. The complete TS7 production build passes for1,274 authored
source/declaration files and2,411 compiled scripts (2,399 retail plus12 owned).

Native Electron regression19 passes in23.725 seconds with default graphics and
Chromium's sandbox retained: existing source potions, effect playback, mixed
Food/equipment storage, pause and schema48 save/load. It reports no application
errors or failed requests, its server stops cleanly, and all1,459 staged
supplier files remain unchanged. This is a regression witness for existing
potions; it does not establish native Salve UI or Wine parity. No full UI suite
was rerun for this increment.

A fresh sealed Ghidra copy closes two whole cleanup bodies and two PE-matched
CFG windows (448 bytes). All nine original project files and the executable
remain unchanged. A separate audit corrects stale template wording in the
immutable report. These setters prove that scratch0 is a real per-layer slot;
removing a whole paired effect or assuming an empty light would be incorrect.

Receipt: `local-data/test-results/2026-10-19-live-item-spells/verification-attempt1.json`.
Failed fixtures, the test type annotation failure and the sandbox-blocked socket
attempt remain preserved. Corrections use the same memory limits. Default
Salve enablement, cancellation/light mutation and a native Salve UI witness
remain outstanding.

## Previous selected execution verification

The October19 increment adds a selected150 execution coordinator, ordered
admission/ray traversal and original line/projection geometry. Initial Use
range/LOS checks are separate from the queued target predicate. In particular,
the selected queued mask has no range/LOS bit; its LOCATION retry retains the
original object. NULL fails this action mask, while zero component masks take
their separate immediate-success branch. Consumed-source Begin skips the
source-only guard and passes the retained PARENT into Heal's context reads.

Run snapshots now retain all512 cells and opaque historical consumed-item
provenance. Restore reserves fresh process generations and authenticates the
same reference/resource candidates and exact world owner before inspecting
bindings. It does not revive a consumed item or grant historical items a Use
capability. New goal starts capture all five native saved references in the
same ordered reference prefix. Begin/End preserve their separate action and
processing-flag writes, including cancellation before Begin.

Spell902 has a separate transport/catalog/client lane sharing the existing
transactional animation and renderer machinery. Script catalogs cannot admit
it. The server rejects simultaneous script/spell effect pools until their
shared seven-slot allocation policy is implemented. Exact resource-only retail
NPCs now receive public stationary poses, and client effect bindings resolve
full source paths uniquely to basename-indexed Manager allocations. This
grants neither AI nor combat membership. The selected17190 rows start in Stand;
general native idle-animation parity is not claimed.

Source history retains folded SPELL_FLAGS, including own/PRO precedence and
mobile DIF changes, in its content identity. Loaded queries admit the two exact
spell traversal masks3/3801F with their existing acquired-query lifetimes.
Source-only metadata grants no executable actor capability. Current target
facts use canonical staged damage and staged Off state, rather than immutable
source damage or the preceding committed snapshot.

This increment still does not enable the public Salve Use route or move the
world checkpoint to pending-cast schema48. Those require the real initial
world host, remaining Heal context services, idle pump and outer checkpoint
composition. Detached snapshots and tests with controlled mandatory delegates
do not establish retail gameplay. Current-handle-valid goal recovery is
implemented; a reached stale-handle recovery branch rejects explicitly.
The successful controller fixture explicitly opts an owned combat target into
eligible current flags. Its merchant seed has Off and Invulnerable; those retail
source flags are not cleared by this implementation or declared eligible.

New executable evidence lives under
`local-data/research/spell-engine-2026-10-18/`. Admission6 and backstab1 are
strict completed exports. Geometry6 retains its rejected primary report and
finalizer; a separate byte/PE/CFG audit closes the exact guarded eight-way
rotation switch alongside the other five strict regions. Heal-context7 and
target-context7 likewise retain their unclosed optional callback boundaries.
An opaque registered callback has no claimed callee or native UI ABI.

The preceding accepted full build, UI and native baseline follows. New focused
verification is recorded separately and must not be confused with that build.
The final focused pass is380 cases across29 fresh processes, with unchanged
code/input seals and a peak500,832KiB RSS. Its receipt is
`local-data/test-results/2026-10-19-selected-spell/focused-attempt3.json`.
Earlier failed fixture attempts remain preserved. The new controller cases
exercise genuine runtime owners with controlled mandatory leaf services;
they do not claim a working retail Salve command.

The complete production build passes all TS7 projects for1,261 authored files
and2,411 compiled scripts (2,399 retail,12 owned). Native18 passes the existing
potion/storage/effects/pause/schema47 save-load scenario in23.766 seconds on
the default graphics driver, with no application errors or failed requests,
clean server teardown and all1,459 staged supplier files unchanged. The new
code does not claim a new full UI-suite run. Sandbox-blocked build1 and native17
remain preserved; build2 and native18 use the same limits outside that outer
sandbox, retaining Chromium's own sandbox.

The combined receipt is
`local-data/test-results/2026-10-19-selected-spell/verification-attempt1.json`,
SHA256`d66206f7c2f12063046e3b26fea80d4762ee3e5b14f0207e9db8b16140662528`.
It rechecks14,464 byte pins, all script-module source/compiled hashes, the
original executable and all nine unchanged original Ghidra project files.

The canonical-resource and queued-execution increment passes 215 distinct
focused cases across 15 files. They cover transaction rollback, reference
capture, slot reuse, goal scheduling, resource lifetimes, checkpoint restore,
replication and real client startup allocations. The full TS7 production build
passes for 1,241 authored source/declaration files and 2,411 script modules
(2,399 converted retail scripts and 12 owned scripts).

All 154 UI cases and 1,331 assertions pass exactly once across four fresh
processes. Eleven assertions exercise resource display without combat controls,
escaped labels and teardown. Each subset retains the official discovery-floor
rejection; the independent supervisor verifies the complete inventory and zero
test/runtime errors. This is four-process coverage, not a single-process suite
pass. The six development assets are preserved byte-for-byte; the two generated
development HTML files retain only the UI runner's pre/post hashes. The final
production build replaces those generated files before native testing.

The final native Electron potion/storage check passes in 23.659 seconds using
the default graphics driver. Ordinary wounds, existing potion Use, paired
effects, mixed inventory transfers and schema47 save/load agree with canonical
resource readings. It reports no application errors or failed requests, stops
the local server and leaves all 1,459 staged supplier files unchanged. This
exercises existing scripted potions; it does not exercise Healing Salve casting.

Fresh sealed Ghidra copies verify 26 goal/AP functions plus one data region,
and 16 cleanup functions, against the original executable while preserving all
nine original project files. A ten-row probe executes both actual source goal
tables with an owned observation host; it grants no live AP, Begin, recovery or
effect behavior. Partial retail HP healing requiring Resting, retail fatigue
writes, turn-based reactions and complete cast processing remain unsupported.

Evidence is retained under
`local-data/test-results/2026-10-18-item-spell-canonical-resources/`, including
`ui-four-shards-attempt4/receipt.json` and the combined
`verification-attempt1.json`. The native receipt is
`local-data/test-results/2026-10-18-healing-potions/private-potions-native-attempt16-receipt.json`.
The failed native15 startup run is preserved. It exposed an early null-player
read; the fix defers only the joined player's initial allocation check and
validates the latest snapshot before readiness. Nine real startup cases and
the final native rerun verify the correction. All heavy checks run sequentially
with project-local scratch and the established memory limits.

## Previous verification

The resource/queue-model increment passes151 distinct focused cases across14
files (159 executions, including eight intentionally repeated content cases).
It passes the complete TS7 build for1,226 authored source/declaration files and
2,411 compiled script modules. The first build caught nine narrowing errors in
the new arithmetic guards; explicit function declarations corrected them, and
the final tests/build use those corrected files. The failed log is preserved.

Actual-source checks separately verify the selected PC/NPC resource values and
detached healing plans, the typed150 definition from the two complete suppliers,
and the25-file spell-artwork import plus unchanged re-import. The definition
pilot bundles exactly five sealed modules from captured input bytes. These
data checks do not execute a salve or mutate the retail actors.

The fresh native Electron potion/storage regression passes in23.279 seconds
with no application errors or failed requests, clean server shutdown and all
1,459 staged supplier files unchanged. It covers existing scripted potions and
their artwork/inventory/checkpoints, using the final production build. The
preceding UI coverage below is historical; it was not rerun for this increment.

The preceding combined receipt is
`local-data/test-results/2026-10-18-item-spell-foundations/verification-attempt2.json`.
It records the focused tests, final build/native check, source pilots, accepted
Ghidra batches and corrected interpretation of the target-reference helper.

The preceding startup/client increment passed:

| Check                                      | Result                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------- |
| Focused engine, client and converter tests | 118 cases across 10 files                                                         |
| UI tests                                   | All 153 cases, 1,320 assertions, exactly once across four fresh processes         |
| TS7 production build                       | Complete, including 2,399 retail and 12 owned script modules                      |
| Actual merchant-world load                 | 27 stock metadata facets, including two Salves; clean teardown                    |
| Native potion/storage regression           | Existing script potions, mixed Food/equipment storage, pause and checkpoints pass |

The new startup tests use actual server loading with native-null prototype
omissions. They verify canonical component aliases from the first allocation,
working initial and born references, rejection of a later equal-content
prototype replacement, and cleanup after a later terrain admission failure.
The reference and spatial-order tests also retain their negative identity and
startup chronology checks.

The standard single-process UI run did not pass within the selected memory
limit: Glimmer compilation buffers exhausted its data allocation allowance.
The audited four-process run retained the full-suite discovery guard in each
process and independently checked the exact 153-case inventory and union.
It does not claim a successful standard single-process run. No framework,
allocator or memory-limit change was used. The production UI was restored
byte-for-byte before the final rebuild and native check.

The final full build passed after a sandbox `EPERM` prevented a compiler child
process in the preceding attempt. Both logs are retained. The final native
report has no reported runtime errors or failed requests, stops its server,
and rechecks all 1,459 staged supplier files. It covers the four scripted
potions on owned geometry; it does not exercise generic Healing Salve use.

The preceding combined verification receipt is
`local-data/test-results/2026-10-18-item-spell-foundations/verification-attempt1.json`.
It pins code and evidence and rechecks the original executable, all nine
original Ghidra project files and the selected real-shop suppliers.

Private evidence is retained under
`local-data/research/spell-engine-2026-10-18/`. Ghidra opens a fresh full copied
project, with bounded exact PE/CFG windows and pre/post seals on the executable
and all nine original project files. Generated retail catalogs stay private;
reader code, SDK work and independently authored fixtures are redistributable.
