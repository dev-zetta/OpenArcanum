# Original campaign state

The server now has an opt-in original campaign ledger for story progress,
personal and module quests, rumors, revealed areas, packed basic-skill
training and the original newspaper queue. Dialogue and editable TypeScript use the same transaction and saved
state. This is a campaign foundation; the original campaign is not yet playable.

`rules/OriginalCampaign.json` declares the reviewed source profile, fixed
difficulty, calendar identity, social module and hashed MES inputs. Intake
requires the original neutral Human PC, its twelve explicit skill cells, empty
personal quest/rumor allocations, background 0 and the reviewed effect 64.
It does not fabricate missing source cells or accept a matching-looking calendar.
Source tables and converted retail dialogue remain private local content.

The descriptor binds `rules/gamequest.mes`, `rules/xp_quest.mes`,
`mes/gamearea.mes`, `mes/storystate.mes` and the five original rumor logbooks.
Definitions cover all 1,000 module quest slots. Missing quest definitions use
the executable's tier-1/alignment-0 initialization; a missing XP-table entry
gives zero XP. Those are verified original rules, not generic parser defaults.
The runtime PC identity is `0`; its source prototype remains `16086.json`.

## State and transactions

| State           | Original behavior retained                                                                                                                                                                                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Story           | Starts at 0. A setter only increases it; signed negative requests are no-ops.                                                                                                                                                                                                          |
| Module quests   | Every slot starts at 2. Terminal overrides are shared by the world.                                                                                                                                                                                                                    |
| Personal quests | Missing sparse records read as 0. Each saved record retains DateTime, state and the fourth DWORD.                                                                                                                                                                                      |
| Rewards         | Requested state 4 awards XP before module state can coerce the personal result to 5 or 6. A separate receipt prevents repeated or forged awards.                                                                                                                                       |
| Quest giver     | Accepted state 2 raises reaction to at least 41; a personal state-4 completion requests +10 reaction.                                                                                                                                                                                  |
| Rumors          | Personal knowledge is a nonzero native timestamp. Relearning a known rumor preserves its timestamp.                                                                                                                                                                                    |
| Areas           | Revealing an area sets bit 0 and preserves the remaining source bits.                                                                                                                                                                                                                  |
| Training        | Basic skills 0–11 retain their packed words; only bits 6–7 change. Promotions are sequential and require effective skill 1, 9 or 18. Lower/equal writes still check the corresponding threshold.                                                                                       |
| Newspapers      | SCR85 shares a 25-cell queue with editable TS. Priority insertion, full-capacity replacement and duplicate scans across unused tail cells follow the executable. All cells persist; a saved world event publishes daily with native story history and source-derived generic editions. |

XP, progression history, reaction, campaign records, script RNG and private
notifications commit together. A later unsupported operation or host failure
rolls them back. Nested invocations read the staged state. Independent worlds
have separate ledgers. Prepared writes reject stale state and superseded restores.
Scheduled handlers project DateTime from the current draft's game clock, before
the authority commits its calendar tick; they do not stamp the previous tick.

Effective ordinary basic skills mask the low six point bits, multiply by four,
clamp to 20 and apply the source governing-stat cap. Training bits are not points.
XP difficulty applies before effect modifiers: easy adds half, normal preserves
the amount, and hard subtracts one quarter, with integer truncation. The live
source profile currently fixes normal difficulty and one controlled PC.

The initial campaign delivery used checkpoint schema **26**, rules
**calendar-social-campaign-v32**, saving the
opted-in ledger alongside the original calendar and social state. Validation
checks source identity, personal/module agreement, reward history, timestamp
ordering and supported skill/alignment state before applying any world changes.
Old schemas reject; development save migrations are not maintained. That
delivery retained protocol7 because campaign records are private server state.
Current schema75/rules146/protocol40 include the nested campaign version2
newspaper image, source-bound standalone XP/Fate history and opted-in actor standpoints; see
[newspaper queue and verification limits](ORIGINAL_NEWSPAPERS.md),
[campaign scripting foundations](ORIGINAL_CAMPAIGN_SCRIPTING.md) and
[actor scripting](ORIGINAL_ACTOR_SCRIPTING.md).

## Editable TypeScript

Server scripts can use the following named APIs. Every character target is a
registered PC; `questState(null, id)` explicitly reads module state.

```ts
const pc = ctx.playerObject;
if (!pc) return flow.runDefault();

ctx.game.advanceStory(4);
ctx.game.advanceQuest(pc, 1160, 1);

if (ctx.game.questState(pc, 1160) === 1) {
  ctx.game.learnRumor(pc, 2170);
  ctx.game.revealArea(pc, 6);
}
```

`storyState`, `knowsRumor`, `areaKnown`, `skillTraining` and `train` also read or
stage the current draft. Original SCR story operations 42/43 are connected.
Other SCR campaign opcodes remain explicit unsupported operations until their
operand and selector behavior is verified. Client scripts cannot mutate this state.

Original dialogue binds quest/story/skill/money gates and quest, story, rumor,
area and training effects to explicit facts. Expert-training admission preserves
its skill and apprentice refusals, acknowledgement and source continuations.
The complete unchanged Gaylin DLG compiles all **191 rows**, including blank
NPC continuations and the original B/T/H/C targets. Compilation coverage is
separate from operation support and witnessed gameplay.

## Remaining work

The source neutral PC starts with zero invested basic-skill points; an explicit
source-matching profile now enables idle CP purchases and original dialogue
skill gates. Quest alignment rewards and their direct-follower flags are implemented below.
The [native leader-warning primitive](ORIGINAL_FOLLOWER_LOYALTY.md) can now consume
those markers in the current transaction. Automatic scheduling by broader original NPC
AI, Educator propagation, death-dependent reward policy and multiplayer XP
sharing need further implementation. Unsupported branches fault rather than granting a
neutral result. The host rejects saves that invent those unsupported changes.

The full Gaylin target is still withheld. [Generated training/healing/story
service pages](ORIGINAL_DIALOGUE_SERVICES.md), saved approved identification,
explicit NPC Gold enrollment and the [merchant opening
kernel](ORIGINAL_MERCHANT_OPEN.md) are implemented. Their complete runtime
bindings, party money/item transfers, stock refresh, combat/speech exits and
lifecycle gates are not yet all admitted.
The separate [inventory arrangement kernel](ORIGINAL_INVENTORY_ARRANGEMENT.md)
implements original ordering and packing but does not itself open a shop.

The original local barter UI closes/unloads dialogue when opening the shop;
closing the shop returns to the world. The retained ordinary dialogue target
does not establish an automatic continuation on shop close. Such a modern
conversation policy would need an explicit design decision. This was checked
through the executable's mode transitions and close callers, including
`00572510`, `00551A80`, `005678D0` and `00573440`.

## Evidence

The rules above were checked against read-only Ghidra exports from the supplied
`Arcanum.exe`, including quest getters/setters `004C4CB0`, `004C4D20`,
`004C4E60`; module initialization `004C4620`; XP `0045F110`; rumor
`004C57E0`/`004C58D0`; area `004CA950`/`004CAFD0`; training `004C6170`;
skill getters `004C5FA0`/`004C5EB0`; and stat bounds `004B0FC0`/`004B0FD0`.
The supplied source records and MES files independently establish the admitted
neutral PC, quest rewards, rumor identities and initial area state. Private
reports preserve executable/source hashes and failed attempts. These checks do
not establish Wine gameplay parity or a complete playable merchant route.

The delivery passes the strict TS7 production build (735 authored files, 2,399
original scripts and eight owned modules), all 2,288 Node tests and the rendered
UI suite (118 cases / 1,017 assertions, no application errors or failed requests).
The actual-source authority check verifies 1,700 XP for quest 1160, rollback,
seven invalid checkpoints and same/fresh-host restoration. A separate owned
diagnostic callback on that original world verifies the current-draft timer
timestamp. All 343 runtime input hashes and 18,390 fixture files remain unchanged.

## Quest alignment rewards (2026-11-17)

Original quest completion now applies its source-defined alignment adjustment
through the real server campaign/social transaction. The original catalog has
98 nonzero adjustments. This removes their alignment-write blocker without
claiming that every quest's other scripts, conditions and effects are complete.

The `4C4E60` addition uses signed32 wrapping before `4B0980` clamps stat19 to
−1000…1000. Only an actual change visits `4411C0`'s ordered direct follower list.
Each reviewed follower retains its current flags and gains NPC `CheckLeader`
(`0x10000`) plus `CheckAlignGood` (`0x02000000`) or `CheckAlignBad`
(`0x04000000`) in CRITTER_FLAGS2. Direction bits accumulate, including existing
`CheckReactionBad`; this does not immediately dismiss the follower. The later
NPC AI check/response has its own remaining runtime scope. A zero or
clamped-unchanged result creates no follower flag transaction.

Campaign alignment remains the sole stat19 value for dialogue, party admission
and native social reads. Quest state, XP, alignment, reaction and follower
flags commit or roll back together. The social checkpoint admits and projects
the separate alignment bits. Source portal geometry treats these social
recheck markers separately from physical critter changes.

World restore derives expected alignment from the validated character's
ordered original-quest award history, applying only personal state4 completions.
It does not sum or sort rewards, and XP awarded before coercion to another
terminal state cannot grant alignment. Inconsistent alignment is rejected
before installation. Development rules187 changes content identity; World89,
Native25, campaign2 and protocol48 keep their formats.

Fresh Ghidra exports from a separately cloned project verify the setter,
stat-decrease gate, direct-list helper and base/minimum getters. PE table reads
prove the stat19 bounds and its absence from all16 skill-governing entries.
The max-getter's existing disjoint metadata is retained as a bounded raw window,
with earlier source-matched C/assembly; no analysis boundary was silently widened.
Original inputs and project files remain unchanged. Private evidence is under
`local-data/research/2026-11-17-quest-alignment/`.

The opt-in `authority-source-quest-alignment.test.cts` uses the original Sogg
allocation, an actual Charisma point purchase, normal party admission and the
trusted ScriptCampaign facade. Source quest1000 grants800 XP/+50 alignment;
quest1002 grants800 XP/−400 alignment. A further source reward crosses a
character level boundary while retaining alignment and follower flags. The
witness checks complete checkpoint
undo, a late application fault, repeated-reward refusal, forged alignment
rejection, same/fresh restoration and continued simulation. It does not run
those quests' original dialogue/story paths or establish Wine gameplay parity.
