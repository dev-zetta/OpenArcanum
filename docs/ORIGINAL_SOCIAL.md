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
Original player Talk uses strict Chebyshev distance below five tiles, verified
against supplied-executable functions `0x42AE10`, `0x4AFBB0` and `0x4B96F0`.
This differs from the owned guide's retained cardinal reach rule.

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
See [world travel](TRAVEL.md) for source evidence and the direct-PC-follower scope.
Spread Out (`SO`) and Stay Close now use the reviewed
[original follower scheduling](ORIGINAL_FOLLOWERS.md). Bounded wine destruction
has a separate [transactional lifecycle](ITEM_LIFECYCLE.md); legitimate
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
