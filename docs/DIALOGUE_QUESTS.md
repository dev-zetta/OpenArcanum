# Dialogue and quests

The [inventory workshop](../examples/inventory-workshop/README.md) includes a
stationary **Workshop guide** at `(9, 8)` and the small quest **A closer look**.
This owned, data-driven scenario retains its existing behavior. A separate
opt-in service executes the bounded original Sogg conversation described below;
the guide does not use that service or inherit its recruitment rules.

## Player scenario

Approach the guide and talk. **I will find the pebble** accepts the request and
creates an active private journal entry. **Not now** leaves without accepting.
Talking again while active gives the reminder and a closing reply.

**Here is the workshop pebble** is offered only when the controlled actor's
verified inventory currently owns the exact workshop pebble. A pebble on the
floor or in a crate does not satisfy this condition. The server rechecks the
condition when the reply is selected, so an old displayed choice cannot complete
the quest after the item is dropped or put away. Showing the pebble completes
the quest without consuming it, transferring it or creating an item. The same
transaction grants its authored **2,100 XP**, advancing the owned actor from
level 1 / 5 unspent CP to level 2 / 6 unspent CP when none were spent.
If the five starting points were already spent, it grants the one newly earned
point for another [attribute purchase](ATTRIBUTES.md). This reward happens once; see
[Owned character progression](PROGRESSION.md). Later conversations use the
completed greeting and a closing reply.
Completion is terminal in this slice.

The journal records active/completed status independently of whether the pebble
is still held afterward. Dialogue choices and journal state remain private to
the authorized owner. Public snapshots expose only the guide's label, location
and supported interaction; observers do not receive the conversation or quest.

## Data and authority

The generator authors `rules/Conversations.json` with a versioned, bounded
declarative schema. Each quest has stable ID, title and active/completed journal
text. Each conversation names one NPC and quest and has exactly three stage
nodes: `offer`, `active` and `completed`. Options use only `start`, `complete` or
`close`; completion requires a `held-item` condition referencing a supported
immutable item ID. There is no executable code, arbitrary expression evaluator
or general dialogue language.

The authored NPC declares `Npc.conversationSupported: true` and the matching
`Npc.conversationId`. Missing converted script metadata never opts an imported
NPC into this policy. The guide has distinct procedural Stand artwork and no AI
schedule, combat behavior, follower rules or accessible inventory.

The server chooses the approach and rechecks target presence and cardinal
range. Replies are bound to the current private conversation, offered option,
quest stage and world revision. Stale, replayed, out-of-range or ineligible
requests reject without a quest transition or item mutation. Movement, pause,
load, stop and other invalidating actions discard the transient conversation;
the client refreshes the private view instead of deciding a quest outcome.

Current checkpoints use schema 26 and rules v32. They restore the validated quest journal
and its XP/level/unspent CP, attributes and ordered purchase/reward history
with actor position, doors and supported ownership
in one load. A reward inconsistent with the saved quest states rejects the load.
Conversation sessions and displayed replies are transient and must be reopened after load.
Only the current contract is supported; this is still a limited development
checkpoint rather than complete campaign persistence.

## Original Sogg conversation

With the reviewed private original-region module installed, `OriginalConversations`
executes Sogg's recovered Dialogue attachment 9, `arcanum:1644`, and its original
DLG rows. Attachment 31 selects override `arcanum:2102`; declared original MES
tables supply generated greetings, acknowledgements and closing replies. Source
IDs, text, row diagnostics, profiles and hashes remain separate from the owned
guide catalog. Retail text and generated modules are not distributed here.

Player Talk requires Chebyshev distance strictly below five tiles:
`max(abs(dx), abs(dy)) < 5`. Supplied-executable functions `0x42AE10`,
`0x4AFBB0` and `0x4B96F0` establish this original policy. It permits the unchanged
development spawn two tiles from Sogg to talk across the inn counter. The owned
guide retains its cardinal reach rule. A distant original speaker still requires
a legal walk to an in-range tile; this predicate does not make blocked terrain
walkable or establish original line-of-sight behavior.

The supported source PC uses original prototype 16086: a neutral Human male
with eight base attributes at 8, level 1, zero XP and five unspent Character
Points. Sogg's CH8 branch refuses recruitment. Close that encounter, buy one
Charisma point through the ordinary Character panel, and talk again. The
authority reads CH9 from the progression ledger, with four points remaining;
it does not rewrite the original source stats. The original `JO` reply runs
the reviewed reaction, level, alignment and follower-capacity admission checks.
Success takes its source success line; a normal refusal shows the source
override and acknowledgement before the ordinary failure continuation.

The subsequent source replies support Wait (`WA`), Unwait (`UW`), dismissal
(`LV`) and rejoining (`JO`). Waiting retains the leader reference while stopping
Follow. Dismissal and rejoining preserve the original attachment-local flags.
The same NPC instance follows through the explicit original-follow-v1 policy;
no replacement Sogg is created. Wait deadlines use the saved game clock, and
the idle scheduler applies due jilt/reaction transitions without requiring
player movement. Pause freezes that clock. The reviewed ordinary motion slice
uses source ART frames. A separate opt-in module calendar now saves the original
time origin and raw DateTime; complete NPC agendas and other movement/effect
families remain unfinished.

Each page belongs to the authenticated owner socket, controlled actor, original
NPC instance, map epoch and current turn/revision. Replies must have been offered
and are re-evaluated against pending authoritative facts. Entry effects,
attachment flags, nested SCR continuations, reaction/met memory, party changes,
AI registration and RNG prepare within one reversible transaction. **Close** is
an owner-only authority command that commits encounter closure and reaction
memory; hiding the panel cannot decide the result. Sessions are transient and
cannot be replayed after invalidation or checkpoint load.

Current schema 26 / rules v32 includes `originalSocial`: party membership, reaction slots
and mutable source flags. It restores that state with character purchases,
script clock/RNG/attachment flags and matching AI v6 follower state. Older
development saves reject. Original conversations require an explicit bounded
`rules/OriginalConversations.json` descriptor; missing opt-in leaves owned
modules unchanged. See [social source data and services](re/ORIGINAL_SOCIAL.md).

An actual-source headless witness passes CH8 refusal, the normal CH9 purchase,
recruitment, real movement, Wait/Unwait, dismissal/rejoin and same/fresh-host
restore of waiting state, met memory and the purchased build. It accelerates
authoritative approaches and the game clock. A separate native Linux run passes
the same source recruitment/lifecycle path, rendered walking, private Close
and fresh-host restoration without application errors or failed requests. The
complete 1,525-test regression suite, 116 UI cases and production build pass,
with regressions for mixed-owner exclusion and expired Close
capabilities. Original Wine behavior parity remains unestablished.

Direct original followers now cross declared maps through exits and script
teleports, retaining identity and their complete saved world partition. Waiting
and dismissed migrants stay on their current maps, including fresh-host/client
loads. Safe separate arrivals and atomic rollback are modern engine policies.
[Spread Out (`SO`) and Stay Close (`SC`)](re/ORIGINAL_FOLLOWERS.md) now stage source
flags and one-shot requests separately, preserving accepted child movement.
Barter (`B`), the NPC sheet (`CE`) and the wine branch's SCR item destruction
remain unsupported; those actions fault and roll back staged effects. Other NPC profiles, general reputation and
effect rules, full Persuasion behavior, campaign quests, party combat and co-op
dialogue remain unfinished.

## Original evidence and remaining work

The locally supplied manual, physical PDF pages 66–67, describes creature-click
conversation, player-selected replies, closing statements and options filtered
by character traits, items or quest state. Page 44 describes quest-log states.
The inspected arcanum-ce sources support those distinctions:

- [Dialogue start and reply processing](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/dialog.c#L471) check whether the NPC can speak before beginning and again before a selected action.
- [Option filtering](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/dialog.c#L1310) includes gender, intelligence and further conditions.
- [Quest and inventory conditions](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/dialog.c#L1484) test original quest state and inventory; original inventory lookup can also include followers.
- [Quest effects](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/dialog.c#L1958) invoke the original quest state setter.
- [Original state transitions](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/quest.c#L366) reject downgrades and repeated terminal changes and can award experience.
- [Talk reach](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/anim.c#L7988) uses the original distance policy. The source-backed Sogg service uses strict Chebyshev distance below five for the player; cardinal reach one remains the owned guide's development rule.

The current exact-item condition, three stages, fixed XP reward and private
one-actor journal are deliberate boundaries of the owned scenario. The Sogg
service adds reviewed original attachment/DLG execution and its trait/reaction
conditions; remaining dialogue operations, full Persuasion, rumors,
failure/unbotch states, original quest timestamps/rewards, voice playback,
follower substitution and co-op conversation ownership remain future work. The complete M2 roleplaying
slice remains unfinished.

Primary-source and manual evidence remains private under
`local-data/research/dialogue-quests/`.
