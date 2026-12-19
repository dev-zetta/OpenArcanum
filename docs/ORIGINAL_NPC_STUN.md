# Original NPC critical stun

The original-data encounter now executes the NPC critical stun effect through
the authoritative scheduler. The verified real-time slice interrupts the
recipient's own attack, applies damage and XP once, runs seven original stun
animation cycles, and returns the conscious NPC to Stand. Active saves restore
and resume the same animation and cycle count.

## Witnessed encounter

The declared target is William Radcliffe. Its authenticated MOB/PRO metadata
has `NAME=6400`, `DESCRIPTION=30272`, unknown description17170 and prototype17190.
The original description table identifies30272 as William Radcliffe; Ristezze
is30038. Native attachment slots9/12/19 contain scripts1329/1744/1330, including
the Molochean-agent Heartbeat. Earlier combat notes misnamed this instance;
the documentation labels are corrected. Actor IDs, original content and
historical receipt filenames are preserved. `boundary6818` records the native
fields and slots alongside the unchanged converted values.

A genuine fresh world starts the PC at 84132,90220 and William Radcliffe at 84164,90219.
One canonical owned Fate reward and the normal Source Attack request drive the
entire route to 84163,90219, crossing the sector boundary. Bounded processes save
and restore the same ongoing action; every restore checks all 50 gameplay
sections except `savedAt`. No positions, HP, RNG, object keys or GUIDs change
outside normal engine operations.

The first critical hit selects `0x10`:6 HP damage,16 XP and once-only Fate
consumption. Applied undo and a late participant failure each restore all 50
sections exactly. The next ordinary Attack uses a further owned scenario Fate
reward; William Radcliffe returns1 HP damage while the player winds up. That player's
next critical selects `0x50`: a damage multiplier plus stun `0x40`. It now deals
6 HP damage, taking William Radcliffe from49 to43 HP, grants16 further XP, and consumes
the Fate selection once. PC HP remains29. Current Constitution produces seven
stun cycles. The NPC's actual Attack19 allocation is cleaned up and replaced by
its own Stun57 allocation while the enclosing PC release retains its event.

Applied undo and an appended late participant failure each restore all50
checkpoint sections except `savedAt`. The first Stunned word write passes both
rollback checks separately. Fresh processes restore the pending stun, active
animation and a mid-cycle save exactly. Paused simulation preserves all50
sections; resumed simulation continues the saved frame and cycle count. A full
recovery run completes all seven cycles through production server frames,
clears only stun flag20 and returns to Stand. HP remains29/43 during recovery;
there are no diagnostics and teardown is clean.

This is Source API/native scheduler evidence. A new owner-socket, native
desktop and Wine visual comparison remain separate. The full route remains too
slow for real-time acceptance.

## Original behavior

Retained Ghidra output for `4B4390` identifies the order at lines280–291:

1. Read the victim's original critter flags.
2. If effect 0x40 is present, stun flag20 is absent, and neither effect 0x80 nor100
   is present, run `4CBB80` on the victim's worn items.
3. Request `4357B0`, clearing the new stun flag if the offline request fails.
4. Write the captured flags and issue the original stun message.

This occurs before the ordinary HP/fatigue setters. `4CBB80` scans slots 1000
through 1008 in order and sends mask `0x4000000` to each reached item. `4357B0`
requires an active actor, priority 4 interruption, actual goal 57 construction,
combat-mode/turn handling, current Constitution and registration. The initial
cycle count uses signed `(20 - Constitution) / 2`, truncated toward zero.
`426F60` counts completed animation cycles, not elapsed milliseconds.

## Runtime ownership

NPC stun has a separate private damage request, actor-word claim and flag
writer. The actual PC19 release and damage claim authorize the recipient's
priority4 interruption and the separate forced goal57 constructor scan.
Attack and Fidget use their own interpreters and cleanup owners; independent
header8 effects are retained. This does not grant death or PC animation rights.

Goal57 uses the recipient's actual Reference, current Constitution, self-only
initializer, notifications and planning allocation. Begin/update/cycle/cleanup
run through the common scheduler. Word writes preserve original weapon bits;
checked zero motion and the original centered cleanup use the actor's own
presentation transaction. Stun flag changes are staged after the consumed
Source read lease closes, preserving its captured input checks.

The existing saved `stuns` collection now distinguishes actual PC and NPC
owners. NPC stun cannot become the PC's CurrentAid provenance or share a
primary NPC attack, fidget or knockdown allocation. Restore admits flag20 only
for an actor that belongs to both the genuine native combat domain and the
validated saved stun domain; unrelated flag changes remain rejected. Nested
state, planning lifetimes, undo, publication and teardown retain the same owners.

## Artwork and presentation

The native MOB/PRO importer now explicitly captures unarmed and Default
Stunned 23 requests, honoring original filename resolution. For William Radcliffe both
resolve to `art/unique_npc/ghmvg/ghmvgxbx.ART` and converted
`UniqueNpc/GnomeVillager/None/Default/Stunned`. The original clip has8 frames per
direction,6 FPS and action frame 7; all64 movement deltas are zero. Its raw
SHA256 is `e9d018943d8b209fa82d6a22b16c1449c884c64e912bbc682e0a210889b91552`.
The thirteen-role import preserves all eleven previous roles and edits produce
separate candidates. Repeated identical imports are no-ops.

The server catalog verifies all original pixels, metadata and directions.
Native client-body decoding admits23 only in the catalog-backed profile;
fixed historical profiles retain their existing roles. Owned real Sprite tests
exercise 128 weapon/direction/frame combinations, unchanged conscious life,
collision and Source flags, and no client time extrapolation. These are content
and rendering checks. The runtime witness additionally installs and projects
the actual authoritative Stunned word, with8 frames at6 FPS and conscious,
non-corpse state. It does not establish new desktop visual or performance parity.

A fresh process loads the enlarged catalog and queries all 128 captured words
without changing the actor. The current pre-hit save is preserved. A separate,
explicit TEST-ONLY fixture changes exactly two art metadata fields: the overall
content identity and this actor's art identity. Immutable Reference identity,
all keys/GUIDs and all gameplay fields are unchanged; all 50 sections restore
exactly. This adds no product save migration. Earlier attempts that also
changed rules and immutable identity remain rejected diagnostics.

World74, Native19, protocol37 and rules129 remain unchanged. The runtime uses
the existing stun payload shape and actor body projection. Original art remains
private ignored content.

## Continuing after recovery

Five further normal Source Attack requests continue the recovered encounter.
Each uses a canonical owned-scenario Fate reward, without editing RNG, health,
positions or immutable identities. These are test rewards, not verified retail
quest awards. All five select damage multiplier0x08; none is a knockdown witness.

| Receipt      | NPC HP before/after player hit | Player XP before/after |
| ------------ | ------------------------------ | ---------------------- |
| critical6815 | 43 / 37                        | 32 / 48                |
| critical6817 | 37 / 33                        | 48 / 57                |
| critical6819 | 33 / 30                        | 57 / 65                |
| critical6823 | 30 / 27                        | 65 / 73                |
| critical6826 | 25 / 22                        | 73 / 81                |

Each actual hit passes applied undo and late-participant rollback against all50
gameplay checkpoint sections, then commits with once-only Fate consumption.
The player's HP remains29. Separate fresh processes restore the ongoing
encounter between these boundaries.

The last windup also reaches a genuine NPC critical miss: William's actual
goal19 release retains the player as `originalTargetId`, retargets himself,
sets context flag8 and deals2 HP damage,27 to25. The current player attack and
Fate reservation remain intact. `selfUndo6827` tests both applied undo and late
failure at that exact selected NPC callback; all50 sections restore exactly.
Normal replay reproduces the same self-hit, RNG and pre-player-release state.
The subsequent player hit coexists with the NPC's independent Damage45 effect.

`counter6821` independently captures another immediate-reaction attack's actual
release: native return1, no Hit bit, zero damage and clean retirement to idle.
This verifies a natural miss; an animation completing does not promise damage.
These are bounded Source API/scheduler witnesses, separate from a new complete
owner-socket encounter, desktop comparison or real-time performance acceptance.

The next hit exposed and fixed a
[counterattack interruption bug with an independent Damage45 effect](ORIGINAL_NPC_FIDGET.md#counterattack-with-an-independent-damage-effect-2026-11-13).
It now deals2 HP damage (22 to20), grants4 XP (81 to85) and preserves the old
effect/event while registering the actual response. Both rollback paths,
fresh restore, active pause/resume and complete attack/effect retirement pass.
This effect0x10 hit does not request stun or knockdown; the live0x80 witness is
still pending.

## Heartbeat and recurring AI

The current compatibility descriptor enables no legacy Heartbeat scripts.
This target retains Heartbeat1330, so `canRunAi` denies ordinary recurring AI;
its saved fight focus alone does not grant an attack. A16-frame production
replay after stun leaves a live idle with unchanged HP and no diagnostics.

A fresh Ghidra export verifies original `4AD200`, `4AD420`, `4B6D70` and
`4A84F0` against the local executable. Ordinary event10 calls Heartbeat19 and
requires its return to equal1 before entering default AI. Script1330's ordinary
pre-dialogue branch returns `SkipDefault`; its other branches can replace its
attachment or remove the actor. The current replay does not execute that
disabled retail Heartbeat or establish full campaign-script parity.

An experimental second-actor recurring decision retained the genuine
Heartbeat gate and correctly declined the request. The candidate is preserved
privately and all engine/test sources were restored exactly. Future recurring
combat needs genuine script admission and original state transitions. Immediate
reactions to actual attacks keep their separate original entry and ownership.

## Scope and remaining work

- The supported request is an outgoing PC critical against the declared native
  NPC in offline real-time mode, already in combat. First-entry combat-mode
  changes, turn-based accounting and general multiplayer combat remain open.
- Attack/Fidget critical interruption is implemented. Reached Turn, active
  Stun or Knockdown interruption still needs its separate defining cleanup.
- Victim worn slots1000..1008 support the original no-spell sentinel10000.
  A real triggered spell requires its original casting owner.
- Goal57 GetUp and unconceal child branches remain explicit unsupported paths.
  The witnessed target is neither prone nor concealed.
- Recurring combat must respect the original Heartbeat result and supported
  script admission. Immediate-reaction attacks now have post-stun miss and
  critical-self-hit witnesses; this does not certify complete recurring AI.
- Continue the genuine encounter to effect0x80 and NPC62/63 recovery. No RNG,
  HP or position edits may substitute for that still-missing knockdown witness.
- Responsive simulation, campaign coverage, native desktop/Wine comparison and
  broader engine gameplay remain unfinished.

## Verification receipts

The current increment passes137 focused cases:65 checkpoint,20 owner-boundary,
7 reaction-domain,13 numeric stun,6 stun interpreter,16 knockdown and10 cleanup
checks. The production build passes all TS7 checks and compiles2,399 retail and
12 owned scripts. Earlier importer/client/art tests remain separate content
and rendering evidence.

Private `2026-11-13-npc-stun-action-` receipts retain `critical6791` (actual
effect0x50 and hit rollback), `begin6795` (fresh restore and word rollback),
`recover6796` (seven-cycle expiry), `active6797` (mid-cycle restore and pause),
and `build6798` (production build). The rejected `begin6792` restore exposed the
old flag-domain restriction; it is diagnostic evidence, not a passing run.

Continuation receipts use `2026-11-13-npc-post-stun-`: `resume6806`,
`boundary6814/6816/6818/6822/6825`, `critical6815/6817/6819/6823/6826`,
`counter6821` and `selfUndo6827`. The primary Ghidra export is retained in
`local-data/research/2026-11-13-npc-post-stun/attempt1`. Rejected candidate and
overly strict harness expectations remain separate diagnostic receipts.

Private receipts use the `2026-11-13-npc-knockdown-runtime-` prefix for route6751
through6758, boundary6763/6765/6766/6767, critical6764 and diagnostic critical6768.
Stun artwork receipts use `2026-11-13-npc-stun-runtime-`: importTests6772,
client6774, fixture6776 and content6777. The native import report6773 retains
the earlier knockdown prefix; its process receipt uses the stun prefix.
