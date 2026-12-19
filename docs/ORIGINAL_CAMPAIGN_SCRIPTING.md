# Campaign scripting foundations

The next encounter is Lukan at the Shrouded Hills bridge. His original scripts,
dialogue, NPCs and fixed key are retained. The complete encounter is **not yet
playable**: its heartbeat, standpoint changes, departure action and nearby-object
selector still require authoritative implementations. Neither removing that
heartbeat nor replacing the original dialogue is an acceptance shortcut.

## Implemented services

| Service                | Behavior and limits                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source skill purchases | An explicit profile must match all 16 retained PC rank cells and raw technology points. Idle purchases use real CP, stat ceilings and current revisions. Movement, pause, casting and combat guards remain. Attribute purchases in the source motion profile remain withheld.                                                                                                       |
| Social profile         | Lukan 17106 has the reviewed Human/class 84+64 profile, including DX+2, IN+1 and PE+2. Identity, effects, AI packet, lifecycle and reaction facts remain checked. This does not admit every NPC or enable his whole dialogue target.                                                                                                                                                |
| DLG money              | `$$` uses native 415BA0/464830 order. Positive amounts credit the PC from a null payer. Negative amounts sample the PC and ordered direct followers before each requested transfer, ignoring ordinary transfer decisions. Unknown NPC caches, overflow and network deferral remain explicit limits. Purchase settlement retains its separate conservation checks.                   |
| DLG item gifts         | Signed NAME chooses PC/direct followers or NPC/substitute. The first selected item is retained through hooks; successful source Key delivery keeps its original allocation. Failure follows the native destroy/forced-removal/full-drop path. Unreviewed tokenless or destroyed-Key continuations fault the whole draft. Key Ring insertion and Key-to-NPC delivery remain limited. |
| DLG XP                 | `xp1` selects source reward row 1, rather than awarding one point. The retained normal-difficulty row is 800. Positive rewards are repeatable events, distinct from once-only quest completion receipts. Source effects, recipient life and world identity are checked.                                                                                                             |
| DLG Fate               | `fp` increments the source-bound raw stat 20 bank, clamped to 100. The saved private progression ledger and later same-draft stat reads see it. The browser character DTO and Fate spending controls are not extended by this delivery.                                                                                                                                             |
| Script loops           | Lazy returned flow implements native 18/19/20 with one invocation-local loop slot, retained focus, arbitrary entry points and the original empty/break scan. World object selectors still require their own host admission.                                                                                                                                                         |

Inventory, script flags, rewards, RNG and source attachment effects use the same
authoritative transaction. Later faults roll back the prepared group. Gold
quantity changes also trigger the existing owner-only inventory invalidation;
the public event carries an epoch and revision, never a balance or item list.
The client reads fresh private inventory and rejects superseded replies.

## Editable loop source

Return `ctx.game.loopFor(() => selection)`, `ctx.game.loopEnd()` or
`ctx.game.loopBreak()` from a named row handler. The supplier is lazy: an already
active LoopFor leaves its original list intact without resolving another list.
Nested script calls receive independent loop state. Selector10 is the current
scalar focus and retains the last object after exhaustion or Break.

Converter version4 emits a `loopFlow` table containing only the original
condition/true-action/false-action opcode columns. Conditions, operands, calls
and continuations remain editable TS. The table exists for the native 44BC60
scan: starting at the stored body entry, it stops at the first row with
condition 0 and true action 19, ignoring nesting and false actions. Update the
metadata when editing loop structure. The runtime validates and copies it; it
does not execute SCR binaries.

Existing editable TS is preserved. Reimporting a version3 script produces a
separate version4 candidate and comparison instead of overwriting edits.
Normal builds compile the existing sources only. Older generic void loop calls
remain unsupported until their source is reviewed and migrated to returned flow.
Compiling all 2,399 retail modules is distinct from witnessing their behavior.

## Persistence and verification

Current checkpoints use **schema 54 / rules v75**, protocol **18**. See
[original actor scripting](ORIGINAL_ACTOR_SCRIPTING.md) for the subsequent
standpoint, reputation and nearby-actor services. Fate and XP
events replay alongside skill/attribute purchases and original quest awards.
Source identity, rank bits, reward IDs and recomputed banks are validated before
restoration. Old development checkpoints are rejected.

Focused tests cover actual ScriptEngine rollback, source-backed fixed-Key
delivery, native Gold hook order and vetoes, reward replay, stale private reads,
loop flow and preservation of edited imports. The optional
`authority-source-character-skills.test.cts` runs a real private Source world:
owner skill RPCs and original Lukan persuasion gates, followed by separate
trusted-host reward/gift calls, then same/fresh-server Save/Load. Those host calls
exercise the services and retained bridge key; they do not traverse the retail
encounter or prove natural campaign acquisition.

The private research receipt under
`local-data/research/lukan-encounter-2026-10-20/` records a bounded read-only
Ghidra export of 4C1CB0,45D900,434400 and44BC60. The original executable and
analyzed project were unchanged. Exported bodies, source scripts and retail
symbol/data tables stay private. No new Wine behavior comparison is claimed.

Next work is the genuine reputation/kill heartbeat, NPC standpoints and queued
departure movement, followed by complete dialogue progression and native UI
acceptance. Combat exits, NPC speech, broader campaign coverage, multiplayer XP
sharing and unreviewed inventory branches remain subsequent work.

### Verified on 2026-10-20

The production build passes, including TS7 checking and compilation of all 2,399
retail modules and 12 owned examples. **284 distinct Node test cases pass**,
including the opt-in source-world test and regressions for the existing dialogue,
progression and scripting runtime. Repeated runs are not added to that count;
this is not a claim that the full test suite was run.

The actual Electron Source Gold3 check also passes with native amount input,
partial Drop and selected ground Pickup. It uses the five established animation
and background scheduling switches with the default GPU and the existing memory
caps. A first run without those switches stalled on the start screen before any
game input; both reports are retained. This UI check covers the existing Gold
flow, separately from the new trusted-host reward and bridge-Key service checks.

The private receipt is
`local-data/test-results/2026-10-20-campaign-scripting/verification-attempt1.json`.
It records test/build hashes, the source-stage and protected-save checks, native
reports, and the actual process-exit audit. Scratch remains in `local-tmp/`;
heavy jobs run serially. This delivery leaves the complete Lukan encounter open.
