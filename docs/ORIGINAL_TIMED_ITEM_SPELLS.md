# Timed original item spells

Invigorator is original Food basic10114 / serialized10134. Its native spell
slots are `[189,10000,10000,10000,10000]` and its spell mana store is1.
Crafting and selected original-data Use work through the authoritative server.
Use currently covers the genuine Source PC16086/William17190 pair with explicit
item-spell2/FX2 content; general targets and combat integration remain open.

## Recovered Invigorator program

The checked `OriginalItemSpell189` reader retains the complete SpellList and
MagicTech supplier hashes, action masks, source rows and six ordered components:

| Row   | Action | Operation                                   |
| ----- | ------ | ------------------------------------------- |
| 12455 | Begin  | Add25 separate copies of effect318, cause6  |
| 12456 | Begin  | Heal25 HP, native damage type0              |
| 12457 | Begin  | Heal25 fatigue, native damage type4         |
| 12458 | Begin  | Play EyeCandy component2 forward            |
| 12459 | End    | Remove25 first-matching copies of effect318 |
| 12460 | End    | Play EyeCandy component2 in reverse         |

The separate original `effect.mes` row318 is `maxhps +1, maxfatigue +1`.
Native `00451F20` invokes the ordinary effect installation/removal operation
once per count. It does not install a single scaled entry. Existing
[effect mutation](ORIGINAL_EFFECT_MUTATION.md) also adjusts resource damage by
the signed maximum delta on each operation. Raising maximum HP therefore does
not itself heal current HP; the following Heal components are separate.

`Dmg_Magic` is the fifth damage keyword, numeric4. In the Heal dispatcher
`004521A0` it selects fatigue recovery. End EyeCandy is Add with reverse flag1,
not an overlay Remove operation. Component2 has runtime ID1136 and MES row1892.

The definition's `Item_Used` mask is0x3000. Effect Begin/End and End EyeCandy
have component trigger0; native `004510F0` treats that as unconditional.
`Count:25` populates both the component AoE count and Effect repeat count.
These two fields must remain separate even though the selected values agree.

The global Object selector remains in all five action masks. Begin adds the
critter, not-dead and not-mechanical selectors, producing low/high words
`80000044/00002004`. Other actions retain `00000004/00002000`, including the
implicit no-invulnerable bit. Begin has no Damaged predicate: the buff can be
eligible at full HP. Current actor, reflection, visibility and other admission
checks still belong to the live world.

## Duration and run lifetime

The raw duration is `(60 @ -1)`, with no maintenance, no stat-dependent term and
no trigger-count override. `00453FA0` constructs60000 milliseconds and applies
the native x8 game-time scale, producing480000 game milliseconds. The duration
helper preserves DWORD wraparound. `00455250` has a signed-overflow quirk: it
only shortens a duration when the computed absolute aptitude difference is
negative. Ordinary differences do not shorten it. The modeled overflow branch
also retains unsigned division and its division-by-zero fault.

With a zero trigger counter, the native run is marked End and unresistable
**before** scheduling event type5, mode1. It remains allocated and active while
waiting. `004548D0` finds an existing type5 event for the run before adding a
new one using the current type5 game clock. The run's native+148 field receives
the successfully queued **deadline output**, not a supplied base timestamp.
`0045B880 -> 0045BA30 -> 0045B8C0` establishes this direction; type5's clock
selector is1 (game time). `00459430/00459490` dispatch the
saved run; they only change Begin to Maintain when its current action is still
Begin. Positive trigger counters instead decrement while retaining the action.

`No_Stack:1` searches active slots in order (`00453410`), including an active
run already marked End while waiting for its timer. A consumed item's source
may be detached while the parent, target, run and pending expiry remain valid.
Removing the item must not retire the timed buff.

The453410 search is now implemented in the actual run owner, with a pure native
kernel and transaction-fenced Reference observations. It preserves slot order,
exclusion, active End runs and the null-target parent fallback. This is a
search operation. The189 component coordinator now implements the Begin policy
over authenticated host ports. The real run owner produces and saves its
type5 lifetime; the later public-use slice joins casting, components and expiry.
See [NoStack search](ORIGINAL_SPELL_NO_STACK.md).

A processed Begin rejected by NoStack reaches `004571E0`, which queues ordinary
type5 mode2 after1000 game milliseconds. This does not use the duration helper's
deduplication or write native+148. `00457110` selects the empty EndCallback
action4, then final action2 and retirement. It must not execute the rejected
run's End components and remove the earlier buff. Mode2 events and a duration
event can coexist; cancellation removes every type5 event for that run.

## Implementation and remaining live gates

The data reader, `OriginalSpellDuration` arithmetic and executable
`OriginalSpell189Runtime` component coordinator are implemented and checked with
TS7. Explicit content version2 binds both complete150/189 definitions; version1
retains its identity and never implicitly enables189. The original-data server
loads version2 and preserves its world through undo, checkpoint restore and
teardown. This content gate creates no cast or timed run.

Owned runtime tests cover admission at full health, ordered Begin/End components,
NoStack rejection, empty targets, late faults and disposal. Deadline arithmetic
uses the actual game-clock input with native DWORD/day boundaries, including an
independent BigInt comparison. None of these helpers grant actor, run or timer
authority. See [Invigorator runtime](ORIGINAL_INVIGORATOR_RUNTIME.md).

The selected public item-use interface now exposes both Salve and Invigorator.
Full-health eligibility is specific to189. Actual49/1B casting, retained
Begin/End, resource changes, NoStack and expiry work with explicit FX content2.
Remaining integration and qualification require:

- General self/other targets, Source item approach, combat cancellation and
  effect cleanup on death. Selected repeat consumption preserves the active buff.
- Native Goal46 common-slot dispatch, audio and animation-clock qualification.
  Current forward/reverse playback uses the existing normalized Source overlay
  clock. The actual type5 game-clock expiry is integrated.
- Native presentation verification and broader target, combat and movement coverage.

Atomic effects/resource/run/timer restoration, pause, teardown, committed undo
and late-fault rollback pass in the private retained-runtime scenarios.
Compatibility with older checkpoints is not a goal.

The ownership foundation is now in place for the admitted effects:
resource schema2 owns the complete current E4/E5 list alongside damage, with
manual expertise exposed through a coordinator and checked save projection.
Declaration version1 retains manual168..175 mutations. Explicit version2 also
admits the exact318 maximum-resource rule through the real resource owner and
native recovery queues. Current maxima and damage commit and restore together,
including causal death data. See [effect ownership](ORIGINAL_EFFECT_MUTATION.md)
and [maximum-resource effects](ORIGINAL_RESOURCE_EFFECTS.md).

Original-source conscious HP/fatigue healing now uses the same resource owner
and native recovery queues. Partial NPC HP healing uses its actual enrolled
coordinator; fatigue healing retains native signed subtraction, notification
order and pending-event behavior. The private queue claim lasts only for the
real setter's current actor/draft. Unconscious/wake transitions remain gated.
See [native healing](ORIGINAL_NATIVE_HEALING.md). These operations alone did not
enable public189 Use. The subsequent
[playback/expiry](ORIGINAL_INVIGORATOR_EXPIRY.md) integration now joins complete
retained Begin/End, applied-buff NoStack, real type5 expiry and forward/reverse
words over the existing normalized Source overlay clock. Native item-use
admission/Goals and public Use are now joined in the
[selected item-use slice](ORIGINAL_INVIGORATOR_USE.md); presentation qualification
remains separate.

Private primary evidence is under
`local-data/research/2026-11-14-invigorator/attempt1` and `attempt3`: fifteen
whole functions are byte-checked against the installed executable. The earlier
complete `00458060` parser export and its exact23-entry switch-table proof were
revalidated. Attempt2's stricter exporter refused that indirect jump without
such a proof; its diagnostic is retained. No exporter guard was relaxed.
Data and test receipts use prefix `2026-11-14-invigorator-` in
`local-data/test-results/`. Those initial receipts are static/data/kernel results.
Later selected public-use verification is documented separately and establishes
no Wine parity or full-campaign acceptance.

The subsequent [retained lifetime](ORIGINAL_RETAINED_SPELL_LIFETIME.md) integration
uses the real birth, Resource, Calendar, Reference, run and private queue owners.
It also corrects the earlier cached-aptitude requirement:455250 reads live stats.
The producer/persistence evidence remains distinct from Use and expiry.

The selected [mode2 dispatch](ORIGINAL_SPELL_TIMER_DISPATCH.md) now completes
the actual Source189 NoStack rejection through empty EndCallback4. Duplicate
interrupt requests, pause, committed undo, late faults and fresh-server replay
are witnessed while the older duration remains intact. Mode1 expiry and applied
components pass in the later v7 scenario; the v8 public-use slice adds genuine
casting and full-health item-specific projection.

The subsequent `2026-11-14-timed-run-lifetime/attempt1` exports seven additional
whole functions for enqueue output and interrupted-run selection. All fourteen
selected lifetime/NoStack roots were byte-checked against the installed PE and
every ASM instruction. Current receipts use `2026-11-14-timed-run-`. The original
executable, Ghidra project and earlier private fixtures remain unchanged.
