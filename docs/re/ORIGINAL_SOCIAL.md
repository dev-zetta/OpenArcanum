# Original social state and dialogue services

The current development slice connects the original Sogg Dialogue hook, DLG
text, social facts, party transitions and hybrid follower AI to the authority.
It is an explicit private-content opt-in. The owned Workshop guide keeps its
existing conversation and quest behavior. Full campaign dialogue, social rules
and full follower AI remain unfinished.

## Source catalog and loading

`OriginalSocialCatalog` resolves complete original PRO fields and present MOB
overrides before projecting social facts. It preserves object IDs, field
presence, null/empty/sparse arrays, source spans and input hashes. The actor
registry retains packed skills/training, effects and causes, leader/follower
references, reaction arrays, AI packets, flags, wait, social class, name IDs and
CURRENT_AID. Missing whole fields must inherit the prototype; they never become
invented neutral values. Source array access is interpreted only after that
resolution, with the original null/hole behavior explicitly reviewed.

Runtime PC `0` is explicitly bound to the original `16086.json` template. The
supported player profile is neutral Human male, source effect 64, no background
or reputation, and the reviewed initial attire/effect/life state. Ordinary
attribute purchases come from the live progression ledger. Sogg's source
effects 82/71 have a narrowly reviewed additive stat projection; other actors'
effect rows remain preserved data and do not gain general effect execution.

`rules/OriginalConversations.json` identifies the module profile, exact social
descriptor, text/names/areas paths, canonical script/program IDs and reviewed
NPC targets. Each program declaration has `scriptId`, `path`, `sourceProfile`
and `sourceSha256`. `OriginalConversationContent` checks the raw social SHA and
complete loaded-world identities, then compiles structural DLG documents and
creates the text/name/area readers. Each source retains its own profile and
hash; the aggregate module profile does not relabel mixed source archives.
Loaded content contributes to world checkpoint identity. No compiled converter
or arbitrary text execution is required at runtime.

Original NPC names use their exact DESCRIPTION IDs. Verified
`description_get` at `0x4D4210` selects system `mes/description.mes` below 30000
and module `mes/gamedesc.mes` otherwise, without subtracting the threshold.
Sogg's DESCRIPTION 30263 resolves through the module table. Original
PC_PLAYER_NAME remains source metadata; an accepted authority character name
takes precedence.

## Conversation, reaction and text

`OriginalConversations` invokes Dialogue attachment 9 (`arcanum:1644`) and
uses attachment 31 (`arcanum:2102`) for Sogg's original overrides. The immutable
DLG parser/evaluator retains numeric row order and exact source diagnostics;
it filters at most five source replies without executing expression strings.
Original player Talk's immediate readiness uses strict Chebyshev distance below
five tiles, verified against supplied-executable functions `0x42AE10`, `0x4AFBB0`
and `0x4B96F0`. Its initially distant approach has a different captured Near1
rule, described below; the owned guide retains its separate cardinal reach rule.

Private pages bind the socket, controlled actor, NPC instance, source program,
map epoch and current turn/revision. Entry effects run once per accepted visit.
Replies recheck source conditions against pending facts. Attachment-local
flags, nested SCR invocations, party/reaction changes, session state, AI changes
and RNG share one revocable script draft and prepared commit. Unsupported
effects poison the transaction and roll back staged changes. Normal admission
refusal instead displays its original override/acknowledgement and follows the
ordinary failure continuation.

**Close** is an authoritative owner-only command. It commits encounter closure
and reaction memory before discarding the private page. Invalidating actions
also close the active encounter through the service. Clients cannot mark met
state by hiding a panel, supply reaction results or replay old choices.

`OriginalReaction` owns one immutable ledger per world. Slot zero belongs to
the current encounter; slots one through nine establish whether the NPC has
met the PC. Begin, adjustment and close run in reversible drafts. Retention
uses the original distance from reaction 50. Beauty, race, reputation and effect
facts require reviewed inputs. For the constrained source PC/Sogg profile,
source base reaction 50 plus the PC's Beauty-8 modifier of -7 and the reviewed
zero race/reputation terms yields initial reaction 43; 50 is not a runtime
neutral default. The authority projects its saved clock to the original DWORD
timestamp representation without claiming original calendar parity.

`OriginalDialogueText` resolves declared private MES data and original DLG
overrides. Gender, dumbness, social class, reaction, attire and reputation are
explicit facts. Original CURRENT_AID controls the clothing branch; generated
selection consumes saved script RNG. Missing or unsupported source text faults.
`OriginalAreas` uses original MapList IDs and coordinates: explicit map areas
take precedence, while start-map area zero uses the nearest area origin and
matching nonzero SEC townmap metadata. Missing sector evidence is a fault.
The authority explicitly transposes runtime coordinates. Proprietary text,
generated catalogs and executable evidence remain private.

## Original Talk approach

Primary Talk table `0x005A81D0` distinguishes immediate readiness from movement.
State4 calls `0x0042AE10`: actual PC type15 selects maximum5 through `0x004AFBB0`
and `0x0040DA20`, and readiness is strict distance<5. A valid distance4 PC therefore
stays in place. When not ready, row6 supplies literal1 to `0x0042BEA0` and pushes
MoveNearObject8. The primary parameter loader `0x0044DD80` copies the node constant
to runInfo+0xD10; `0x0042BEA0` stores that value in the goal's captured range.
The immediate threshold must not be reused as the far child's destination radius.

`0x00425130` compares the two logical LOCATION values inclusively against captured
range, then calls `0x00425840`. Near1 is Chebyshev<=1, including eligible diagonal
neighbors, followed by native target-floor/facade and first-typed-Wall checks.
This caller does not measure screen offsets or require Manhattan/cardinal adjacency.
Its single quantized edge uses ordered diagonal subedges; a first nonwall blocker
can mask a later wall. It is not full LOS or a combined occupied-cell predicate.
Target NoBlock handling, reached portal permission/Unlock and source ordering must
retain their exact capabilities; simple collision is not a fallback permission.

The service keeps immediate Talk's unmarked path1. Initially distant plans require
an explicit geometry capability and search only3x3 Near1 endpoints without invoking
it on hypothetical routes. A marked actual arrival lazily runs the typed probe and
rechecks current target identity/location and the actor's accepted pose afterward.
Missing, malformed or unsupported geometry refuses. Planning itself cannot run
Unlock. Source7 retains explicit Editor occupancy rather than native list history.

The client still completes one Use approach before issuing a new Talk command.
Private dialogue pages and merchant control arrive only in their exact requesting
owner's fresh ACK; public completion is a target summary. The v3 selected PC motor
finishes at centered Stand before invoking this service once. The new pure 5 and
service 27 invocations pass. The accepted actual Source7 case takes its 15-point
Sogg path to Chebyshev distance 1, then receives a distinct Talk ACK with two private
choices. Production build54 passes. This is headless owner/observer evidence; the
native Door pilot now passes after a supported ordinary-window resize, with no
native Sogg/Talk claim.
Generic native cancellation and moving Save/Load are separate work. Retained
primary hashes and decoded table refs are recorded in the private approached-
interaction review; no original payload is copied into public implementation.

## Party, AI and checkpoints

The live source path begins with Sogg's CH8 refusal. One ordinary Character
Point purchase raises Charisma to 9 and leaves four points; the original `JO`
reply then uses reviewed admission gates. Wait (`WA`), Unwait (`UW`), dismissal
(`LV`) and rejoining (`JO`) use `PartyMembership.draft()` so later effects read
pending membership. Waiting retains its leader reference. Original IDs,
forced membership, jilt state and deadlines stay separate from NPC objects.

`AuthorityAi` registers the existing Sogg instance with the explicitly named
`original-follow-v1` policy. Prepared party changes enable Follow, Wait or
inactive membership atomically. Inactive registrations do not patrol, and
direct orders cannot bypass a required party transition. Source followers
use AI state 6 and require matching candidate party state on restore;
ordinary authored AI retains state 4, and the earlier explicit
`engine-hybrid-follow-v1` policy retains state 5. The source policy uses reviewed
Walk/Run frame motion; full original navigation and Wine timing parity remain
unverified. See [original follower coverage](ORIGINAL_FOLLOWERS.md).

Idle scheduling checks waiting deadlines against the saved script clock and
commits due jilt/reaction/flag transitions. Pause freezes that clock; there is
no offline catch-up. Current world checkpoints require **schema 26 / rules
v31**, including `originalSocial` with party, reaction and mutable source flags.
The full rules ID is
`movement-doors-ownership-attributes-weight-scripts-ai-equipment-combat-travel-creation-original-regions-dialogue-party-generators-calendar-social-campaign-v32`.
Restore validates source/content identity, ledger agreement, closed encounter
slots, AI membership and placement before commit. Older schemas/rules reject;
transient conversation pages are reopened after load.

Generated actors join the same party, reaction and flag ledgers through a
prepared additive registration. The seed actor and existing Sogg state remain
registered. Every retained copy has its own stable identity and memory; inactive
future copies reset to the exact copied source baseline on rewind. Checkpoints
restore the final actor universe before validating its saved ledgers, including
fresh hosts with no existing copy. AI maintenance and inventory maintenance
share one staged flag candidate and one physical writer. Native AI saves only
callback scheduling, so later inventory flag changes cannot stale an AI mirror.

The conversation service also supports prepared generated targets with verified
programs, source lineage and copied Dialog9 bindings. These targets are admitted
only after their complete source dialogue and host operations are supported.
Gaylin's full training, quest, healing and merchant program is not yet published
as an interactable target.

The player and opted-in NPCs restore through one checked placement batch. A
source-region regression now saves both the PC and Sogg in the adjacent sector
and verifies reciprocal sector membership after a fresh-host load; separate
PC/NPC sector-map candidates previously overwrote the PC's registration.

Active original followers now travel with the controlled PC through authored
exits and script teleports, including same-map relocation. Waiting/dismissed
migrants retain their current map through fresh-host checkpoints and client
restoration. One pending social/script transaction uses final membership; safe
connected separate arrivals and complete rollback are modern engine policies.
See [world travel](../TRAVEL.md) for source evidence and the direct-PC-follower scope.
Spread Out (`SO`) and Stay Close now use the reviewed
[original follower scheduling](ORIGINAL_FOLLOWERS.md). Bounded wine destruction
has a separate [transactional lifecycle](../ITEM_LIFECYCLE.md); legitimate
acquisition and the full playable wine dialogue route remain unfinished.
Barter (`B`) and the NPC sheet (`CE`) still fault with transaction rollback.
General reputation/effects, other NPC profiles, follower combat,
inventory/equipment commands and campaign-wide dialogue remain unfinished.

## Validation scope

Owned tests cover the data readers, pure kernels, transaction boundaries and
source range policy without retail payloads. The private expanded candidate
retains 1,184 source identities and 29 PC/NPC social records. An actual-source
headless witness passes CH8 refusal, the normal CH9 purchase, source recruitment,
real same-instance walking, Wait/Unwait, dismissal/rejoin and same/fresh-host
restoration of waiting state, met memory and CH9/four remaining points.
That witness accelerates authoritative approaches and the game clock. It checks
sector registration at every step across both loaded main-map sectors.
A native timing failure additionally exposed a follower entering the later
part of an accepted player route. Full-route reservations fix that race; owned
deterministic and socket-level regressions check safe yielding and resumption.

Native Linux acceptance passes the source refusal/purchase/recruitment path,
rendered Walk artwork, Wait/Unwait, private Close, dismissal and fresh-host
restoration. Saved social state and the purchased character match after a
fresh application/host load. An observer sees no private dialogue payloads.
The final native Sogg and character-creation runs report no application
errors or failed requests; the latter also exercises the owned travel loop.
The earlier standalone travel witness remains a separate baseline. The complete 1,425-test regression suite, 116 UI
cases / 1,000 assertions and production build pass. Regressions
cover mixed-owner conversation exclusion and definitive expired Close tokens;
uncertain acknowledgements remain failures without automatic replay.
Private reports are under `local-data/test-results/2026-10-14-live-sogg/`.
The subsequent atomic-placement delivery is verified under
`local-data/test-results/2026-10-15-party-placement/`: 1,425 tests, a production
build, a native 53-input source Sogg flow across the sector boundary, and the
native creation/combat/travel loop pass. The 116 rendered UI cases retain their
preceding witness with unchanged client/UI source. Corpse/Off overlap, multiple
followers, stale transactions and late rollback have owned regressions.
These checks do not establish original Wine behavior parity or other campaign
paths.

## Dialogue registration and the Lukan persuasion route

Dialogue targets now receive follower locomotion only when their source program
contains Join or Unwait effects. Previously every speaker was passed to the
reviewed Sogg locomotion loader, which prevented a dialogue-only NPC such as
Lukan from loading. Lukan retains his conversation and original script bindings;
Sogg remains registered for follower movement.

The private near-Lukan scene imports and strictly compiles all 280 rows of
DLG1041 through the normal converter and dialogue compiler. Its authored
`Map.startLocation` places the controlled PC nearby. The original PC template,
light declarations, NPC records and script attachments remain unchanged.

The actual Source socket witness passes the first greeting, an unskilled
refusal, a normal Persuasion purchase and the original persuasion route. It
checks the committed 200-gold payment, Key4402 ownership, 800 XP, one Fate point,
GF1015, attachment flags, area1 and rumor2186. Observer and stale-response
requests are refused, private dialogue stays out of public snapshots, and the
rewards survive both same-server and fresh-server idle checkpoint loads. The
server, script engine and captured error log remain healthy throughout.

Reply229 reaches the real attached SCR1041 continuation and faults at its
unsupported RunTo operation. That reply rolls back its own changes while
preserving rewards committed by earlier replies. The witness then closes the
surviving conversation normally. NPC departure, active Heartbeat2774, natural
combat/death dispatch and queued-movement checkpoints remain unfinished. This
headless command-driven witness does not establish the walk from the original
entry, rendered/native acceptance, idle scheduling or Wine timing parity.

The final socket run and all preceding failed attempts are retained under
`local-data/test-results/2026-10-21-lukan-natural-talk/attempt1/verification.json`.
The production build and final TS7 test typecheck pass separately; this is a
bounded conversation and persistence result, not complete encounter coverage.

## Generated social callback lifetime, 2026-11-07

Repeated original-world checkpoint loads exposed a retained restore chain. The
lineage callback installed on the social owner shared its preparation scope with
undo metadata containing the previous callback. Publishing the next restore
therefore kept earlier restore graphs alive, even when no generated NPC existed.

The persistent callback now comes from a separate factory. It retains the
current bound lineage capability while releasing previous transaction scopes.
Synchronous completion, async-result rejection, registry checks and rollback
behavior stay unchanged. This changes object lifetime without changing the save
format or gameplay rules.

An owned WeakRef regression fails before the fix and passes afterward. Run the
social test file with `--expose-gc` to exercise this case; without that diagnostic
option it reports a skip. The proving run passes all 15 social cases with zero
skips, including current-lineage refusal, async rejection and transaction faults.
Eight related generated-dialogue restore cases, strict TS7 checks and the
production engine build also pass.

The full original NPC door sequence now completes eight exact checkpoint
roundtrips under the unchanged 512 MiB heap/8 MiB semi-space limits, without
forced collection. A fresh-world doorway restore passes separately. See
[the portal evidence and remaining approach limitation](ORIGINAL_PORTAL_ACTIONS.md).
Private regression receipts: `2026-11-07-npc-native-portal-lineage3167-red.json`
and `2026-11-07-npc-native-portal-lineage3168-green.json` in
`local-data/test-results/`.
