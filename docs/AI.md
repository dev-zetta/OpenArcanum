# Authoritative NPC AI

The initial AI slice combines Utility selection with small behavior trees.
Utility chooses an eligible intent and target; a tree executes that intent
through server-owned navigation. The owned workshop supplies patrol and
return-to-post behavior. Combat and original campaign AI are unfinished.

The next owned slice adds owner-only Follow, Wait and Patrol orders to the same
patroller. Companion integration passes automated and native Linux checks. It is an authored
pre-owned companion foundation; recruitment and original follower rules remain
unfinished.

The owned slice passes automated and native Linux validation. [Architecture research](AI_RESEARCH.md) records the source comparison
and rationale. This document describes the current code contract, rather than
claiming original-game fidelity or a measured server population.

## Ownership and decision flow

[AuthorityAi](../@openarcanum/agate/src/server/authority/AuthorityAi.ts) owns one
brain per explicitly opted-in NPC. The normal headless authority advances it
after player movement and script scheduling. The client renders committed NPC
positions and interpolated movement segments; it does not choose actions.
Historical ECS AI and combat demonstrations remain disabled.

Each brain keeps a stable object ID, committed tile, waypoint index, selected
intent/target, tree memory, next thinking deadline, navigation cooldown, active
movement segment and fault state. Shared definitions describe behavior; mutable
progress belongs to that NPC in that world. It is not stored in module-wide
script globals or process-global random state.

The base patrol selector considers return-to-post, patrol and idle. Eligibility is
separate from score: return-to-post applies outside the Manhattan-distance leash
and continues until home is reached; patrol applies within the leash when not
returning; idle remains available during navigation cooldown. The initial owned
profile uses fixed priorities. The generic kernel also supports named weighted
considerations and normalized scores for future behaviors.
Companion Follow and Wait orders constrain execution alongside this patrol
routine; they do not compete as ordinary low-priority patrol preferences.

## Typed kernel

The reusable source API is in
[`shared/ai`](../@openarcanum/agate/src/shared/ai/index.ts). These are internal
typed engine APIs, not a complete external-mod loading contract.

| API | Contract |
| --- | --- |
| `evaluateUtility(candidates, facts)` | Evaluates named eligibility gates before scoring. Eligible consideration scores lie in `[0, 1]`; positive weights produce a normalized weighted arithmetic mean. Invalid IDs, weights or scores reject. Callbacks must remain pure. |
| `selectUtility(evaluations, previous, nowMs, policy)` | Selects the highest eligible score, using candidate input order for stable ties. It retains a still-eligible selection during minimum commitment or until a challenger exceeds the switching margin. Losing eligibility bypasses retention. |
| `compileBehaviorTree(root)` | Validates stable unique node IDs and bounded tree structure. Supports sequence, selector, condition, wait and action nodes. |
| `createTreeMemory()` | Creates versioned execution memory without definition callbacks. Each NPC owns its own memory. |
| `tickBehaviorTree(tree, memory, context, options)` | Executes against explicit `nowMs`, facts and a host. Actions return `running`, `success` or `failure`. Sequences/selectors remember their active child rather than restarting earlier children on each update. A node budget yields `running` and reports exhaustion. |
| `abortBehaviorTree(tree, memory, context, reason)` | Clears active execution memory and calls active action abort hooks for cleanup. |
| `validateTreeMemory` / `validateUtilitySelection` | Validate detached saved progress against current node/intent identities and simulation time. Action state must be bounded plain JSON, without closures, object instances or ECS references. |

Current NPC trees are deliberately small. Return-to-post is one movement action.
Patrol tries a remembered sequence of move then wait, with a retry wait as the
selector fallback. Idle waits until another reconsideration. The authority uses
a 32-node execution budget per NPC tick. Budgeting navigation and sensing at
larger populations remains separate work.

## Authored profile schema

`rules/AiProfiles.json` is optional when no NPC opts into it. Its version-1
catalog has exact keys `format`, `version` and `profiles`. Each profile binds one
object source path to one namespaced profile ID. The NPC instance must declare a
matching `Npc.aiProfile`; an unbound opt-in or missing catalog rejects loading.
Original numeric `Npc.aiData` packet references do not implicitly enable AI.

The workshop's owned profile is:

```json
{
  "format": "openarcanum-ai-profiles",
  "version": 1,
  "profiles": [{
    "id": "workshop:patroller",
    "objectId": "Inventory workshop/Sector/0/0/Npc/owned-workshop-patroller.json",
    "home": [12, 10],
    "waypoints": [[11, 10], [11, 9], [12, 9], [12, 10]],
    "stepGameMs": 4000,
    "waypointWaitGameMs": 8000,
    "thinkGameMs": 2000,
    "leash": 3,
    "switchMargin": 0.15,
    "minCommitGameMs": 2000,
    "companion": {
      "ownerId": "0",
      "label": "Workshop patroller",
      "followDistance": 2,
      "commandRange": 32
    }
  }]
}
```

| Field | Validation / meaning |
| --- | --- |
| `id`, `objectId` | Unique profile ID and unique known NPC source path; the instance opt-in must match. IDs use `module:name` with lowercase names. |
| `home`, `waypoints` | Integer tile pairs on present, nonblocked terrain. There are 1–64 waypoints, each within the home leash. Dynamic occupants can still block a valid destination at runtime. |
| `stepGameMs` | Integer game milliseconds per tile, 80–600,000, divisible by 8. |
| `waypointWaitGameMs`, `minCommitGameMs` | Integer game milliseconds in `[0, 600000]`. |
| `thinkGameMs` | Integer game milliseconds in `[80, 600000]` between ordinary reconsiderations/retries. |
| `leash` | Manhattan tile distance in `[1, 32]`. Initial placement may be outside the leash but must be within 32 tiles of home. |
| `switchMargin` | Finite score difference in `[0, 1]` required to replace a still-eligible intention after its commitment period. |
| `companion` | Optional authored ownership/control declaration with exact keys `ownerId`, `label`, `followDistance` and `commandRange`. The owner must be a registered server actor; labels are nonempty and at most 80 characters; spacing is an integer in `[1, 3]` and command range in `[1, 32]`. The workshop binds actor `0`, spacing 2 and command range 32. Ordinary patrol-only profiles omit it. |

The catalog currently permits at most 128 profiles. This is an input bound,
not a tested concurrent-NPC capacity. Profile JSON participates in authoritative
content identity. Behavior definitions live in checked engine TS; changing
simulation semantics requires a corresponding rules/content-version decision.

## Clock, movement and cancellation

AI consumes the same logical game clock as
[ScriptEngine](SCRIPTING.md). It advances at 8× elapsed monotonic time with a
250 ms elapsed cap, and freezes during local pause and checkpoint IO. There is
no offline catch-up. The profile's 4,000 game ms tile duration is therefore
nominally 500 real ms; its 8,000 game ms waypoint wait is nominally one real
second. The player movement clock remains a separate development rule. This
does not implement the original calendar, speeds, fatigue costs or rest.

Navigation reserves its next destination tile, validates collision again before
arrival and respects another NPC's reservation and the player's next movement
tile. Diagonal steps also check both adjacent orthogonal tiles. Agents are
processed in stable source-path order, with at most one committed tile per NPC
per tick. This avoids catching up through newly occupied space; it is not a
complete crowd, fairness or cooperative-pathfinding algorithm.

NPC tile-bucket and location writes are preflighted and applied together. Task
work first updates a detached working brain; a task fault discards that work,
releases its reservation and stops that NPC with a diagnostic. Navigation
failure enters a bounded retry/cooldown path. Cancellation runs action cleanup
and removes pending movement rather than retaining an invisible reservation.

An NPC cannot continue while Off, Destroyed, inventory-owned, faulted, outside
the current map or actively owned by the current conversation. These authority
gates cancel its current tree and segment. A later permitted tick can reconsider
nonfaulted behavior. Pool reuse clears instance-only `aiProfile` declarations,
so a previous occupant cannot opt another NPC into autonomy.

## Owned companion orders

The optional `companion` profile block declares a pre-owned relationship;
it does not recruit an NPC. The controlling actor may request a private
`companions` view and issue `companion-order` with the target ID, one of
`follow`, `wait` or `patrol`, and the cached view's `expectedRevision`.
Commands retain protocol 3. The server derives ownership/leader from the
authenticated actor and authored profile; clients cannot supply a different
leader, destination coordinates, a profile or an arbitrary task.

The private view identifies owned companions, their labels/current orders and
per-order availability/reasons. The server rechecks ownership, range, pause,
script permission, Off/Destroyed state and active dialogue before accepting an
order. The workshop's command range is 32 Manhattan tiles. Repeated requests
still obey the ordinary command ID and revision rules. Public observers see NPC
poses rather than leader identity, order details, action capabilities or scores.

An order is distinct from its current Utility intent and tree. `follow` selects
reachable unoccupied goals near the moving owner, using spacing 2 in this
profile; it does not path onto the owner's occupied tile. Current collision,
reservations and blocked-route retries still apply. `wait` immediately cancels
the active task/reservation and anchors the committed tile. `patrol` resumes
the existing home/leash/waypoint routine. The initial order remains patrol.
Script/Off/dialogue gates cancel execution while retaining the order, so a
temporary gate does not silently change a follow order into patrol.

Each follow-step search tries at most eight deterministic spacing goals. A failed
batch advances a saved per-NPC search offset, so retries eventually consider the
remaining goals, including all twelve possibilities at spacing 3. Successful
steps and new orders reset the offset. The offset is validated on restore;
transient goal coordinates are rebuilt from the committed leader position.

Leader and companion references must still match the world's entity manager.
Companions must also retain their bound source path and profile. Removal,
replacement or pool reuse cancels the old task and reservation without writing
to the replacement's coordinates or tile occupancy. Restore rejects stale
instance identities before preparing placement writes.

The ownership declaration participates in content identity. Schema 9 stores
the selected order and wait anchor separately from transient intent, segment
and tree progress; the AI subdocument uses version 2. Restore validates them
against the current profile and world before applying any placement. This
foundation does not implement recruitment, Charisma/alignment checks, leaving,
party membership, equipment/XP sharing, cross-map following or combat commands.

## Script compatibility boundary

A live original Heartbeat attachment controls permission for default AI.
An enabled hook initially blocks autonomy until a successful invocation returns
`RunDefault`. `SkipDefault` blocks it until a later permitting heartbeat;
an empty or removed slot permits it. Unsupported hooks and script-scheduler
faults fail closed. Saved permission records the ID of the hook that produced
it. Replacing that hook invalidates its previous permission immediately; a
reviewed replacement must return its own `RunDefault`, and an unreviewed
replacement remains inactive.

This is the initial compatibility boundary, not complete event fidelity.
FirstHeartbeat, WillKOS, combat events, authored movement overrides and the
remaining AI-related script operations need their own verified integration.
Original attack/follow/walk/run operations must eventually use authoritative
services rather than bypassing them through direct ECS writes. The existing
Bates guard heartbeat remains a scripting witness; it does not enable retail
patrol, hostility or combat AI.

## Replication, checkpoints and diagnostics

Protocol **3** adds committed opted-in NPC poses and movement segments for
presentation. AI selection, score tables, private memory and faults are available
through the server-side `AuthorityAi.diagnostics()` method, not ordinary public
snapshots. No client command selects a profile, writes an intent or replaces a
tree.

Snapshots retain an ordered `revision` and add `mutationRevision`, an integer
floor no greater than `revision`. NPC pose/interpolation publications advance
the ordered revision without advancing this floor. Ordinary world, inventory,
script and pause mutations advance both. Cached interaction revisions are
accepted within `[mutationRevision, revision]`, so idle NPC motion alone does
not constantly invalidate private inventory or dialogue views. Actions still
recheck their actual range, target, possession and other current preconditions;
this revision window is not permission to use stale gameplay facts.

Checkpoint schema **9**, rules
`movement-doors-ownership-attributes-weight-scripts-ai-companions-v13`, saves NPC positions,
intent/target, waypoint progress, tree memory, movement segments and due times
alongside the shared script clock and existing script RNG/timers. The first AI
slice uses stable ties and no random selection; it introduces no separate AI RNG.
Reservations derive from saved movement segments. Restoration checks matching
clock/content, stable identities, current tree definitions, valid progress and
candidate NPC/player occupancy and reservations before applying state.
Older development saves are incompatible.

Pause is a host capability rather than saved AI state. Teardown disposes brains
and the script runtime. Checkpoint loading advances the presentation epoch so
old client events do not revive an earlier session's behavior.

## Owned scenario and limits

The [workshop patroller](../examples/inventory-workshop/README.md) starts at
`(8, 10)`, four Manhattan tiles from its `(12, 10)` home. It first returns to its
post, then visits the four authored waypoints with waits. It has separate teal
Stand/Walk artwork. The ochre guide remains stationary and retains its existing
quest and scripted-door visibility scenario. Only the patroller opts into AI;
retail NPCs remain outside this profile.

Original AI packet conversion now validates 17 signed int32 fields and explicit
0/1 portal permission. Tests compare all 41 locally supplied packets when the
private archive is present. These repairs preserve data; they do not implement
those packets' fleeing, recruitment, reaction, spell or portal behavior.

Combat, original follower rules, sight/hearing, stealth, faction/reaction rules,
day/night schedules, multi-map agendas, general mod loading and measured MMO
scalability remain unfinished. Original Wine/Ghidra behavior comparisons are
still needed before claiming parity for any recreated AI rule.

## Verification

The previous October 14 patrol delivery passed **685 Node tests**, **87 native UI tests / 755
assertions**, strict TS7 checks across **468 authored source/declaration files**
plus **2,399 private converted scripts**, and the production build.

Native checks witness return-to-post, animated walking, waypoint waits while the
player is idle, pause, mid-segment save/load, correct tile occupancy, owner/observer
convergence, private AI state and clean session teardown. Existing workshop/Bates
gameplay and original/owned scripting regressions, startup and renderer pixel
checks also pass, with no application errors or failed resource requests.
The renderer reports `glError: 0`. Local evidence and a machine-readable summary
are under ignored `local-data/test-results/2026-10-14-ai/`.

Run the owned module with `npm run start:workshop`. To run the focused native
scenario on a graphical desktop after building:

```sh
node scripts/workshop-launch.cts --smoke-game --smoke-ai --show --game-lifecycle
```

These checks establish the owned behavior and tested Linux desktop boundary;
they do not establish original campaign AI, other platforms or an MMO population.
## Companion verification

The companion delivery passes **712 Node tests**, **90 native UI tests / 773
assertions**, strict TS7 checks across **476 authored source/declaration files**
plus **2,399 private converted scripts**, and the production build. The earlier
counts above describe the preceding patrol slice.

Native controls exercise Follow, Wait during movement, stationary spacing,
moving leaders, pause, schema 9 save/load with restored order and private view,
patrol resumption, observer privacy, collision and teardown. The full owned
workshop/Bates gameplay and scripting regressions also pass with no application
errors or failed resource requests. Renderer pixel checks report `glError: 0`.
Reports and `verification-summary.json` are private under
`local-data/test-results/2026-10-14-companions/`.

After building, run the focused scenario on a graphical desktop with:

```sh
node scripts/workshop-launch.cts --smoke-game --smoke-follow --show --game-lifecycle
```

For normal play, run `npm run start:workshop` and use the **Companions** panel.
