# AI architecture research

Research date: **October 14, 2026**. Repository baseline: `fb305d5`.

## First implemented slice

The initial owned slice follows the recommended hybrid: Utility selects patrol
or return-to-post, while small behavior trees retain movement and waypoint waits.
The new [Utility evaluator](../@openarcanum/agate/src/shared/ai/Utility.ts) and
[behavior-tree kernel](../@openarcanum/agate/src/shared/ai/BehaviorTree.ts) separate
eligibility, normalized scoring, stable ties, commitment and serializable task
progress from host operations.

The [owned workshop](../examples/inventory-workshop/README.md) now supplies a
separate teal patroller and a versioned `rules/AiProfiles.json` profile, without
changing the stationary guide's quest or scripts. Its generator reproduces 135
files, including distinct Stand/Walk artwork. Legacy AI packet conversion now
preserves signed integer fields and explicit portal permissions; the converter
tests also audit all 41 privately supplied original packets when available.

The previous patrol authority, NPC replication and checkpoint integration passed
automated and native Linux checks; see [verification](AI.md#verification). That contract used protocol
3, checkpoint schema 8 and rules
`movement-doors-ownership-attributes-weight-scripts-ai-v12`. The sections below
record the research baseline and architectural reasoning separately from this
subsequent implementation. Combat, original followers, original perception,
full script-event compatibility and campaign AI remain subsequent work.

The next owned extension adds pre-owned companion Follow, Wait and Patrol
orders, retaining the same patroller and guide. Its delivery contract was schema
9 / rules `movement-doors-ownership-attributes-weight-scripts-ai-companions-v13`
with AI state version 2; protocol 3 gains additive owner-private commands.
Automated tests and native Linux checks pass. Recruitment, Charisma/alignment,
full-party, original follower and combat compatibility remain unfinished; see [companion scope](AI.md#owned-companion-orders).

The subsequent [owned perception slice](AI.md#owned-perception-and-investigation)
adds conservative tile rays, authoritative wall/door opacity, sampled sightings
and remembered-position investigation after sampled visibility is lost. A
separate [Perception workshop](../examples/perception-workshop/README.md)
keeps the earlier Inventory workshop fixtures unchanged. Its delivery contract
was schema 10 / rules
`movement-doors-ownership-attributes-weight-scripts-ai-perception-v14`, AI state
version 3 and protocol 3. Automated tests and native Linux checks pass. This
owned policy does not establish original Perception, facing, lighting,
invisibility, prowling, hostility or `objCanSee` compatibility.

The next bounded extension reads original packet D17 permissions through
`rules/AiPackets.json` and lets eligible opted-in NPCs open ordinary unlocked
doors through shared authoritative actions. Static comparison with the supplied
EXE confirmed the packet/can-open/attempt-open branches and Unlock/Use identity
conventions. That delivery used schema 11 / rules
`movement-doors-ownership-attributes-weight-scripts-ai-doors-v15`, AI state 4 and
protocol 3. Automated tests and native Linux checks pass. Original lock bypass,
party keys, waypoint/standpoint agendas and combat remain future work; see
[NPC door traversal](AI.md#npc-door-traversal).

The reviewed original waypoint extension now adapts two Bates guards without
rewriting their assets. Supplied EXE bytes confirm a Chebyshev arrival radius of
three and one index advance per check, including wrap and duplicate points.
Both actors enable day and night routes; broader calendars remain unsupported.
A bounded multi-goal search handles blocked exact waypoint tiles. Rules v16
changes content identity while retaining schema 11 / AI state 4 / protocol 3.
[Original patrol scope](AI.md#reviewed-original-waypoint-patrols) distinguishes
this static evidence and native engine witness from original-game behavior parity.

**Recommended direction: Utility AI selects an intent and its target; small
behavior trees execute that intent through authoritative game operations.**
Scripts, actor status, orders and game rules constrain which choices are legal.
Utility compares the remaining choices. Execution owns progress, cancellation
and completion across simulation updates.

This suits Arcanum's competing patrol, follower, social, retreat and eventual
combat behaviors. It also fits the intended headless server, local singleplayer,
co-op and modding architecture. A short action sequence can be the simplest
execution tree; a general visual editor or large tree framework is not a
prerequisite. The first owned slice now applies this direction; further behavior
scope and acceptance criteria remain separate planning work.

## What the sources establish

The sources below are practitioner chapters, authors' technical material and
official documentation. Their implementations differ; there is no single
mandatory Utility AI formula or behavior-tree execution model.

| Primary source                                                                                                                                                                                                                                                     | Relevant finding                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| David Graham, [An Introduction to Utility Theory](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf), sections 9.2, 9.5–9.7                                                                                            | Comparable scores and response curves express preferences. Maximum selection and unrestricted weighted randomness have different tradeoffs. Inertia and commitment address oscillation.                                                                   |
| Bill Merrill, [Building Utility Decisions into Your Existing Behavior Tree](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter10_Building_Utility_Decisions_into_Your_Existing_Behavior_Tree.pdf), sections 10.6–10.8                                           | Utility selectors can replace fixed priority at selected tree branches. Evaluation can be separated from execution, with cached scores and separately budgeted evaluation.                                                                                |
| Sebastian Hanlon and Cody Watts, [Dragon Age Inquisition's Utility Scoring Architecture](https://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter31_Behavior_Decision_System_Dragon_Age_Inquisition%E2%80%99s_Utility_Scoring_Architecture.pdf), sections 31.3–31.7 | A party RPG combined modular behaviors, score-and-target evaluation and separate execution trees. It reconsidered choices during approach and could suspend decisions during committed ability execution. Retained evaluation tables supported debugging. |
| Epic Games, [Behavior Tree Overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/behavior-tree-in-unreal-engine---overview), Differences in Unreal Engine Behavior Trees                                                                           | Unreal's particular implementation uses events and observers to abort tasks when relevant conditions change. Full traversal every rendered frame is not inherent to behavior trees.                                                                       |
| Kevin Dill, [Dual-Utility Reasoning](https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter03_Dual-Utility_Reasoning.pdf), section 3.2                                                                                                                            | Priority ranks and within-rank weights can be separated. This avoids making every class of behavior compete on one undifferentiated score scale.                                                                                                          |
| Dave Mark, [Intrinsic Algorithm AI Technologies](https://www.intrinsicalgorithm.com/techs.php), IAUS and Imap sections                                                                                                                                             | The creator reports deployment in Guild Wars 2: Heart of Thorns, with modular behavior packages and spatial influence queries. This provides a shipped MMO reference.                                                                                     |
| Utility Intelligence authors, [Considerations](https://uintel-ecs.utilityworlds.com/Documentation/UtilityIntelligence/Considerations/), Compensation Method                                                                                                        | Their framework documents the score penalty from multiplying additional normalized factors, and offers compensation-factor and geometric-mean alternatives. These are scoring policies to evaluate, not universal corrections.                            |

For broader comparison, [Behavior Selection Algorithms](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter04_Behavior_Selection_Algorithms.pdf)
by Michael Dawe, Steve Gargolinski, Luke Dicken, Troy Humphreys and Dave Mark
covers FSMs, hierarchical FSMs, behavior trees, utility, GOAP and HTN. GOAP
constructs action chains from preconditions and effects; Utility AI normally
ranks available choices rather than discovering a new multi-step plan.

## Comparing the options for OpenArcanum

The assessments in this table are our engineering judgment for this repository.

| Approach                                       | Strength here                                                                                    | Cost or limitation                                                                                    | Assessment                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Utility selection with ad hoc action functions | Contextual choices, reusable preferences, easy numeric tuning                                    | Ordered work, retries and cancellation tend to become hidden inside large functions                   | Good selection layer; execution still needs a contract               |
| Behavior trees with fixed-priority selectors   | Explicit sequences, fallback paths and designer-controlled ordering                              | Many competing numeric preferences can turn into repeated threshold branches                          | Reasonable for a narrow patrol/follow slice                          |
| Utility selection plus small execution trees   | Contextual intent/target choice and explicit action progress; profiles can share execution logic | Requires clear ownership between selector and executor, plus score diagnostics                        | Preferred direction                                                  |
| Behavior tree with utility selectors inside it | Useful when an established tree owns most behavior                                               | Scoring large subtrees can duplicate evaluation work and obscure the decision boundary                | Viable alternative; we currently have no production tree to preserve |
| GOAP or HTN planning                           | Could discover or decompose longer routines such as obtaining equipment before a job             | Requires a correct action/world model and adds planning/debugging work before basic NPC actions exist | Reconsider when concrete behavior requires planning                  |

A hybrid does not automatically produce better decisions. Poor perception,
incorrect hostility rules or broken movement remain poor inputs and actions
under either architecture. The value is separating competing preferences from
reliable execution.

## Existing code and reusable foundations at the research baseline

The repository already contains a Utility-style prototype. The
[AI actor](../@openarcanum/agate/src/shared/entity/ai/Actor.ts), lines 221–301,
multiplies scorer results, applies action priorities and selects a winner.
The [NPC scheme](../@openarcanum/agate/src/shared/entity/ai/actors/Npc/Actor.ts)
nests movement under patrol and pursuit/attack. This is a hierarchical action
graph, rather than a conventional behavior tree with explicit sequence,
selector and Running/Success/Failure semantics.

It is deliberately disabled by the
[entity manager](../@openarcanum/agate/src/shared/entity/Manager.ts), lines 42–46,
and the [authority host](../@openarcanum/agate/src/server/authority/AuthorityServer.ts).
Enabling it unchanged would introduce several problems:

- The [NPC system](../@openarcanum/agate/src/shared/entity/systems/Npc.ts) processes
  two hardcoded IDs. Nearby-target rules lack the required hostility/perception
  policy, and the attack demonstration directly applies fixed damage to ECS state.
- [Actions](../@openarcanum/agate/src/shared/entity/ai/Action.ts) retain callbacks
  and wall-clock state. The legacy [Math helper](../@openarcanum/agate/src/shared/misc/Math.ts)
  replaces process-global `Math.random`; this cannot serve independent saved worlds.
- Evaluation can mutate the shared candidate context. A running action is compared
  against its starting score, rather than an explicit current-intent and
  interruption policy.

The useful parts are its vocabulary, intended behaviors and scoring experiments.
Its mutation, timing and persistence mechanics need replacement.

The research-baseline authority provided stronger foundations: collision/pathfinding,
validated door interactions, a server tick, pause/checkpoint boundaries and
transactional script operations. Script state already demonstrates world-local
RNG, saved due times, stable IDs, versioned content and teardown. These are patterns
for AI integration, not evidence that NPC simulation is implemented.

Two substantial baseline gaps affected any choice of reasoner:

1. Baseline snapshots replicated the controlled actor's movement and NPC Off
   overrides, not general moving NPC poses or actions.
2. The baseline schema 7 stored supported player/world/script state, but no general NPC
   position, intent, execution continuation or lasting perception memory.

The new [AI integration](AI.md) extends the authority's checkpoint and snapshot
contracts for the owned slice. Player command handling still assumes actor `0`; autonomous NPCs need
trusted server action access, rather than simulated player RPCs.

## Original behavior and script compatibility at the research baseline

Original NPC data includes AI-packet references, faction/reaction fields,
waypoints, wait values and day/night standpoints. The local AI parameter table
contains 41 packets with 17 behavioral parameters. These are valuable inputs for
compatibility profiles, including fleeing, following, spell tendencies and
portal permission. They are not already a validated runtime rules layer.

The baseline contained two concrete legacy conversion defects, now repaired:

- [AIBehaviourParser](../@openarcanum/asset-converter/lib/src/converters/parsers/AIBehaviourParser.cts),
  formerly extracted unsigned digit strings and dropped minus signs. It now
  validates exactly 17 signed integer tokens.
- [AIBehaviour](../@openarcanum/asset-converter/lib/src/classes/AIBehaviour.cts),
  formerly converted the door-permission token with `!!value`, making string
  `"0"` true. It now accepts explicit 0/1 permission values.

The original input contains affected values. The
[Npc component](../@openarcanum/agate/src/shared/entity/components/Npc.ts) also
formerly declared `aiData` as an object; it now correctly declares a numeric
packet ID. The private-table audit validates preservation of all 41 packets,
without implementing their autonomous behavior.
Original packet payloads and converted retail tables remain private.

The pinned reconstructed
[Arcanum CE AI loop](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/ai.c#L2859-L2909)
places FirstHeartbeat/Heartbeat script outcomes around normal AI processing.
Its [hostility check](https://github.com/dutch/arcanum-ce/blob/36cd712d135bfb76fa6d0ede6803d521a2b391f7/src/game/ai.c#L3423-L3494)
consults WillKOS before subsequent hostility rules. These are reconstructed-source
findings; exact original ordering and edge cases still need executable/oracle
witnesses. Earlier division work demonstrated why reconstructed source alone
cannot establish fidelity.

The baseline [AuthorityScripts tick](../@openarcanum/agate/src/server/authority/AuthorityScripts.ts)
executed compatible heartbeats but had no AI continuation to gate
with `transaction.runDefault`. Future integration must preserve RunDefault,
SkipDefault and fault separately. Running an independent utility pass after a
vetoed heartbeat could break original quest behavior. Off, death, dialogue and
scripted control must also invalidate or constrain pending actions.

Script operations such as attack, follow, walk/run, stop attacking and standpoint
changes should eventually use the same authoritative services as autonomous AI.
The present [operation catalog](../@openarcanum/agate/src/shared/scripting/OperationCatalog.ts)
names these operations; naming them does not implement them.

## Recommended separation of responsibilities

This diagram expresses the proposed boundary, rather than an implementation API.

```mermaid
flowchart TD
  C[Scripts, orders and hard constraints] --> G[Eligible intents and targets]
  P[Perception and NPC memory] --> G
  G --> U[Utility selection with commitment rules]
  U --> E[Small execution tree]
  E --> A[Authoritative action services]
  A --> W[Committed world state]
  W --> P
  W --> C
```

**Eligibility precedes preference.** An Off NPC, forbidden target, unavailable
ability or quest-controlled actor must not become eligible because its score is
large. Hard constraints need explicit reasons. Priority classes can organize
remaining behaviors, without pretending that invalid actions are merely
undesirable.

**An intent includes its target.** Follow whom, investigate where, return to
which post, heal which ally? Candidate discovery and factual observations should
be separate from pure scoring, so evaluation neither changes the world nor
repeats expensive spatial searches for every factor.

**Execution retains progress.** A return-to-post intent might approach a door,
request its ordinary scripted Use, continue if permitted, then face the assigned
direction. A refusal is an action result requiring failure/fallback handling.
Reconsidering utility must not reset that sequence on every update. Actions need
explicit start, progress, completion, failure and cancellation semantics,
including movement/reservation cleanup.

**NPC knowledge needs its own scope.** Observations, remembered threats, an order,
a current target and task progress belong to that NPC in that world. They should
not become module-wide script globals. Derived sensory caches can be rebuilt;
durable memory and progress may require persistence. Scripts can issue directives
through shared game services without owning a second competing movement system.
Perception must distinguish world truth from what an NPC knows: a nearby object
is not automatically detected through walls or stealth. Remembered sightings and
shared alerts need explicit ownership and expiry policies.

## Scoring and stability

Response curves can express that a guard increasingly values returning to its
post, or that a follower increasingly values closing distance. Piecewise curves
offer explicit tuning points. Comparable score scales and meaningful input ranges
make those curves useful for decisions.
[Graham's utility introduction](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf)
describes these curve and scale choices.

Multiplication deserves particular attention because the existing prototype uses
it. One factor of `0.8` yields `0.8`; three identical factors yield `0.512`.
Adding factors can penalize an action even when their values look favorable.
Geometric mean, compensated products and weighted sums behave differently;
neither averaging nor normalization automatically establishes correct semantics.
Our scoring convention should be judged against concrete scenarios before it
becomes a modding contract. Eligibility remains separate under every convention.
The [framework authors' compensation discussion](https://uintel-ecs.utilityworlds.com/Documentation/UtilityIntelligence/Considerations/#compensation-method)
documents the product penalty and alternative policies.

For reproducibility, a reasonable initial policy is highest valid utility,
stable ties and a switching margin or current-intent bonus. Seeded randomness
could later vary near-equivalent ambient choices. Every-update random selection
should not be the default. Commitment also needs exceptions: a vanished target,
script cancellation or incapacitation cannot wait for an ordinary cooldown.

The BT execution model matters as much as its node names: reactive versus
remembered sequence behavior, event aborts, re-entry and completion must be
defined. Small trees with explicit action state are easier to save and inspect
than unrestricted concurrent trees. Leaf action state does not require a second
general NPC state-machine framework.

## Server cost, persistence and authoring

The following are project-specific implications, not measured performance claims.

- **Separate cadences.** Simulation updates, task progress, utility reconsideration
  and original heartbeat events have different costs and compatibility roles.
  Relevant events can invalidate decisions; staggered deadlines and cached facts
  can distribute ordinary work. Event-driven execution still needs periodic
  updates for actions such as navigation and waiting.
- **Budget the expensive work.** With A agents, B behaviors, T candidate targets
  and F factors per choice, naive evaluation approaches A × B × T × F factor
  evaluations, in addition to sensing and pathfinding. Spatial query limits,
  path budgets and agent activation policies
  can dominate the selector's comparisons and need their own budgets. MMO capacity needs measurement
  in our server; an industry example supplies no transferable NPC-count guarantee.
- **Keep time coherent.** Current movement uses a development tile duration;
  script time advances 8× elapsed with a cap. The subsequent bounded
  [source module calendar](re/ORIGINAL_GENERATORS.md#saved-module-calendar) projects
  that saved clock from the reviewed origin; complete sleep/rest agendas remain
  unfinished. AI durations need declared units and a common world-time policy.
  One machine's wall-clock work budget must not change authoritative outcomes.
  Eventual turn-based combat must supply turn eligibility and action-point rules
  to the same behaviors; those rules belong to combat services, not utility scores.
- **Keep one writer.** Players, AI and scripts need consistent movement, occupancy,
  portal and eventual combat arbitration. Multiple NPCs approaching one tile or
  door introduce work beyond independent A* searches.
- **Persist durable state.** Save stable entity/behavior/node identities, necessary
  progress, orders, memory, due times and RNG state. Validate restored NPC occupancy
  before applying a checkpoint. AI definitions affecting behavior must contribute
  to content identity. Closures, ECS references and serialized function strings
  are unsuitable save data.
- **Preserve authority and privacy.** AI runs on the headless server in every mode.
  Clients receive permitted poses/actions for presentation. Debug score tables and
  hidden NPC knowledge should be privileged diagnostics, not ordinary public
  snapshots. Co-op must distinguish follower ownership and each NPC's perceived
  characters from the single-player assumptions in current code.
- **Make modding inspectable.** Named TS conditions/actions and versioned profile
  data can follow the script SDK's conventions. A useful inspector explains
  rejected candidates, input values, curve outputs, final scores, selected target,
  execution stage and interruption reason. Adding a behavior should not require
  editing every existing tree branch. A graph editor can follow a stable runtime.

The architecture choice therefore includes perception, action ownership and
debugging. A TypeScript library shortlist should wait for the execution,
serialization and cancellation contracts.

## Questions for further implementation

- Which behavior follows the owned patrol/return slice: following or competing
  noncombat needs? Combat introduces additional rule gaps.
- What is the exact precedence of original script vetoes, scripted directives,
  dialogue, player orders and autonomous choices?
- Which tree semantics and minimum node set are actually needed by that behavior?
- What score convention, commitment policy and deterministic tie rule should mods
  target?
- Which perception facts can be implemented and verified now, and which original
  behaviors remain explicitly unsupported?
- What common clock, NPC replication/checkpoint contract and activation policy
  should the first authoritative simulation expose?
- Which original Wine/Ghidra scenarios establish waypoint, hostility and script
  ordering fidelity independently of the modern reasoner?

These decisions can shape a bounded implementation plan without prematurely
promising complete combat AI, campaign compatibility or MMORPG scale.
