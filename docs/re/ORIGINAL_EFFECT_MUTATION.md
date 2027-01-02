# Original critter effects and technical expertise

The server script SDK now dispatches SCR77 `addEffect` and SCR78 `removeEffect`
through a synchronous, transactional `critterEffects` host. Modders can use:

```ts
ctx.game.addEffect(ctx.triggerer, effectId, cause)
ctx.game.removeEffect(ctx.triggerer, effectId)
const chemistry = ctx.game.technicalExpertise(ctx.triggerer, 1)
ctx.game.callAttachedScript(ctx.attachee!, 21, 6, ctx.triggerer)
```

These APIs require a world adapter. AuthorityServer installs a native
expertise-effect coordinator when the module declares
`rules/OriginalExpertiseEffects.json`. It authenticates the actual Source PC,
world, resources, inventory and references before reading original suppliers.
Immutable Source effect seeds remain unchanged. Declaration version1 admits
the eight retail technical-manual effects, IDs168..175, each exactly +1
to its original discipline. Version2 additionally admits the exact maximum-HP
and maximum-fatigue rule318 on enrolled Source critters. See
[maximum-resource effects](ORIGINAL_RESOURCE_EFFECTS.md) for its genuine setters,
recovery queues and death provenance. Other effect families fault rather than becoming
inert saved entries. Missing capabilities retain the script ID, row and
operation in their diagnostic.

World81 / resource schema2 save each admitted Source actor's complete ordered
E4/E5 list in `resources.actors[].effects`. `AuthorityResources` is the sole
mutable owner of effects, HP/fatigue damage, life and transaction candidates.
Owned combat rows use `effects:null`; they cannot acquire a native list.
Original PRO/MOB rows and parsed rules remain immutable construction evidence.
The currently admitted source prefix cannot be edited or removed, and only the
enrolled Source PC can append/remove verified manual168..175 rows. Manual rules
have no primary-stat, skill, resistance or maximum-resource changes.

`AuthorityOriginalExpertiseEffects` provides the script API, expertise fold and
native inventory-speed notification. It has no independent effect journal or
commit participant for normal mutations. Native effect counts read the complete
canonical list once, including source entries with empty rules, without adding
a second runtime count. Detached snapshots/reads cannot mutate that list.

The `originalExpertiseEffects` checkpoint section retains source/rule identities
and a manual-only projection. Restore must match it exactly to the genuine
prepared resource candidate, including causes and order. Its participant writes
no effects. Resource commit/undo owns all current rows. Sparse arrays, accessors,
changed source prefixes, unsupported effect families and mismatched projections
are refused before publication. Old checkpoints are rejected; no migration is
provided. Current protocol/rules are47/159; Native21 carries causal death/maxima
data and item-birth3 is unchanged.

## Installation and removal

[OriginalEffectMutation](../@openarcanum/agate/src/shared/character/OriginalEffectMutation.ts)
implements the single-authority body of native `004E9F70`, `004EA100` and
`004EA520`. The world adapter must own authority/network gates and stage all
ports in one actual ScriptEngine draft. The original multiplayer packet56
is not reused as a new client mutation capability.

Installation appends an effect ID to fieldE4 and its cause to fieldE5. Repeated
IDs remain separate, ordered entries. Removal scans IDs from index0, removes
the first matching ID regardless of cause, shifts both arrays together and
truncates both. The supported adapter domain requires matched dense arrays;
corrupt sparse/native arrays are not emulated. Removal traversal is bounded
to4096 entries including immutable Source entries; append and restore enforce
the same total-list bound. This is an engine limit, not an original format
constant. The synchronous removal scan takes one detached list snapshot, then
the defining resource owner rechecks the selected slot before mutation.

For an actual PC15/NPC16 mutation the native read/write order is:

1. Read effective Strength, carry state, maximum HP and maximum fatigue.
2. Append/remove the pair.
3. Read Strength again; if changed, refresh carry using the captured state.
4. Read maximum HP; if changed, add the signed maximum delta to HP damage
   through the real setter.
5. Do the corresponding maximum-fatigue/damage setter sequence.
6. Notify native436FA0 inventory speed maintenance.

Max-delta arithmetic wraps as signed32. Even a missing removal or an empty
effect list reaches436FA0. This is not the larger466D60 inventory/UI tail.
Noncritters return before resource reads. Native NPC/noncritter TYPE checks
read TYPE twice; removal repeats its TYPE guard after locating a matching ID.
Ports reject asynchronous/noninteger readings and nonvoid writes.

SCR77/78 create the full selected-object producer before evaluating their
numeric operands once. The runtime snapshots identities and preserves target
order and duplicates. An empty quantified set still evaluates the numbers,
but invokes no effect host. A scalar NULL is forwarded to the host for its
own native admission. Compound selectors13/14 remain unsupported because
their nullable tail is not yet represented by the current producer. A later
target failure or a caught operation fault invalidates the entire draft.

SCR81 `callScriptEx` now reads the current physical attachment and calls its
requested entry line in the same draft. It evaluates FIRST attachee, numeric
point, numeric entry and FIRST triggerer in that order (`0044B170`), then uses
the ordinary copied-header execution path (`00441980`). Nested calls have fresh
locals and a NULL extra object. Saved counters and same-draft replacements or
removals are retained; a removed attachment never falls back to its template.
The callee's RunDefault/SkipDefault result does not replace the caller's result.
An attested empty slot is a no-op; missing physical proof is a fault. Use1,
Trap targets, unknown object types, NULL attachees and negative entry lines
remain unsupported rather than bypassing their native dispatch requirements.

## Expertise

[OriginalTechnicalExpertise](../@openarcanum/agate/src/shared/character/OriginalTechnicalExpertise.ts)
implements native `004B00B0` and its category4 fold. It reads learned degree
first (`004AFE60`: fieldDF, index17+discipline), then current effective
Intelligence. Degree is reduced until its Intelligence requirement is met.

| Learned degree                 |   0 |   1 |   2 |   3 |   4 |   5 |   6 |   7 |
| ------------------------------ | --: | --: | --: | --: | --: | --: | --: | --: |
| Base expertise,005B5144        |   0 |  10 |  20 |  35 |  50 |  65 |  80 | 100 |
| Required Intelligence,005B5164 |   0 |   5 |   8 |  11 |  13 |  15 |  17 |  19 |

The ordered category4 effect fold runs with `ignoreInnate=false`, preserving
the existing native arithmetic. It has no additional0..100 result clamp.
Discipline IDs are anatomical0, chemistry1, electrical2, explosives3,
gunsmithing4, mechanical5, smithing6 and therapeutics7. This helper does not
grant a degree-purchase or an effective-stat capability.

## Recovered manual attachments

All eight original Generic prototypes have Use1, Insert21 and Remove28
attachments. Their counters are `[0,effectId,1,4]`, overriding the shared SCR
template. Insert30017 reads current Intelligence4 into counter0, then adds
that many copies of its expertise effect with cause5. Remove30018 calls the
same item's Insert21 at entry6 and uses its saved counter0. Changing current
Intelligence after insertion must not change how many copies are removed.

| Serialized prototype | Basic prototype | Effect | Discipline   | Use script |
| -------------------: | --------------: | -----: | ------------ | ---------: |
|                15208 |           15188 |    169 | Chemistry    |       2914 |
|                15209 |           15189 |    171 | Explosives   |       2916 |
|                15210 |           15190 |    168 | Anatomical   |       2913 |
|                15211 |           15191 |    170 | Electrical   |       2915 |
|                15212 |           15192 |    175 | Therapeutics |       2920 |
|                15213 |           15193 |    173 | Mechanical   |       2918 |
|                15214 |           15194 |    174 | Smithing     |       2919 |
|                15215 |           15195 |    172 | Gunsmithing  |       2917 |

The manual effects are +1 expertise only. This does not justify skipping native
maintenance or treating arbitrary stat/skill/resistance/special effects as
inert saved entries. Original assets, effect text and converted scripts remain
private. Redistributable tests use owned port fixtures.

## Retail world integration

Held original Generic manuals expose an owner-only Read action. Their original
Use hooks2913..2920 deliver the book through private script presentation; the
Use ACK carries no document. RunDefault retains the original Generic-flags0
no-op, and SkipDefault still permits committed script presentation. No client
can directly append effects or change expertise.

Original Insert30017 and Remove30018 run in the inventory transaction, including
the native436FA0 speed notification. The carry adapter reads actual inventory
weight and Strength-derived capacity, matching45F790 without acquiring unrelated
animation-art readers. A genuine idle PC motion owner is admitted; active PC
motion still needs its own native436F30 payload writer and is refused.

Dropping a manual removes the count saved on insertion. Insertion into a native
noncritter container reads Intelligence0 and grants no effects. Two chemistry
manuals inserted at Intelligence8 and9 therefore give17 expertise; removing
the first leaves9. Learned degrees come from the immutable Source PC fieldDF
seeds and use current effective Intelligence. Degree purchases are a later
feature, not an implied writer for those seeds.

The private inventory shows all eight expertise values. Save/load includes the
effect IDs, signed causes, duplicates and ordering, plus source and rule hashes.
Rewinding a committed item birth retains its retired reference as inactive,
unlinked history so stale handles cannot acquire a new lifetime.
Replaying a junk-pile birth after rewind reads activation from the current
transaction; an inactive retained source witness must not veto that genuine
reactivation before publication.

## Evidence and remaining integration

Private primary exports and hashes are retained under
`local-data/research/2026-11-14-native-manual-effects/attempt1/`, `attempt3/`
and `attempt4/`.
Attempt2 was rejected for incompatible function ownership at4B0FD0 and remains
retained; it is not accepted evidence. The eight PRO attachments and full MES
are separate supplier inputs. Research is executable-backed static evidence,
not a Wine comparison or a real-scene acceptance claim.

The opt-in `authority-source-technical-manuals.test.cts` uses actual Source PC16086,
original PRO/ART bytes, original scripts, public pickup/drop/Use commands and
world checkpoints. It covers all eight manuals, transactional faults, stacking
across an Intelligence purchase, saved insertion counters and fresh-server
restore. These original inputs stay local and are separate from owned fixtures.

`authority-source-canonical-effects.test.cts` additionally uses an owned script
in that genuine Source world to verify canonical counts, duplicate causes,
first-match and missing removal, unsupported/late-fault rollback, committed undo,
checkpoint projection checks and fresh-server continuation. Run each named
scenario in a separate process at the existing512MiB heap limit. The initial
combined diagnostic retained multiple22MB checkpoint graphs and reached that
cap; its failed receipts remain evidence, not a pass. Checkpoint comparisons
now keep a serialized baseline and detached section hashes, and each invalid
checkpoint case runs independently. Private results use prefix
`2026-11-14-critter-effects-` under `local-data/test-results/`.

The [technical-discipline profile](../TECHNICAL_DISCIPLINES.md) now supplies current
learned degrees through the shared progression ledger and CP purchases.
The manual profile does not recover placed manual MOBs, implement NPC manual
effects, support active PC speed payload changes or apply
other stat/skill/resistance effects. Wine comparison and broader combat,
campaign and multiplayer acceptance remain open.

Invigorator's category5 effect318 is decoded but still refused by this live
coordinator. Its real HP/fatigue setters, shared duration/run owner, expiry and
forward/reverse presentation are separate remaining gates. See
[timed item spells](ORIGINAL_TIMED_ITEM_SPELLS.md).
