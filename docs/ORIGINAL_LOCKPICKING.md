# Original lockpicking rules and Source PC skill facts

The skill14 numeric execution path is implemented in
`OriginalLockpickSkill.ts`. The Source PC now has a read-only technical2 skill
reader backed by its genuine world, native catalog, effect64 profile and current
character-point ledger. This supplies a required input to original item use.

Targeted retail item use is still unavailable. The PC owns its common Goal40
allocation, approach, canonical tool-parent checks and rejected-task retirement.
An internal NULL-tool skill14 slice now joins real object capture, Portal
lighting, saved RNG, Fate queries and lock changes. It verifies successful
locking, ordinary failed attempts, task retirement and fresh completed-state
restoration. NPC theft enumeration, perception and CatchingThief scripts are
integrated; an attached owned script can veto the response. One real retail
guard now also runs the default notification, records the thief, enters fight
mode and turns toward the PC. Automatic retaliation from that focus,
failed-theft reaction/warning writes, non-NULL tools, other actor roles and
pending-task restoration remain unfinished. Normal targeting and the existing
Source goal40 checkpoint rejection stay in place.

## Recovered skill behavior

The supplied executable's7160 skill14 branch and8430/81A0/82E0 helpers establish
the following order:

1. Refuse execution in the original read-only multiplayer mode before skill
   queries or RNG. Otherwise read technical chance and training, then read both
   again inside the modifier helper.
2. Capture the target location. Apply reached lighting, vision, impairment,
   tool and lock-difficulty terms. Expert/master lockpick training bypasses
   lighting. Master training halves a positive lock DC; negative DC is retained.
3. Add the context adjustment again to the modifier result. Consume a success
   roll and a second critical roll even when forced success is set.
4. Fold Special3 or Special5 effects into the critical threshold. A damaged
   tool changes the failure threshold. PC Fate choice10 can override both
   success and critical status after those rolls and effects.
5. Capture user and target object identities, then read current lock state.
   Success on an unlocked target requests Locked=1. Success on a locked target
   requests Locked=0. Critical failure on a locked target requests Jammed=1.
   The original NeverLocked/Busted precedence still controls the resulting
   locked predicate. An ordinary failed
   roll remains a processed action and retains its permitted RNG and effects.
6. For a locked target, run the original witness notification on both success
   and failure. Follow the original local/PC-led callback selection and, when
   reached, result packet kind59/size40. Finally write success/critical context
   flags. The packet projection retains only initialized fields; its host owns
   any actual legacy encoding and delivery.

Only initialized428E10 item-use context flags are admitted by this kernel.
Reached weapon-specific modifiers fault explicitly until their separate
weapon/stat/aptitude services are supplied. Generic lockpick tool and NULL-item
numeric paths are covered; this is not proof of a Source tool's ownership.
Provider faults poison the operation, including a guard trying to swallow or
replay one. Authoritative transactions own rollback; the kernel supplies no
independent state or scheduler.

The [current lock owner](ORIGINAL_OBJECT_LOCKS.md) already preserves the native
one-hour unlock and one-day jam timers. Future skill adapters must use that
same world owner and transaction, rather than changing inherited flags.

## Source PC ranks, training and chance

`AuthorityOriginalSpellHealModifiers` extends its existing private PC skill
owner with `readAuthorityOriginalSourcePcLockpick`. The World exposes
`readAuthorityOriginalSourcePcLockpickSkill`, checking its actual controlled PC
and live Reference before and after the read. It does not borrow the selected
NPC's Native pair or create a common task.

| Input                          | Defining owner                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Invested points                | Current canonical CharacterSkills slot14, when that ledger is installed; otherwise the actual Source technical2 cell |
| Training and other packed bits | Immutable Source CRITTER_TECH_SKILL_IDX slot2; no new technical-training writer is invented                          |
| Dexterity and Intelligence     | Current Source-bound authoritative primary stats                                                                     |
| Effects                        | Existing reviewed Human/effect64 PC profile, whose effect row is empty                                               |
| Reference and lifetime         | Actual World/Manager/ScriptEngine/Reference tuple and the modifier owner's allocation lease                          |

Native6680 masks rank with3F.6580 multiplies it by4;65E0 applies the effect
fold, clamps to0..20, then applies the governing-stat cap. Table5B6F34 selects
Dexterity1 for technical2.69F0 uses six times that effective level, adds10 for
extraordinary Intelligence, applies difficulty only to the actual legacy local
PC, and finally caps technical2 chance at95. The skill flag row is984.

The Source reader retains the module difficulty as data. It supplies the
unscaled chance because that owner cannot grant a legacy local-PC identity.
The existing headless World explicitly has no such handle. A controlled
session character is a separate identity and must not silently acquire it.

Missing Source array cells use the verified native zero-fill behavior.
Canonical rank purchases do not overwrite training or high bits. The twelve
basic-skill Campaign save/train layout is unchanged. Reads reject foreign
owners, actors, drafts, retired allocations, provider reentry, disposal and
stat-prefix changes. These facts are read results, not retained execution
capabilities; an action must obtain fresh inputs inside its own transaction.

## Verification

75 selected tests pass with zero skips, including 22 new cases. Strict TS7
checks the engine and both new/modified test files; declarations and the
production engine build pass. Tests cover roll and callback order, lighting
and training modifiers, signed adjustment arithmetic, tool damage, Fate,
lock/unlock/jam outcomes, failed-result semantics, malformed providers and
rollback with a real ScriptEngine, RNG and owned lock participant.

The actual 3,420-entity scene passes 33 checks and eight exact public checkpoint
roundtrips across 21 bounded views, plus fresh-server restoration. Its additional
CharacterSkills declaration is checked by the real loader against all16 native
rank cells and STAT_TECH_POINTS; all 28,823 preexisting data files are byte
identical to the previous accepted world. A public unpaused purchase changes
the actual PC's rank 0 to 1, effective level 0 to 4 and chance 0 to 24 without
consuming RNG. Governing Dexterity denies a second rank. Save/load and a fresh
host restore both character state and native skill facts. Source Door/Container
lock, timer and SCR88 regressions remain covered. Diagnostics are empty and
teardown is clean.

Current receipts are `2026-11-07-source-item-use3328-kernel.json`,
`2026-11-07-source-item-use3331-qa.json` and
`2026-11-07-source-item-use3336-native*` in `local-data/test-results/`.
Private Ghidra evidence is in
`local-data/research/2026-11-07-source-item-use/attempt1` through `attempt3`,
alongside the earlier item-use exports. The new seven explicit roots and table
anchors are byte-matched to the supplied executable; original inputs remain
unchanged. Source facts and progression are witnessed; Source skill14 execution,
normal item targeting, Wine/rendered parity and broad campaign behavior are
not yet accepted.

The retained3330 failure is a test-only CTS generic-arrow syntax error.
The3334/3335 original-scene attempts hit correctly enforced map-epoch and pause
guards in the harness.3336 uses the actual current epoch and resume/pause
services; no runtime overrides or relaxed command policy were introduced.

## Next integration

The440E0/443EB0 capture, reached light/color, lock and Fate adapters now run in
the same PC draft. Connect Source fight focus to the Native AI decision loop,
complete failed-theft reaction/warning writers, additional follower/witness
responses and Generic tool HP/bonus. The4AEE50 gates and one real guard's
default4A9650 notification now run in the real scene. Reached operations
without their defining owners still fail explicitly.
Other actors, reached combat post-action fidget
construction and pending-task restoration still need their defining owners.
Only expose Source40 through normal player targeting after those required
paths and active-task restoration are accepted.

Container frame1 closing and Window/off-map artwork still need their defining
writers. Do not silently skip their motion offsets, render flags or redraw.

State405 verifies the real foreign-parent rejection and completed PC task,
23-view rollback and fresh saved-pose restoration. It also verifies an actual
carried operand reaching the still-missing object-capture adapter.4352C0's
tool offset was corrected from18/1C to20/24 after a fresh byte-matched export.
See [the current item-use evidence](ORIGINAL_ITEM_USE.md#correct-tool-operand-ownership-and-completed-task-lifetime-state405).
This was the state405 boundary; the state406 integration below supersedes the
object-capture and positive-effect gap for its bounded NULL-tool slice.

## NULL-tool world integration (state406)

The real PC callback now makes six native captures and uses the original
two-roll skill kernel with authentic character facts, special effects, Fate,
calendar and lock owners. Portal illumination uses4DC210's orientation-based
adjoining half-tile; it does not substitute the object's center. Color-only
cache updates share the published Reference population and remain atomic with
the callback's captures and lock state.

The original3,420-entity scene witnesses a successful lock toggle with
adjustment-1000 (rolls33/40, result1), plus exact23-view discard, fault and
applied-undo recovery. This deliberately adjusted test verifies the success
branch, not an untrained PC's ordinary success rate. The completed action saves
after a real authoritative frame and restores all23 views in a fresh process.
An adjustment0 attempt then fails with rolls95/68, returns processed result1
and retires normally using restored cached lighting. A locked-target attempt
reaches notifyNPC6569 and fails explicitly at the unimplemented witness owner;
its unlock/timer, RNG and capture changes all roll back. Successful unlocking
with witnesses and usable Generic lockpick tools remain unaccepted.

See [the full state406 evidence and remaining scope](ORIGINAL_ITEM_USE.md#pc-capture-skill-effects-and-portal-lighting-state406).

## Theft integration (state407)

The real PC skill callback now enumerates nearby NPCs, reads current life and
perception, and invokes CatchingThief slot11. An owned editable TS veto completes
a witnessed unlock transaction with typed shared state and a private message.
The unchanged retail guard has no CatchingThief attachment, defaults to1 and
reaches the still-missing4A9650 attack response; its action rolls back. Failed
theft reaction/warning owners and usable Generic tools also remain unfinished.
See [current scope and evidence](ORIGINAL_ITEM_USE.md#theft-witnesses-and-attached-typescript-state407).

## Default guard response (state408)

The verified guard's default4A9650 notification now queues Native53, records
last-attacker/hostility memory, enters fight mode and sets PC combat focus.
Discard, applied undo, real turning frames, save and fresh restore pass.
The reached hostility-first reaction query returns0 as in the executable;
failed-theft reaction mutation still needs a separate owner. Four seconds of
idle simulation preserve the focus but produce no attack: connect Source
fight focus to the existing Native AI decision loop next. Generic tools,
other witness roles and active-PC40 restoration also remain unfinished.
See [current scope and evidence](ORIGINAL_ITEM_USE.md#default-retail-guard-response-state408).
