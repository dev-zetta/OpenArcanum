# Changelog

Day-by-day retrospective of the available Git history. Historical dates use the
original author timestamp converted to **Europe/Prague**; days without commits
are omitted. Entries describe recorded source snapshots and integration work,
not verified feature completion or the exact date every line was written.
Current implementation entries also include local work in progress, with verification scope stated separately.

All 77 historical commits from the Electron, asset-db and asset-converter
repositories are included. Links use their rewritten canonical hashes. The
converter's unmerged GlobalConverter history is included. Asset-database entries
document historical work whose retail-derived payloads are excluded from this
source publication. See [HISTORY](docs/HISTORY.md) for provenance and filtering.

## 2027-01-02

- Enabled immediate mid-stride movement and action interruption across both the
  authoritative multiplayer server and client renderer. Clicking a new ground
  tile, door, container, ground item, conversation target, or combat target now
  immediately supersedes active movement and cancels uncommitted pre-impact
  melee windups instead of rejecting with `BUSY`, while refunding unwalked
  Turn-Based AP/Fatigue steps, smoothly blending 180-degree direction reversals,
  and immediately halting NPC/follower pursuit tweens on hit, death, stun,
  dialogue, or `"wait"` / `"back-off"` orders. Verified across isolated unit
  suites, 6-bot `good-wifi` UDP co-op swarm runs, and recorded WebGPU Electron
  bot playtests.

- Reorganized repository layout by removing unused vendored bundles, moving
  specialized TypeScript configs into `config/tsconfig/`, moving 123
  `ORIGINAL_*` reverse-engineering specs into `docs/re/`, and grouping flat
  tooling and desktop verification files into `scripts/{build,import,launch,package,verify}/`
  and `ember-electron/{tests,smoke}/`.

- Ported the restored 2000–2002 `arcanum.sierra.com` static archive into
  `data/arcanum1/` with a localized steampunk `WebArchiveModal` main-menu
  Easter egg and animated creature GIFs.

## 2026-11-19

- Enabled native decay for the original starting clothing after a corpse drop.
  Verified dagger decay inside a junk pile and after a singleton redrop, including
  saving and reloading the destroyed dagger state.

- Fixed cleanup of a standalone player corpse with the original dagger equipped.
  The cleanup clears the weapon slot and drops the dagger through the native
  inventory path. Checkpoints preserve the dropped dagger after corpse and blood decay.

- Added standalone dead-state checkpoints for the original death and blood
  animations, corpse flags, and pending or completed decay.

- Added original animated blood and its decay timer to standalone player
  deaths. Loading a pre-fight checkpoint removes the blood with the corpse.

- Completed lethal Electrical Shield retaliation in standalone combat. A
  lethal hit retires the player's strike and runs the original Dying hook,
  death animation and corpse handling.

- Enabled Electrical Shield on independently enrolled campaign NPCs. Small
  Mystic Leather Armour strikes back at the melee attacker on a landed hit.

- Scaled the magic and technological armor bonuses of independent NPCs using
  the wearer's current aptitude and the original sector adjustment.

- Applied equipped mundane armor to independent campaign NPCs. Armor class
  can turn a melee strike into a miss, and armor resistance applies to landed
  melee and scripted health and fatigue damage.

## 2026-11-18

- Resolved Dodge in the primary original NPC attack path. A dodged bow shot
  remains a miss, spends its ammunition, and gives the player private feedback.

- Added private Dodge feedback to the original paired melee encounter, including
  when the player dodges the defender's counterattack.

- Added private combat feedback naming the original NPC that dodges a melee
  attack. The message follows the committed strike-frame snapshot.

- Added Dodge rolls to independent melee. A successful dodge at the strike
  frame prevents both damage channels and the body's hit reaction.

- Enabled melee targeting and body reactions for enrolled original NPCs
  outside the dedicated spell-effect target set.

- Enabled nonlethal scripted health and fatigue hits on explicitly enrolled
  imported NPC bodies. A damaging hit cancels the recipient's queued turn in
  the same transaction and retains its recovery events through save/load.

- Applied the shared wounded retreat policy to the declared imported Native
  combat actor. Its original placement supplies the post and its existing
  scheduler owns the return route and save/load.

- Added optional retaliation windows for authored NPC combat AI. Each NPC
  remembers its own last damaging hostile hit across save and load.

- Added a configurable wounded retreat to authored combat AI. The Combat
  workshop partner falls back to its post and can defend it in melee.

- Added opt-in hit staggers to authored combat actors. The Combat workshop
  sparring partner now loses its swing when hit and recovers independently.

- Added independent initial NPC body registration, canonical facing and original
  SCR133 through editable TS. Validated ART, client body projection and saved
  queued turns share the existing scheduler with Sogg's follower queue. Damage,
  AI and destruction retain their separate owners. See
  [NPC bodies](docs/re/ORIGINAL_NPC_BODIES.md).

- Added independent Source NPC resource coordination for scripted HP/fatigue
  healing and native timed recovery without a Native combat peer or NPC
  movement/agenda owner. Recovery events retain their actual per-actor binding
  across save/load; original imported injuries do not invent timers. General
  damage, reactions and party resting remain open. See
  [NPC resources](docs/re/ORIGINAL_NPC_RESOURCES.md).
- Routed critical-hit interruption of a defender's queued goal53 turn through
  its existing animation cleanup owner, retaining the selected PC release and
  an exact consumed-word proof. Restoring a resulting NPC knockdown now retains
  the declared defender and its actual scheduler/allocation ownership.

- Added genuine selected-defender observations for PC approach, facing and
  initial strike artwork, plus PC-owned planning and muted sound services.
  Generator registry refreshes preserve active standalone attack pins. Stance
  checkpoint2 retains the original unarmed item-trigger source and rejects a
  foreign actor handle. Independent damage/reactions and long-route
  responsiveness remain open. See [player combat](docs/re/ORIGINAL_PLAYER_COMBAT.md#selected-target-approach-and-strike-initiation-2026-11-18).

- Enroll world-owned Source NPC experience pools from genuine startup metadata,
  expose their current values to defender reads, and restore them atomically
  with the Source generation. World91/rules211 add the standalone ledger;
  Native worlds keep their existing single ledger checkpoint. Verify seed
  values, invalid roster rejection and restore rollback with bounded test memory.
  General independent damage/XP execution remains in progress.

- Handle duplicate and replacement fresh PC Attack18 requests through actual
  common root operands and reverse cleanup, retaining the old allocation on
  duplicate refusal or transaction rollback. Recover4364D0 with Ghidra as a
  same-tile crowd resolver, preserving native ordering and legacy branches.
  Rules210; general independent strike/damage/reactions remain in progress.
  Retain a slow-strike CPU profile; no performance improvement is claimed.

- Move PC attack request and strike/cleanup physical services onto the actual
  PC combat factory. Construct and reverse-clean fresh requests against three
  independent Source NPCs without a Native peer, including a Source NPC Motion
  world with no NPC attack declaration. Preserve request/cancel rollback and
  reject unfinished standalone attack saves. Rules209; general selected-target
  damage/reactions and public combat selection remain unfinished.

- Verify the independent defender reader through an authenticated player Attack,
  original approach/animation, damage and XP, Cancel, Save/Load and fresh-process
  continuation. Refresh1330/1338 with separate current-API candidates and no
  heartbeat exclusions; preserve their previous editable sources.
  This closes a strike integration gate, not general independent combat or
  real-time performance acceptance.

- Add an independent, call-scoped Source defender reader for current resources,
  flags, artwork, position and canonical worn items. Player strike field reads
  use it without borrowing an NPC attacker's input runtime. Real-data checks
  cover Sogg and two other NPCs, scope expiry, fault rollback and Native read
  parity. Correct PC checkpoint placement ownership in worlds with Source NPC
  Motion. General independent attack execution and damage remain unfinished.

- Share immutable numeric object-field lookup between format readers and the
  attack input service. Preserve original IDs, storage types, inheritance and
  schema gaps without borrowing NPC gameplay state. This is preparation for
  independent Source player attacks; their general execution remains unfinished.

- Enable standalone Source combat Run, original fatigue debits, exhaustion,
  FallDown and GetUp through the player’s own authoritative lifecycle. Retain
  generator registration leases and validate recovered player checkpoints with
  original collision rules. Rules208 identifies the change. See
  [standalone fatigue](docs/re/ORIGINAL_PC_EXHAUSTION.md#standalone-source-running-and-fatigue-2026-11-18).

- Profile standalone combat walking and reject a raw-validation batching
  experiment that shows no meaningful speedup. Restore the engine unchanged;
  record the benchmark identity limitation and remaining performance gate in
  [combat performance](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#standalone-combat-walk-raw-batch-experiment-2026-11-18).

- Enable standalone Source player combat walking through original Walk7,
  path-turn53 and movement5. Retire and restore combat idle transactionally,
  retain stance during motion, observe actual follower artwork, and renew
  movement references during original generator births. Validate Sogg's
  admitted NoFlee/Social flags in resource planning. Rules207 identifies the
  change. Combat Run, active movement saves and longer-route performance remain
  open. See [combat walking](docs/re/ORIGINAL_PC_NATIVE_MOVEMENT.md#standalone-combat-walking-2026-11-18).

## 2026-11-17

- Support the controlled Source PC's unarmed combat stance without a Native
  NPC participant. Run the original enter/exit transitions, combat idle, ART
  and physical updates through the actual player/world services. Original
  scripted dialogue can leave this stance transactionally. Save standalone
  stance and idle provenance in PC checkpoint version 3; world schema 90 and
  rules 206 reject incompatible saves. See
  [standalone stance](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#standalone-player-combat-stance-2026-11-17).

- Expose original4B3D90 combat-exit eligibility through a player-only Source
  read scope and the actual server vicinity services. Preserve native role
  checks, loaded NPC focus/fighting checks, goal19 refusal and transactional
  read cleanup. Source dialogue now uses this decision; an independent stance
  writer remains a subsequent milestone. Rules205 identifies the change. See
  [eligibility](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#source-player-combat-exit-decision-2026-11-17).

- Let Source scripted dialogue interrupt actual standalone PC Walk/Run and
  retire its route in the same transaction. Keep the accepted location and
  screen offset while restoring Stand/frame0 and queuing facing. Idle motion
  checkpoint2 saves that offset; Source Ground/Light restoration uses it.
  Native idle placement remains centered. Rules204 identifies the change.
  See [player interruption](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#player-walking-interruption-2026-11-17).

- Keep recurring Follow callbacks healthy while an NPC waits at a door. Allow
  Source dialogue to cancel that genuine waiting task before opening, with
  transactional undo and checkpoint restoration; preserve an explicit refusal
  once the door action is executing. Exercise Sogg’s original inn door and
  actual Follow traversal. Rules203 identifies the change. See
  [door navigation](docs/re/ORIGINAL_FOLLOWERS.md#waiting-door-dialogue-and-recurrence-2026-11-17).

- Allow Source conversations to interrupt genuine pending and moving hybrid
  Follow work transactionally. Preserve the NPC’s physical offset while
  restoring Stand and queuing actual facing. Compose cleanup, Party changes
  and rotation in one AI update; verify original Sogg dialogue, committed undo
  and active-turn restore. Rules202 pins the change. See
  [follower interruption](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#follower-conversation-interruption-2026-11-17).

- Enable original Source Talk and Dialog9 through independent player/NPC
  lifecycle owners. Preserve current Social hostility checks, real actor
  facing, authenticated private pages and transactional rollback. Exercise
  Sogg’s original recruitment through the actual client session without a
  combat participant. Missing pose, cleanup and audio owners still refuse
  explicitly. Rules201 pins the change. See
  [Source conversations](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#independent-source-conversation-lifecycle-2026-11-17).

- Add independent Source player dialogue interruption and queued facing through
  the real player motion owner. Save active turns in a versioned PC payload
  joined to actual References and common scheduler cells; retain rollback,
  pause and restore behavior without creating a combat participant. Rules200
  identifies the change. Full Source conversation opening remains unfinished.
  See [Source player turns](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#independent-source-player-interruption-and-turning-2026-11-17).

- Execute original NPC dialogue admission through an independent Source owner.
  Read pending Social flags and genuine actor/scheduler inputs, interrupt
  enrolled goal53 turns transactionally, and preserve pending Follow requests
  until their defining cleanup is supported. Keep the existing full dialogue
  lifecycle guard and Native defender owner. Accept Sogg’s existing82+71
  resource profile in the client, preserving roster and timeline checks.
  Rules199 pins the change; full
  public multi-NPC Talk remains unfinished. See
  [Source NPC admission](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#independent-source-npc-admission-2026-11-17).

- Add shared actor-state inputs for all admitted Source resource profiles.
  Preserve actual NoFlee/C2 flag words, canonical life, Script Off and location;
  authenticate current physical words through the original Resource binding.
  Use the shared read for follower facing and Native dialogue lifecycle checks
  while retaining separate execution-profile gates. Rules198 pins the change;
  independent multi-NPC dialogue remains unfinished. See
  [Source actor inputs](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#shared-source-actor-inputs-2026-11-17).

- Share the original goal53 request sequence between PC dialogue facing and
  queued NPC turns. Preserve the second main-goal query and return native0
  when PC turn registration fails. Keep facing asynchronous and retain each
  actor owner's allocation, rotation and rollback machinery. Rules197 pins
  this behavior; broader multi-NPC dialogue inputs remain in progress. See
  [turn request semantics](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md#shared-original-turn-requests-2026-11-17).

- Connect original Sogg follower warnings and departure text to live admission,
  attachment-31 overrides, queued facing and the dedicated bubble channel.
  Preserve the original silent audio fields, transactional publication and
  fresh presentation sessions after load. Resolve examined names lazily and
  clear stale bubbles for native empty text. Protocol49 and rules196 identify
  the change; full native NPC AI and voiced dialogue remain open. See
  [live follower speech](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md#live-source-follower-speech-2026-11-17).

- Compose Party transitions and genuine queued follower facing in one final AI
  candidate. Validate retained turn cells during their initial delay, preserve
  the sealed movement tape, and reject competing original movement requests.
  Exercise real Sogg registration, native word setters, committed undo and a
  post-apply fault across ten owners. Rules195 updates content identity; live
  warning/departure text, bubbles and audio remain open. See
  [Party/facing transactions](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md#party-changes-and-queued-facing-in-one-transaction-2026-11-17).

- Execute genuine queued Source follower facing through the shared animation
  scheduler while keeping the AI pose authoritative. Adopt the current idle
  facing after real Follow movement and departure, commit/undo native cache and
  pose changes together, validate active-turn save coherence and preserve
  deterministic fresh continuation. Reconstruct both critter flag words from
  their shared converted set. Rules194 updates content identity; live speech
  and same-draft party/facing composition remain open. See
  [queued follower facing](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md#native-queued-follower-facing-2026-11-17).

- Capture byte-verified standing art for recruitable Source Sogg independently
  of combat assets. Add a standing-only NPC importer with preserved edits and
  candidate reimports, retain the genuine clip in the follower runtime and
  include its identity in checkpoint compatibility. Verify the original MOB/PRO,
  standing ART and all eight atlas directions. Rules193 updates content identity;
  queued turning and live follower speech remain open. See
  [standing-art admission](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md#follower-standing-art-admission-2026-11-17).

- Project Source follower art identities from accepted Stand/Walk/Run poses.
  Preserve the imported Visual and source body/palette selectors, expose the
  same word to Ground queries and passive planning, and reject overlapping
  AI/Native word owners. Verify real Sogg Run frames, paused save/load and
  identical fresh-server continuation across54 checkpoint sections. Rules192
  changes content identity; queued follower-facing ownership remains open.
  See [art projection scope](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md#source-follower-art-projection-2026-11-17).

- Share the original physical speech-facing prelude between the Source Lukan
  and Native dialogue hosts. Preserve dead/main-goal skips, priority3 ordering
  and ignored native refusal returns; remove the Lukan host's extra live-only
  rejection. Verify a real queued NPC turn through normal frames and exact
  active/completed checkpoint restoration. Refresh the client speech lifecycle
  fixture to use the current protocol constant. Rules191 updates content identity;
  follower-facing ownership and live follower speech remain open. See
  [shared facing scope](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md#shared-physical-speech-prelude-2026-11-17).

- Implement original follower warning/departure text selection: native speaking
  admission, distinct reason ranges, lazy context ordering, NPC overrides,
  gender-specific MES and transactional RNG ports. Preserve original audio IDs
  and distinguish empty native results from unsupported content faults.
  Verify owned kernels and160 private original-text cases. The live follower
  profile remains muted pending genuine queued facing and presentation;
  see [speech selection scope](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md#speech-selection-2026-11-17).

- Integrate saved automatic follower loyalty into the authoritative hybrid AI.
  Use genuine Follow/main-goal state, canonical Sogg resources and shared
  timer/Social/Party transactions; preserve pause, rollback and stale-view
  rejection. Store timers in AI7 and update content rules190. Coalesce repeated
  movement frames into one final object-light placement while retaining the
  full spatial journal. Verify focused Source recruitment, automatic warning
  state/departure and actual Follow behavior. Warning speech, complete native
  orchestration and full-world replay remain open; see
  [follower scope and diagnostics](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md#automatic-hybrid-runtime-2026-11-17).

- Implement the native follower noncombat branch with wait/main-goal gates,
  ignored-capacity admission, refused-departure continuation and distinct
  warning/departure callbacks. Add transactional Source admission and voluntary
  departure, keeping Jilted separate from the waiting-timeout reaction penalty.
  Nested party operations now expose membership flags immediately. Rules189
  changes content identity; saved formats retain their versions. Fresh Ghidra
  evidence confirms the existing near-goal wait, including true/false row
  ordering; automatic event10 and speech integration remain open. See
  [follower loyalty](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md).

- Implement the original follower leader-warning primitive with native lazy
  bypasses, reaction/alignment thresholds and marker consumption. Make negative
  reaction markers immediately visible in shared transactions and preserve
  later re-arming without resurrecting consumed effects at commit. Verify
  owned authority behavior and a real Sogg primitive/save replay against fresh
  Ghidra exports. Rules188 changes content identity; automatic NPC scheduling,
  departures and warning speech remain subsequent work. See
  [follower loyalty](docs/re/ORIGINAL_FOLLOWER_LOYALTY.md).

- Apply original quest alignment rewards with signed32 addition, native bounds
  and direct-follower leader/good/bad recheck flags. Preserve reaction flags
  and no-op flag allocations, roll back with quest XP, and validate saved
  alignment against ordered quest-award history. Rules187 updates development
  content identity; checkpoint and protocol formats stay unchanged. This
  removes the alignment blocker for98 source quest definitions, not all their
  campaign dependencies or later NPC AI reactions.

- Preserve the recovering PC's actual GetUp frame and scheduler binding when
  NPC bow attack selection draws a noncombat target into combat. Resolve idle
  queries using that target's63 header, including in-place62→63 recovery.
  Verify entry rollback and subsequent lethal-arrow/default/veto behavior.
  Rules186 changes development content identity; checkpoint formats remain
  World89/Native25/PC-death3 with protocol48. Impact-time entry after recovery
  begins during an existing arrow flight remains separate work.

- Qualify real NPC lethal arrows during GetUp reached through FallDown's
  in-place frame replacement. Verify initialized62/current63 identity, default
  death and Dying veto, seven-owner rollback, 54-section checkpoints, fresh
  server continuation and dead recovery timer expiry. Existing runtime behavior
  handles this path; no engine formats or content identity change. Noncombat
  GetUp entry and fatigue recollapse remain separate work.

## 2026-11-16

- Handle real NPC arrows during initialized GetUp63 with combat mode enabled
  and positive remaining fatigue. Join combat exit, original GetUp word/offset
  cleanup and projectile effects in one transaction; select death ART from
  Stand. A Dying veto retains recovery and can finish as dead ready Stand.
  Verify rollback, default/veto checkpoints, fresh continuation and dead timer
  expiry. World89, Native25, PC-death schema3 and protocol48 retain their formats;
  rules185 rejects earlier development saves. See
  [incoming arrows](docs/re/ORIGINAL_PC_UNCONSCIOUS_DEATH.md#incoming-arrows).
- Join lethal NPC arrows, the unconscious player's combat exit and its fallen
  body in one authoritative spatial/light transaction. Preserve FallDown while
  clearing default-death combat selectors; a Dying veto retains combat mode and
  ready artwork. Verify falling/prone rollback, warm/fresh checkpoints and dead
  timer expiry. World89, Native25, PC-death schema3 and protocol48 retain their
  formats; rules184 rejects earlier development saves. See
  [incoming arrows](docs/re/ORIGINAL_PC_UNCONSCIOUS_DEATH.md#incoming-arrows).
- Handle lethal scripted HP damage after exhaustion queues62 and before its
  first body word. Retire the actual pending allocation and select death ART
  from Stand; a Dying veto preserves the independent FallDown. Verify rollback,
  default/veto checkpoints, fresh continuation and dead timer expiry. World89,
  Native25, PC-death schema3 and protocol48 retain their formats; rules183
  rejects earlier development saves. See
  [pending FallDown death](docs/re/ORIGINAL_PC_UNCONSCIOUS_DEATH.md#death-before-falldown-begins).
- Connect the real NPC bow's lethal damage to death of the selected noncombat,
  unconscious player. Join the unchanged fallen-body handoff and projectile
  motion in one spatial receipt; preserve Dying veto, rollback and checkpoints.
  Keep combat-exit and changing-artwork impact combinations gated. World89,
  Native25, PC-death schema3 and protocol48 retain their formats; rules182
  rejects earlier development saves. See
  [incoming arrows](docs/re/ORIGINAL_PC_UNCONSCIOUS_DEATH.md#incoming-arrows).
- Handle lethal scripted HP damage during in-place62→63 recovery using the
  current GetUp frame's cleanup, while preserving initialized62 DATA. Default
  death restores standing before selecting death ART; a Dying12 veto retains
  the independent recovery allocation. Verify pending/running cases, rollback
  and fresh checkpoints. World89/Native25, PC-death schema3 and protocol48
  retain their formats; rules181 rejects earlier development saves. See
  [death during recovery](docs/re/ORIGINAL_PC_UNCONSCIOUS_DEATH.md).
- Support negative scripted fatigue damage that wakes the selected player while
  FallDown62 is pending or running. Preserve its allocation and initialized DATA
  while its original terminal check replaces62 with GetUp63; do not issue the
  separate healing constructor. Verify rollback, checkpoints, pause and standing
  completion. Keep direct wake from a retired prone body gated, with explicit
  healing available. World89/Native25 and protocol48 retain their formats;
  rules180 rejects earlier development saves. See
  [player exhaustion and recovery](docs/re/ORIGINAL_PC_EXHAUSTION.md).
- Finish the paused unconscious-death verification: ten original-data replays,
  463 focused regressions and a complete production build. Preserve separately
  authored desktop recording changes and unchanged original game/script data.
- Support lethal scripted HP damage during pending and active GetUp63. Run its
  actual standing cleanup before death31 selects ART; retain the separate GetUp
  on a Dying12 veto and let it finish without corpse effects. Verify rollback,
  malformed-save rejection, pause and fresh-server continuation, including dead
  recovery-event expiry. Keep World89/Native25, PC-death schema3 and protocol48;
  rules179 rejects earlier development saves. See
  [unconscious death and recovery](docs/re/ORIGINAL_PC_UNCONSCIOUS_DEATH.md).

## 2026-11-15

- Support lethal scripted HP damage on the selected unconscious player during
  FallDown or after it finishes. Transfer the existing body to the original
  death31 fallen branch, preserving its frame-AID sentinel; a Dying12 veto
  retains its independent knockdown instead. Keep negative fatigue, expire the
  original recovery event without healing dead actors, and preserve both
  outcomes through rollback and fresh checkpoints. World89, Native25,
  PC-death schema3 and rules178 reject older development saves; protocol48
  retains its format. Incoming fatal combat combinations remain open.
  See [unconscious death](docs/re/ORIGINAL_PC_UNCONSCIOUS_DEATH.md).
- Let the selected Native NPC's real arrows damage an unconscious player while
  preserving FallDown/prone artwork. Implement combat entry's original CanAct
  false return and read actual player goal slots during impact notification.
  Allow GetUp to retain independent foreground damage goals after constructor
  arbitration. Verify rollback, unconscious checkpoints and saved recovery.
  Keep World88/Native24 and protocol48; rules177 reject earlier development
  saves. Other unconscious melee, critical and death combinations remain open.
  See [player exhaustion](docs/re/ORIGINAL_PC_EXHAUSTION.md).
- Support nonfatal scripted damage and healing on the selected unconscious
  player, preserving falling/prone artwork and the original recovery deadline.
  Heal through zero without waking, then construct GetUp when fatigue becomes
  positive. Let further exhaustion interrupt GetUp and start FallDown again.
  Verify negative-fatigue checkpoints, seven-owner rollback and fresh-load
  standing completion. Keep World88/Native24 and protocol48; rules176 reject
  earlier development saves. Combat damage and lethal scripted damage while
  unconscious remain gated. See [player exhaustion](docs/re/ORIGINAL_PC_EXHAUSTION.md).
- Allow genuine fatigue recovery to interrupt an unfinished player FallDown62
  through the original equal-priority constructor and defining cleanup. Cancel
  the old allocation/event and transfer its visible body to a separately
  initialized GetUp63 in the same transaction. Verify rollback, saved GetUp
  completion and the existing prone-recovery path. Keep World88/Native24 and
  protocol48; rules175 reject earlier development saves.
- Implement selected player running exhaustion through original movement
  retirement, FallDown, saved unconscious prone state and idle fatigue recovery.
  Recover through a separately initialized GetUp63, including save/load during
  its animation and normal standing/combat-exit cleanup. Verify seven-owner
  undo and late-fault rollback at both transitions,54-section checkpoints and
  invalid-save rejection. Confirm the recovery call chain in Ghidra. World88,
  Native24 and rules174 reject older saves; protocol48 retains its format.
  Spell cancellation, worn triggers and other unconsciousness paths remain
  gated. See [player exhaustion](docs/re/ORIGINAL_PC_EXHAUSTION.md).
- Share the original ordered absolute-fatigue setter between PC and NPC
  Resource writers. Add17 focused cases for exhaustion side-effect ordering,
  recovery, prototype guards and transactional failures. Revalidate eight
  original function bodies against the executable. Live zero-fatigue
  transitions remain gated pending their complete spell, equipment, knockdown
  and turn integration; this adds no save-format change.
- Add conscious realtime combat running through the selected player's actual
  native fatigue setter and type8 recovery event. Preserve the original counter
  and deadline through fresh-server checkpoints; verify a30-to29 debit,
  seven-owner undo and late-fault rollback, and moving recovery back to30.
  Let the original planner handle native destinations, including the player's
  occupied tile. Construct the real combat idle goal after movement retires.
  Verify centered completion, public combat exit and forward/reverse effects
  on the combat-ready running body. World87/Native23 and rules173 reject older
  development saves; protocol48 retains its format. Exhaustion and movement
  lifecycle cancellation remain unfinished. See [player running fatigue](docs/re/ORIGINAL_PC_RUNNING_FATIGUE.md).
- Fix a scripted dialogue fault reproduced with the frozen previous engine.
  A stationary PC53 cleanup can supply target reads in the same World and
  draft; the finalizer joins the genuine PC and speaker word owners around
  one light/overlay candidate. Independent pending walking remains refused.
- Connect public noncombat Walk7/Run4 to the genuine shared native scheduler,
  path bank and PC body in the declared Source Native profile. Retarget without
  replacing the common allocation or deadline; preserve Run4's initialized
  frame40 and failure6's real parent. Path turns retain the moving body's gait,
  frame and offsets. Inventory-speed notifications mark the actual movement
  slot with flag80, with committed undo preserving the checkpoint sections.
- Preserve moving bodies in World86/Native22 checkpoints and rules172 content
  identity; reject older development layouts. Protocol48 retains its format.
  Verify real crossings, completion, pause, retargeting, same-server restoration
  and walking continuation across fresh-server loads using original data.
- Verify the actual retail agent heartbeat interrupting a moving PC, including
  undo and a fault after physical cleanup across six observed owners. Keep
  project-local scratch files and existing resource limits; split long replays
  through unmodified checkpoints. Combat movement,
  broader interaction approaches and visual qualification remain open. See
  [native player movement](docs/re/ORIGINAL_PC_NATIVE_MOVEMENT.md).
- Fix the simulation stopping when Invigorator expires on a running player.
  The effect scale gate now accepts authenticated selected-player Walk/Run
  frames, following the original race selector independently of animation.
  Preserve the full original timer across checkpoint-linked movement; resume
  the unmodified pre-expiry checkpoint with the correction and verify effect
  removal, reverse playback and continued movement. Keep the failed previous
  candidate as diagnostic evidence; no checkpoint layout changes are needed.

## 2026-11-14

- Join native item-spell batch queries to the actual executing goal and the
  committed frames of other retained goals. Include those owned payloads in
  final PC action arbitration. Verify mixed Salve/Invigorator execution, the
  native refusal of two pending Invigorators, queue undo/fault and same/fresh
  checkpoint restoration. Keep the player casting-busy rule. Rules171 changes
  content identity; World85, Native21 and protocol48 keep their formats.
  See [item-spell batches](docs/re/ORIGINAL_SPELL_BATCHES.md).

- Enable public Salve and Invigorator self use for the declared original Source
  player. Keep PC healing, effect causes, maxima and casting references under
  their actual owners. Apply original inventory-speed notifications to the
  executing spell goal and include PC idle payloads in final action arbitration.
  Add original-data checks for a scripted wound, self healing, timed buff,
  NoStack, transaction rollback and same/fresh checkpoint continuations.
  World85/rules170 reject preceding development saves; protocol48 remains.
  See [consumable spells](docs/re/ORIGINAL_INVIGORATOR_USE.md).

- Add authoritative technical-discipline learning for an explicitly declared
  original Source PC: sequential degrees, native Intelligence gates, one shared
  CP/Technology Point ledger, current expertise and private character controls.
  Recompute Source aptitude terms from the current ledger and refresh private
  expertise after uncertain acknowledgements. World78, protocol45 and rules154
  reject earlier development saves. Unsupported worn-light/Wield effects reject
  the purchase; schematic crafting and broader character profiles remain open.
  See [technical disciplines](docs/TECHNICAL_DISCIPLINES.md).

- Integrate all eight original technical manuals with a world-owned, saved
  expertise-effect list, original Insert/Remove/Use scripts and private book
  presentation. Add inventory Read and technical-expertise values, preserve
  insertion-time Intelligence for removal, and use genuine inventory/resource/
  speed owners. World77, protocol44 and rules153 reject preceding development
  saves. Fix same-draft junk-pile reactivation after checkpoint rewind.
  The first profile covers the declared Source PC and expertise-only
  effects; placed manual MOBs, NPC effects, degree purchases, active PC speed
  writers, other effect families and Wine parity remain open.
  See [effects and manuals](docs/re/ORIGINAL_EFFECT_MUTATION.md).

- Add executable-backed SCR77/78 effect host dispatch and readable add/remove
  APIs, with full-set operand ordering and transactional faults. Add native
  ordered effect-mutation and technical-expertise kernels, including first-ID
  removal, carry/resource maintenance and Intelligence-limited learned degrees.
  Implement attested SCR81 calls to current non-Use/non-Trap attachment entries,
  preserving saved counters and same-draft script replacement/removal.
  The initial kernel precedes the Source manual integration above.
  See [effects and manuals](docs/re/ORIGINAL_EFFECT_MUTATION.md).

- Add original SCR94 and readable per-item Written start APIs, backed by a
  transactional world owner and saved original-source identities. Held readers
  see changes made by their Use hook in the same transaction. Add the original
  Panarii pamphlet/Insert1832 fixture and an owned editable example. World76 and
  rules152 reject earlier development saves; protocol43 remains. Null-handle
  native behavior, placed pamphlet MOB coverage, Generic technical manual
  effects and Wine parity remain open. See [saved Written state](docs/re/ORIGINAL_WRITTEN_READER.md#saved-written-start-fields).

- Add transactional original SCR64/65/114 book, image and plaque displays and
  readable `showBook`, `showImage`, `showPlaque` SDK calls. Add declared original
  interface images, owner-only events and ordered client modal toggles across
  asynchronous asset loads. Add an editable owned Use override and verification
  for original display entries, rollback, privacy and save/load. Protocol43 and
  rules151 reject earlier development saves. Technical manuals' Generic item
  hooks/stat effects, mutable Written start fields and Wine visual parity remain
  open. See [scripted display scope](docs/re/ORIGINAL_WRITTEN_READER.md#direct-script-presentation-and-original-images).

- Integrate owner-private Read for ordinary held book/note/telegram/plaque
  items, original Use hooks and transactional document preparation. Add a local
  bitmap catalog, original page compositions, modal controls and session cleanup.
  Fix TAB glyph artifacts, incomplete final rows and erased text prefixes against
  the native drawing routines. Verify public Eakins Read, native1891 quest/map effects, asset-fault
  rollback, owner privacy and exact51-section fresh-server restore. Original
  assets also pass browser pixel roundtrips and modal navigation; the182 native
  UI cases pass. Protocol42/rules150 reject earlier development saves;
  World75/Native20/campaign2/item-birth3 remain. Wine visual parity, non-book world
  attachments and mutable text starts remain open. Direct script presentation
  is described in the subsequent increment above.
  See [reading behavior and limits](docs/re/ORIGINAL_WRITTEN_READER.md).

## 2026-11-13

- Retain native script-header arrays when creating explicitly declared original
  items, including flags, counters and empty slots. Require those identities in
  checkpoints. Recover and implement SCR49 map discovery and condition17 NAME
  lookup; support item-origin quest updates without inventing NPC reactions.
  The supplied Eakins book now passes creation, public pickup, native Use1891,
  area44/quest1103-state2 effects, rollback and fresh-server save/load. Rules149
  reject preceding development saves; World75/Native20/protocol41/item-birth3
  remain. Public book Read and the bitmap client window remain open. See
  [native item hooks and reader scope](docs/re/ORIGINAL_WRITTEN_READER.md).

- Add the original written-document reader core: separate book/note/telegram/
  plaque selection, Windows1252 bitmap-font metrics, partial paragraph fitting,
  byte continuations and the native100-column book cap. Produce original-font
  book composition previews. Recover the archive `rt` path and correct CRLF
  projection in both the new catalog and existing newspaper loader. Rules148
  reject preceding text interpretation; World75/Native20/protocol41 remain.
  Book item hooks, mutable start fields, private UI delivery and actual gameplay
  integration remain open. See [behavior and scope](docs/re/ORIGINAL_WRITTEN_READER.md).

- Implement authoritative held-newspaper reading and editable SDK construction.
  Preserve per-instance article IDs, native-null Use slot proofs, original Use
  hooks and RunDefault/SkipDefault with rollback. Deliver documents only in
  private owner ACKs; add inventory Read, an escaped modal reader and the actual
  original illustration glyph. Verify public pickup/Use, original1530, private
  delivery, fault rollback and exact51-section fresh-server restoration; all179
  native Electron UI cases pass. World75/campaign2 remain; protocol41, item-birth3
  and rules147 reject earlier development saves. Native font metrics/clipping,
  other Written subtypes, sales and Wine parity remain open. See
  [held-item behavior and limits](docs/re/ORIGINAL_NEWSPAPERS.md#held-newspaper-use-and-editable-creation).

- Add source-backed read-only newspaper documents: original formatted headline
  and consecutive body rows, deterministic bounded filler, both mastheads and
  native column metadata. Preserve Windows1252, CR/LF/padding and font glyph
  references. Verify the selection rules, sparse-data quirks and layout tables
  against the supplied executable; exercise content reads without changing any
  of51 Source checkpoint sections. Inventory Use and rendered reader UI remain
  pending. Save/protocol/rules versions are unchanged by this content API.
  See [reader behavior and scope](docs/re/ORIGINAL_NEWSPAPERS.md#read-only-article-documents).

- Add source-backed newspaper publication through saved global TimeEvent27.
  Derive generic editions from the actual patched MES and native headline parser;
  preserve first-midnight scheduling, daily rescheduling from actual dispatch,
  story history, stale tail storage and original RNG. Correct equal-deadline
  ScriptEngine ordering to native newest-first, including midnight story
  insertion and NPC fatigue. Join queue, timer, calendar and RNG transactionally;
  validate the singleton world event on finalization and restore. World75,
  campaign2 and protocol40 remain; rules146 reject preceding development saves.
  Reading/sales UI, headline speech and physical bridge traversal remain open.
  See [publication behavior and scope](docs/re/ORIGINAL_NEWSPAPERS.md).

- Implement original SCR85 and named server `queueNewspaper` with executable-backed
  25-cell ordering, priority, capacity and unused-tail duplicate semantics. Persist
  the complete queue in campaign2 and join existing transactional rollback. Migrate
  private1707 to readable named continuations. Verify35 focused cases and genuine
  original-data undo, late-fault rollback, actual1330 bridge-flag cleanup after
  walking, exact51-section fresh-server Load and idle continuation with no
  application diagnostics. World75/protocol40/rules145 reject old development
  saves. Physical bridge crossing, daily publication and newspaper UI remain open.
  See [queue scope](docs/re/ORIGINAL_NEWSPAPERS.md).

- Verify the complete supported1330 heartbeat invitation →1329 original replies
  →1338 automatic departure on a fresh genuine walking history. Removal occurs
  at distance18 while the PC is still moving; health, fatigue and corpse state
  stay unchanged. Owner/observer lifetime delivery, continued walking/idle time
  and exact51-section fresh-server Load pass. Add an opt-in three-phase
  regression and refresh the heartbeat test for World75. Engine, private scripts,
  protocol40 and rules144 are unchanged. Checkpoint boundaries remain explicit;
  broader campaign, desktop/Wine and performance acceptance are separate. See
  [automatic departure](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#automatic-agent-departure-after-original-dialogue-2026-11-13).

- Add an independent Source NPC lifetime owner for SCR68/native43CCA0. Join
  logical Off, real forced-turn cleanup, physical Destroyed, Ground/References
  and lights/overlays transactionally. Direct original1338 removes conscious
  William without HP, fatigue, corpse or prototype mutation. Verify exact51-section
  applied undo/late-fault rollback, living rewind, removed-state reload, genuine
  collision changes, repeated no-op and fresh-server idle continuation. Support
  the independent client lifetime marker. World75/protocol40/rules144; reject old
  saves. Full conversation-to-automatic-departure, broader cleanup and new
  death/corpse-expiry runtime checks remain open. See [lifetime scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#direct-living-npc-destruction-2026-11-13).

- Implement enrolled Source Actor force-cancellation from native423FF0/44E160:
  ascending live slot scans, flags8002h, current-slot deferral and noncurrent
  event cancellation/reverse cleanup/free. Preserve its difference from ordinary
  priority interruption and raw cleanup-mode handling. Rules143; no save
  migration. Verify a real partially advanced William turn, exact50-section
  applied undo and late-fault rollback, idle clock continuation and fresh active/
  cancelled-state restores with zero application diagnostics. This supplies the
  animation dependency for living NPC destruction; Script68, distant1338 removal
  and1330 bridge cleanup remain open. See [forced cancellation](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#forced-actor-animation-cancellation-for-live-destruction-2026-11-13).
- Implement native SCR90 and `ctx.game.scrollDistance()` from fresh Ghidra and
  executable evidence: controlled-character effective Perception, signed division
  and native disabled/null branches. Add genuine Source PC Perception reads and
  atomic rollback for caught destination faults. Migrate private1338 to eight
  named editable TypeScript continuations. Rules142/protocol39, no save migration.
  Verify a new genuine native walk, original1330/1329 completion and1338 execution
  near William on the real idle clock; restore all50 sections exactly in a fresh
  server and resume the heartbeat with no application diagnostics. Preserve
  intermediate rules141 history and failed regression/harness attempts separately.
  Distant1338 removal, living NPC destruction and broad heartbeat enablement remain
  pending. See [distance and departure scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#original1338-near-player-heartbeat-and-native-scroll-distance-2026-11-13).
- Migrate private original1330 to readable named TypeScript handlers and returned
  loop flows, retaining all17 entry points and exact SCR row metadata. Decouple
  Source vicinity queries from optional actor metadata and support the genuine
  sealed authority registry. Rules140; no save migration. Verify a fresh native
  walk, actual heartbeat invitation into original1329, repeat suppression across
  four production frames, private owner delivery, stale-reply rejection and the
  original completion route. Reply39 sets flag2132/local flag2; the next heartbeat
  changes slot19 to1338. A fresh process restores all50 completed-state sections.
  Ten private module boundary cases also pass. Preserve two real-data failures
  that exposed the query wiring gaps. The private profile enables only1330;
  departure/bridge cleanup, broad heartbeat enablement and desktop/Wine parity
  remain open. See [heartbeat scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#original1330-heartbeat-invitation-and-conversation-completion-2026-11-13).
- Connect normal native Talk to the supported opening lifecycle after its actual
  Dialog9 hook. Bind the requesting socket, preserve Talk range and return one
  private ACK page without an automatic duplicate. Keep hook/native/session
  rollback and unavailable-owner behavior. Rules139; no save migration. Pass70
  conversation cases and an original-data regression after four genuine native
  walking legs and exact checkpoint restores: second-owner Use/Talk, William
  node1, four production frames, stale reply rejection, fresh reply13 and close,
  private observer and zero application diagnostics. Original1330, wider refusal
  and audio paths, wall-clock performance and desktop/Wine acceptance remain open.
  See [normal native Talk](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#normal-native-talk-after-genuine-source-walking-2026-11-13).
- Fix native source offers expiring on the next production frame. Revalidate
  current text and all offered responses inside a fresh reply transaction,
  reusing the original text-selection draws without entry effects or RNG work.
  Keep stale-command, owner/position/code and actor/reaction-slot checks. Add
  the private source-page policy to protocol39 and retain the displayed page
  through simulation snapshots in `ConversationSession`, preserving rejoin,
  world/player/authority, barrier and explicit-command invalidation. Rules138;
  no save migration. Verify real adapter/socket/native-clock replies and an
  owned idle timer invoking original1329, including four subsequent frames,
  stale-packet rejection, rollback and reconnect. Original1330, native Talk,
  wall-clock performance and desktop/Wine acceptance remain open. See
  [frame lifetime](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#source-dialogue-across-production-frames-2026-11-13).
- Connect the supported native script-origin dialogue lifecycle to private
  conversation sessions in original admission/reaction/entry/actor/application/
  speech order. Retain speech IDs and use an explicit unvoiced owner-page policy;
  reached voiced lines and native hostility refusal still fault atomically.
  Keep action4 range on replies, fresh speech drafts, nested reopening and
  existing owner/position/revision guards. Use the existing native-work quota
  without raising limits. Rules137; no save migration. Pass75 conversation and
  budget cases plus an actual original1329 socket regression: William node1,
  reply13, private observer separation, exact applied undo and expired-owner
  rollback, reconnect, close and a subsequent production frame. Continuous-clock
  dialogue, native Talk,1330 Heartbeat, Wine and desktop acceptance remain open.
  See [session scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#native-scripted-dialogue-sessions-2026-11-13).
- Bind the native dialogue speaker-facing prelude to William's actual Source
  rotation owner. Preserve death/header8/interruption order and repeated-speech
  suppression; keep the original ignored return values. Verify exact undo,
  failure and pause, captured-dispatcher getter refusal, fresh active restore,
  clock-driven direction4-to7 completion and fresh completed restore. Full
  conversation/presentation integration remains unfinished. See
  [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#native-dialogue-speaker-facing-2026-11-13).

- Reduce raw-planning lookup allocations using captured native WeakMap/WeakRef
  calls. Two repeated real-frame comparisons preserve all50 checkpoint sections
  and use2.7–3.2% less wall time and4.7–7.5% less CPU. Keep all ownership checks,
  memory caps and save identities. Real-time performance and full native
  conversation opening remain unfinished. See
  [measurements](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#source-frame-lookup-allocations-2026-11-13).

- Implement native dialogue hostility reasons and WillKos22 dispatch through the
  current script transaction. Preserve reaction/alignment thresholds, signed
  overflow, KOS exemptions and fighting-target order. Add owned branch and
  ScriptEngine rollback tests plus an opt-in Source ownership/restore check.
  Preserve a genuine current-rules active attack approach; close-range dialogue
  and real-time performance remain unfinished. See
  [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#native-dialogue-hostility-decision-2026-11-13).

- Implement native DLG Haggle conditions, optional private racial reaction
  content and current Aloof handling. Admit William's exact Gnome profile,
  preserved starting injury, original module name and complete1329 dialogue in
  a copied fixture. Verify actual reaction50 and exact50-section commit/undo/
  failure behavior. Rules136 identifies the change; full native opening and
  the agent Heartbeat remain unfinished. See
  [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#william-dialogue-content-and-reaction-2026-11-13).

- Join the native dialogue actor-preparation sequence through real Source owners:
  player interruption, queued facing and ordered concealment reads. Verify it
  together with admission/combat exit, exact50-section undo/failure, fresh active
  restore, production-clock turn completion and fresh completed restore. Public
  method getters cannot replace its dispatcher. Nineteen focused cases and the
  full TS7 build pass. Reached concealment effects and the normal DLG/application
  opening handoff remain unfinished. See
  [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#joined-source-dialogue-actor-preparation-2026-11-13).

- Implement the recovered actor/follower concealment transition kernel, including
  interruption order, ART failure, flag updates and ordered follower cleanup.
  Live Source integration remains pending. Reduce planning-read allocations;
  two repeated production-frame comparisons preserve all50 checkpoint sections
  and use about5–6% less CPU in this replay. Verify66 focused cases, one original-data
  regression and the full TS7 production build. Real-time performance and full
  dialogue opening remain unaccepted. See
  [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#concealment-transitions-and-source-frame-cost-2026-11-13).

- Bind dialogue combat-exit vicinity to server-controlled interest regions and
  real loaded NPCs. Preserve live focus, reaction, Social and Resource ownership;
  reject unscoped services and accessors before invoking getters. Verify actual
  allowed combat exit, atomic undo/failure and query cleanup. Add rules135 and
  preserve a fresh-restorable pending attack for the longer fighting-NPC witness.
  See [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#authoritative-dialogue-vicinity-2026-11-13).

- Implement native dialogue combat-exit eligibility, preserving first-slot
  goal19 checks, follower targeting, fighting-mode precedence and query cleanup.
  Bind the controlled Source PC's early branches and real recursive party links.
  Recover the original window-dependent vicinity query; keep its unbound server
  branch explicit. Verify162 focused and three original-data cases; rules134
  identifies the change. Full automatic dialogue opening remains unfinished.
  See [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#dialogue-combat-exit-eligibility-2026-11-13).

- Implement queued player dialogue facing through native goal53, joining the
  canonical word, motion, scheduler and Reference owners. Verify first-octant
  undo, interruption cleanup, pause, production-clock completion and exact fresh
  active/completed save restoration. Add Native checkpoint20 and rules133;
  full conversation opening remains unfinished. See
  [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#queued-player-dialogue-facing-2026-11-13).

- Implement native player dialogue interruption `(3,0,1)` through actual idle
  and attack cleanup owners, preserving ordinary Cancel's separate arbitration.
  Verify real-data undo, late failure and fresh save/load. Recover seven native
  functions and establish that single-player uses the authoritative opening
  branch. Rules advance to v132; facing and the full opening remain unfinished.
  See [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#native-player-dialogue-interruption-2026-11-13).

- Implement original NPC dialogue admission with native liveness, disposition,
  interlocutor and priority2 interruption rules. Bind the declared Native NPC
  through real Source owners and a complete active-spell-bank absence proof.
  Verify turn cancellation, rollback, fresh checkpoint restore and owner-socket
  refusal without a page. Rules advance to v131; automatic opening and the
  agent heartbeat remain unfinished. See
  [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#native-dialogue-admission-2026-11-13).

- Connect committed scripted-dialogue pages to an authenticated owner socket
  after its snapshot, with connection/epoch checks and renderer startup handling.
  Preserve private reply/close capabilities without a Talk command and prevent
  stale journal reads from replacing a delivered view. Advance protocol38 and
  rules v130. Verify separate transaction, transport, renderer and authentication
  layers; retain the genuine Native admission gate and exact50-section rollback.
  Recover six native functions with Ghidra, including follower combat-mode
  propagation. Full original dialogue/Heartbeat acceptance remains unfinished.
  See [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#private-scripted-dialogue-delivery-2026-11-13).

- Add a transaction entry point for original script-initiated dialogue. Validate
  the actual action4 before resolving its private presentation owner, retain
  nested Heartbeat provenance and publish only after commit. Five new owned
  cases verify opening/reply, rollback, expired/absent owners and forged-request
  rejection. Automatic client delivery and native interruption/facing remain
  unfinished; the existing wire contract and Heartbeat permissions are unchanged.
  See [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#script-initiated-dialogue-foundation-2026-11-13).

- Implement original condition26 and readable `game.isInDialogue`, preserving
  the separate NPC reaction-slot and selected-player application callbacks.
  Trace the actual installed callback with Ghidra; keep session reads world-owned
  and expose a pending close before nested script continuation. Verify opening,
  closing, reopening, late-apply rollback, stale-owner rejection, real Source
  queries and exact save/load. Production build and66 focused checks pass.
  Agent automatic dialogue/Heartbeat integration remains open. See
  [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#dialogue-state-2026-11-13).

- Implement original SCR71 distance with a readable server API, native FIRST
  operand order, unsigned tile coordinates and signed DWORD results. Fresh
  Ghidra exports verify the numeric path and distinguish the still-missing
  dialogue callback. Real-data queries, both rollback paths, exact save/load,
  29 focused tests and the production build pass. This supplies an operation
  used by42 retail scripts; full agent Heartbeat/dialogue integration remains
  unfinished. See [scope](docs/re/ORIGINAL_ACTOR_SCRIPTING.md#script-distance-2026-11-13).

- Fix an original NPC counterattack failing when an independent damage
  animation is still active. Preserve that effect and its queued event while
  the actual idle/turn owner handles interruption. The original-data replay
  verifies damage/XP, both rollback paths, fresh save/load, pause/resume and
  normal attack/effect retirement. Production build and45 focused checks pass;
  recurring scripted AI and a live NPC knockdown witness remain open. See
  [scope](docs/re/ORIGINAL_NPC_FIDGET.md#counterattack-with-an-independent-damage-effect-2026-11-13).

- Continue the original post-stun encounter through five critical hits, a
  natural NPC miss and a critical self-hit. Verify exact hit and self-hit
  rollback, retained player windup/Fate state and fresh encounter restoration.
  Correct the documented actor identity to William Radcliffe using native
  fields and attachments. Fresh Ghidra exports confirm the Heartbeat gate;
  recurring AI and a live NPC knockdown witness remain unfinished. See
  [evidence](docs/re/ORIGINAL_NPC_STUN.md#continuing-after-recovery).

- Execute original NPC critical stun through the authoritative scheduler, with
  separate request/word/flag ownership and actual NPC attack cleanup. Verify
  effect0x50 damage/XP, both rollback paths, all seven animation cycles, exact
  active save/load and pause/resume, and conscious Stand recovery. Production
  build and137 focused checks pass. Turn-based handling, broader combat AI and
  live NPC knockdown recovery remain open. See [scope](docs/re/ORIGINAL_NPC_STUN.md).

- Witness the full original distant Source approach, sector crossing and a
  Fate-backed6 HP critical/16 XP with exact undo and late-failure rollback.
  Capture original Stunned23 art and verify server/client admission while
  preserving the next critical encounter for the runtime increment above.
  See [scope](docs/re/ORIGINAL_NPC_STUN.md).

- Implement an experimental original NPC critical-knockdown action with
  separate request/word owners, native62/63 scheduling and Native19/World74
  checkpoints. Preserve weapon bits while explicitly capturing Default
  FallDown/GetUp aliases. Production build, focused numeric/checkpoint/owner
  tests and client playback pass; a full real-data critical-hit/recovery
  witness remains pending. See [current scope](docs/re/ORIGINAL_NPC_KNOCKDOWN_RUNTIME.md).

- Add a native MOB/PRO-based NPC combat-art importer and admit original unarmed
  GetUp artwork on server and client. Capture William Radcliffe's recovery clip, verify
  all directions and frame data, preserve existing clips and edited imports,
  and verify new-content save/load in independent worlds. This supplies the
  missing recovery artwork; the NPC knockdown action remains unfinished. See
  [recovery artwork](docs/re/ORIGINAL_NPC_COMBAT_ART.md#knockdown-and-recovery-artwork-2026-11-13).
- Connect outgoing player critical hits to the original critical-effect kernel
  and the actual NPC Constitution save. A Fate-backed unarmed hit now deals
  original multiplied damage, grants XP and consumes the reservation once.
  Verify applied undo, late-failure rollback and exact fresh-world save/load.
  NPC knockdown remains unsupported and rolls back its transaction. See
  [critical-hit scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#outgoing-player-critical-damage-2026-11-13).

## 2026-11-12

- Verify applied undo and late-failure rollback of the new idle allocation made
  by the player's original damage-effect tail. Both restore all50 gameplay
  sections exactly except `savedAt`; normal replay and an independent fresh
  restore/resume pass with clean teardown. This closes the allocation-undo
  acceptance gap on the retained engine. See
  [damage-tail rollback](docs/re/ORIGINAL_PLAYER_COMBAT.md#damage-tail-idle-allocation-rollback-2026-11-12).
- Test removing the immediate duplicate review before a PC attack's first
  planning observation. Reject the small overlapping wall-time difference
  with higher CPU use, and restore the engine source exactly. See
  [first-observation measurements](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#first-observation-review-experiment-2026-11-12).
- Verify an uninterrupted original-data encounter through the owner socket:
  approach, natural miss, second Attack, outgoing damage and XP, NPC return
  damage, Cancel and Save. A fresh process restores all50 gameplay sections
  exactly except `savedAt` and resumes without replaying the canceled attack.
  The two-tile witness closes the checkpoint-split acceptance gap; long routes
  and responsive combat remain unfinished. See
  [encounter evidence](docs/re/ORIGINAL_PLAYER_COMBAT.md#uninterrupted-approach-to-hit-2026-11-12).
- Test folding a duplicate complete review around PC movement geometry. Reject
  the candidate after overlapping repeat timings and14.1% higher average CPU;
  the middle-of-walk control is unchanged. Restore all engine/test source
  exactly. See
  [geometry measurements](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#movement-geometry-review-experiment-2026-11-12).
- Profile current native approach-frame cost and test captured weak-operation
  dispatch without temporary argument arrays. Reject the candidate after
  repeated measurements: mean wall time is3.4% slower and CPU9.1% higher.
  Verify exact gameplay and frame traces across all five runs, and restore
  the engine source byte for byte. No speedup is promoted. See
  [measurements](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#captured-weak-call-experiment-2026-11-12).
- Fix public attribute purchases being rejected by the Source movement profile
  while its character view advertises them. Verify normal Dexterity/Melee
  spending, original approach and strike animation, a natural outgoing hit
  (opponent HP55→53,4 XP), NPC return damage, Cancel and exact fresh-world
  restoration. The encounter continues through an actual checkpoint at the
  process budget boundary. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#character-advancement-and-a-natural-hit-after-approach-2026-11-12).
- Allow a new public Attack while an independently owned player damage effect
  runs. Restore the original constructor's duplicate/blocker checks before
  priority arbitration; keep item use's separate forced constructor scan.
  Verify exact effect/event preservation, applied undo, late-failure rollback,
  strike animation, Cancel and fresh loads of both combined and completed
  states. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#new-attack-with-a-foreground-damage-effect-2026-11-12).
- Allow public Cancel during an independently owned player damage effect.
  Use the original type-specific attack interruption and preserve the effect's
  state, foreground words and queued event. Verify applied undo, late-failure
  rollback, new idle construction after effect retirement, and fresh loads
  before and after cleanup. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#typed-cancel-with-a-foreground-damage-effect-2026-11-12).
- Fix native combat stopping when a player's damage effect finishes during
  an ongoing strike. Run the original post-interrupt idle gates against actual
  PC goal payloads. Verify NPC return damage, public Cancel/Save, an idle-player
  case and exact fresh-world checkpoint restoration. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#player-damage-cleanup-during-a-strike-2026-11-12).
- Complete the production build and repeat a bounded native-approach frame
  benchmark. Reject a wider synchronous identity-borrow scope: gameplay state
  matches, but the candidate has no repeatable speedup. Restore the exact
  engine and test sources from before the experiment. See
  [measurements](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#complete-review-identity-experiment-2026-11-12).
- Queue public Source-native Attack through original range/approach handling
  instead of requiring strike range before creating the action. Verify owner
  socket approach-to-strike, mid-walk Cancel, active Save/Load and fresh-world
  resume in the declared encounter. Rules128 records the behavior change.
  Preserve a CPU-budget-limited longer route and frame-cost baseline; responsive
  native simulation and full-route acceptance remain unfinished.
- Add Native18/rules127 checkpoint restoration for active Source PC approach
  and Vault motion, with retained operands, common path, exact word, pixel
  offset and timing. Join Ground/light restoration to the actual saved motion
  offset. Verify three fresh-world boundaries, active save/load round trips,
  public pause/resume and applied failure rollback against original game data.
  Ordinary route saves and general NPC vaulting retain their existing limits.
- Bind original Vault14 to authoritative PC movement, path and artwork owners.
  Verify a retail-window crossing, applied undo, server/client frame projection
  and return to the parent walking path. Add native Window0/1 state, original
  script toggling and completed save/load support, with protocol37 and rules126.
  General NPC vaulting, full-route coverage and real-time performance remain
  unfinished. See [scope](docs/re/ORIGINAL_VAULTING.md).

## 2026-11-10

- Recover the complete original Vault14 table and callbacks, including trigger
  crossing, exact offset replacement and preserved path continuation. Add PC
  content declaration8 with original Vault frames, palettes and signed motion;
  verify168 focused cases and original-data content/save restoration. Live
  window movement and public distant Attack remain unfinished. See
  [scope and original flow](docs/re/ORIGINAL_VAULTING.md).

- Fix original player attack retirement when a locked route is rejected before
  approach. Verify unchanged health/position/doors, termination and slot-release
  rollback, and checkpoint restoration. A separate restored retry reaches Use,
  opening and automatic closing after unlocking; 82 focused cases pass.
  Public distant Attack and live-approach saves remain gated. See
  [verification and scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#locked-routes-before-approach).

- Consolidate paired original player planning facts and defer an unused fact
  projection while retaining artwork capture and complete fresh validation.
  Repeated real-data runs reduce the measured attack/door workload by 7.2% with
  identical recorded state. Verify staged-script Off rejection, undo, late
  failure, door/cancellation cleanup and checkpoint restoration. General
  real-time simulation remains unfinished. See
  [measurements and scope](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#paired-player-planning-facts-2026-11-10).

- Reuse the native callback's synchronous raw identity scope for original
  player attacks, preserving fresh mutable-state checks and prompt release.
  Two paired real-data runs reduce the measured attack/door workload by 9.6%
  with byte-identical recorded state. Verify uninterrupted jam/refusal/retry,
  opening/crossing, cancellation, animation retirement and checkpoint restore.
  General responsive simulation and public distant Attack remain unfinished.
  See [measurements and reproduction](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#player-door-callback-identity-scope-2026-11-10).

- Implement the original partial-step route probe using actual PC artwork,
  offsets, terrain and direct collision with a private adjacent search origin.
  Fix Native PC checkpoint restoration in wall/door edge cells. Real-data
  replays verify jammed-door refusal, cleanup, saved restoration, clearing the
  jam, opening/crossing and independent animation retirement. Rules125; public
  distant Attack, moving attack admission and live-approach saves remain gated.
  Authority performance remains unfinished. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#partial-step-probes-and-jammed-door-restoration).

- Connect original attack approach to supported door permission, Use and an
  independent opening animation. Reuse action-owned callbacks with item-use;
  fix same-tile collision terrain capture and retained door metadata on requeue.
  A real-data replay verifies opening, crossing, rollback and cancellation.
  Rules124; public distant Attack remains gated. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#doors-during-an-attack-approach).

- Connect original delayed planning failure6 to the live player attack runtime.
  Preserve its native delay, initialized LOCATION, path reset, parent cleanup
  and slot retirement. A real-data script-triggered rejection verifies rollback,
  a subsequent approach and fresh checkpoint restoration. Fix retirement after
  the actor's original lease is renewed for a new registry; verify normal
  socket Cancel and production-frame failure retirement. Rules123; blocked
  terrain and distant public Attack remain unfinished. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#delayed-planning-failure).

- Implement original player attack cancellation during approach, including
  movement-child and both parent cleanup callbacks in one transaction. A
  real-data replay verifies pending, offset and crossed-tile cancellation,
  applied undo, late-failure rollback and post-cancellation Save/Load. Rules122;
  public distant Attack and live-approach saves remain unfinished. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#cancelling-an-attack-approach).

- Connect original attack approach to the actual native player movement service.
  Verify first-tile crossing undo/retry and a complete unarmed approach, strike
  and retirement from a genuine distance2 checkpoint. Preserve PC40/8/61
  item-use movement. Fix restoration of authenticated Native PC positions that
  stop on intermediate SEC-masked cells; ordinary terrain checks remain strict.
  Rules121; public approach admission and mid-approach saves remain open. See
  [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#original-approach-planning-and-movement).

- Connect original unarmed player attack approach planning to the actual
  Source/Ground/Editor services through goal18 →79 →61. An original-data replay
  verifies an eight-step partial path, applied undo/retry and unchanged state
  when the remaining moving-target callback refuses. Public attacks still
  require adjacency; physical approach and approach checkpoints remain open.
  Checkpoint rules advance to120. See [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md#original-approach-planning-and-movement).

- Prepare the declared original player's Stand/Attack/AttackLow atlases before
  rendering starts, preventing attacks from advancing while their artwork is
  still loading. Reduce culling allocations while preserving both fresh
  eligibility checks and custom-callback fallbacks. Two native combat/Save/Load
  runs pass in 120–122s, versus the prior 149–157s baseline; broader combat
  remains unfinished. See [verification](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#culling-allocation-and-player-artwork-readiness-2026-11-10).

- Reduce original-scene renderer stalls by resolving wall, roof and wading
  transforms only when their effect applies. Repeated native Attack/Cancel and
  Save/Load runs reduce average draw time from 255–258ms to 130–137ms, with
  unchanged original atlas pixels and passing effect/picking checks. Visibility
  traversal remains expensive; responsive combat is still unfinished. See
  [measurements](docs/re/ORIGINAL_COMBAT_PERFORMANCE.md#renderer-callback-starvation-2026-11-10).

- Verify the original player combat slice on the native Electron desktop:
  ready/lower fists, Attack/Cancel, actual original attack artwork, Save/Load
  and another restored Attack/Cancel. Fix startup inventory advertising
  unsupported clothing actions, recenter distant checkpoint loads, and prepare
  animated cancellation replies without reading an unapplied pose. Protocol36
  scopes Source combat intentions to the current world lifetime while checking
  live preconditions after a complete frame. First-load atlas latency and broader
  combat remain in progress. See [original player combat](docs/re/ORIGINAL_PLAYER_COMBAT.md).

- Connect normal Attack/Cancel intentions to the declared original player
  scheduler. Add authenticated current-target/range/ray checks, private native
  vitals/phases, client refresh and rendered controls without invented timed
  actions. Verify a real socket hit, damage XP, Save/Load and interruption of an
  already animated strike. Protocol35 carries the view; broader combat remains
  in development. See [scope](docs/re/ORIGINAL_PLAYER_COMBAT.md).

- Add bounded original player knockdown/recovery to the Source Native backend.
  Resolve secondary NPC critical effects against the actual PC, interrupt its
  real idle or pending attack goal, and run separate FallDown/GetUp callbacks
  through the common scheduler. Preserve the player's self-hit interruption
  path. Original-data checks cover damage, rollback, recovery and checkpoint
  replay; broader combat and desktop visual acceptance remain open. Use
  checkpoint rules119 with world73 / Native17 / protocol34. See
  [scope and remaining work](docs/re/ORIGINAL_PC_KNOCKDOWN.md).

## 2026-11-04

- Add native damage overlay persistence and native PC combat/fidget artwork plus stationary motion/input restoration. Bind saved effects and fresh fidget keys to the actual World restore, preserve exact artwork words on undo, and admit staged projectile light fields only through genuine body/registration lineage. Native images use version 3 and overlay images version 2. Verify running-scene and fresh-world installation with saved Resources, Ground/lights and complete outer rollback. Full parent publication and post-load gameplay remain unfinished; public active-combat saves stay disabled.

- Restore native PC fidget, projectile and damage rosters alongside attack state through one common scheduler. Require genuine body-factory lineage, preserve retired history without executable cells, and validate damage ART against the loaded catalog. Verify running-scene rewind and fresh-world canonical body reconstruction with complete outer rollback. Independent damage-overlay restoration, full post-load gameplay and public active-combat saves remain unfinished.

- Restore selected native attack continuations through the actual World payload, common scheduler and planning budget, retaining exact queues/scratch while minting fresh keys and reacquiring operand leases/stamps after registration. Verify real registry replacement, applied and unstarted-child rollback, then resume the live original-data bow attack to its expected hit. Other native lanes and full combat save/load remain unfinished.

- Persist projectile identity reservations across rewind/save/fresh-world load, preventing reuse of omitted future IDs. Add a native actor restore participant bound to genuine Source, Resource, Reference, physical placement and ART owners. Verify changed actor words/location and complete outer rollback in the original-data bow scene. Native combat images use version 2; public checkpoints remain schema 64. Full combat restoration, publication with all goal owners and public active-combat saves remain unfinished.

## 2026-11-03

- Implement native Goal 45 damage animation through the shared scheduler and foreground store, with a separate client damage catalog, original frame timing and normal/additive blending. Verify an owned one-shot bow hit (HP 30→28, Fatigue 30→27), five frames and cleanup, public overlay projection, pause freezing, and hit/frame/cancellation undo and retry. Add a genuine external-cleanup proof and complete the reached headless PC fidget operations. Continuous-fire ammunition cache admission, active-combat saves, projectile client images and original-game pixel comparison remain unfinished.

## 2026-10-30

- Advance the original archer across its first actual tile, joining LOCATION/OFFSET, physical buckets, loaded/Find ordering, Ground facts, lights and canonical render state in one authoritative transaction. Verify the real public frame2 packet, applied undo with RNG and bucket restoration, and refusal after the consumed tile-script service is retired. Add literal crossing fatigue/effort control and reduce temporary planning allocations without caching validation. This Source slice admits same-sector moves with unchanged terrain state and verified empty tile hooks; center/Trap/footsteps, full tile/sector scripts, public original ranged combat and active-Native saves remain unfinished.

- Commit the original archer's first actual Run frame and byte-backed `(13, 7)` offset through direct CURRENT_AID, maintained Ground facts and the existing canonical render/lighting transaction. Publish the exact frame/offset through the existing NPC source-pose contract, keeping viewport redraw on clients. Verify normal first-frame publication, applied undo with RNG/lights/render restoration and late consumed-ART refusal. Feed the real packet through ClientEngine methods and verify no local frame extrapolation. Tile crossing, public original ranged combat and active-Native saves remain incomplete.

- Add literal per-frame movement (`4305D0`) and art-frame advance (`43F7F0`) control, preserving local/pre-frame artwork, Trap cleanup, slip RNG, Floating, effort, camera and CFC timing. Twenty owned cases cover ordering and rollback. The real Native callback now reaches the required original rectangle/cache operation (`43DFD0`) and refuses its missing owner with complete rollback and no retained captures. Reverify next-tile undo and stale Scenery rejection on current code. Physical original-archer movement and public original ranged combat remain incomplete; direct CURRENT_AID, transient render caches and real invalidation still require genuine owners.

- Implement original next-tile interruption (`4270B0`/`427110`) through a distinct retained Native Ground capability, preserving original query order, masks, cleanup and near-end conditions. Verify the actual initial-index callback, applied undo with RNG and rejection of a late unrelated Scenery change; keep reached slot400 and Trap actions explicitly unsupported. Consolidate fixed Source actor/equipment reads without caching validation verdicts. Use serial GC for local-server children at diagnostic heaps up to 512 MiB, verified in real child and installed Electron checks, with all resource limits unchanged. The original archer remains stationary; per-frame `4305D0`, public original ranged combat and active-Native saves remain unfinished.

- Implement original Native movement start (`42E9B0`) through real action-accounting, Source NPC Speed/Dexterity/effects, sealed motion artwork and reversible CURRENT_AID/lighting owners. Verify the selected archer's Run word and 37 ms timing, next-event scheduling, applied undo with RNG, and rejection when consumed motion content is retired. Correct the timing interpretation against assembly: `42EE90` writes `CF8[1]` at `CFC`, overwriting raw-FPS pause; slow spell doubles that computed value. Add synchronous port/capability checks and preserve the actual 5 ms clock threshold. The next missing callback is next-tile interruption (`4270B0`); physical archer movement and public original ranged combat remain incomplete.

- Bind original movement blocker classification (`4272E0`/`440700`) to genuine Native geometry and Door state. Preserve AID/LOCATION read order, force the original flags5, distinguish a Portal match from traversal status, and retain query cleanup and complete rollback. Apply the actual server's normal Destroyed/Off exclusion mask to native ray and geometry queries. Combine actor/equipment initialization into one guarded read. Give local-authority children one V8 helper worker while retaining heap, scratch and inherited-option controls. Original-data commit, applied undo with RNG, stale unrelated Scenery rejection and clean teardown are verified; movement-start (`42E9B0`), physical archer movement and public original ranged combat remain unfinished.

## 2026-10-29

- Implement original movement scenery checks (`427640`/`4273B0`) through the genuine Native frame, current artwork and maintained Wall/Portal order. Share the numeric seam logic with ordinary Run. Consolidate the nine equipment reads into one guarded operation and give scenery its own Reference/Ground/artwork read set. Verify normal target refresh and scenery commit, complete undo with saved RNG, rejection of a late unrelated Scenery mutation, and clean teardown. Actual collision traversal, physical archer movement and public original ranged combat remain unfinished.

- Bind original approach sound (`4296D0`) to the genuine authoritative server sound policy, preserving the original muted return and active-frame sound reset. Verify commit, complete undo and recommit in the original encounter. Bind `425590` target refresh to the actual continuation/path services; its normal scene acceptance remains pending because the fixed CPU guard stops the run. Keep physical archer movement, audible presentation and public ranged combat in progress.

- Implement original HP-based life reads for genuine Source NPCs with no effective modifiers, including ordered effect entries whose actual definitions are empty. Reserve initial allocation and loader/prototype identity separately from current registry membership; reject copied/recycled actors and late stat, HP or life-projection changes. In the restored original encounter, verify the rabbit at 30/30 HP and produce the first eight directions in Goal79’s real common path. Verify approach commit/undo; at that cut, movement still awaited the original approach-sound callback and following motion operations.

- Reuse one genuine Native-body planning image for the original attack ray and path search. Traverse frozen scalar ray facts while retaining full world and transaction checks at the boundaries. Verify entry into Goal79, complete applied undo and rejection of a late unrelated Scenery flag change within the unchanged resource limits. The approach path now reaches a real nearby rabbit whose original HP/life query has no resource owner yet; shared movement directions and playable original ranged combat remain unfinished.

- Fix live Window Portal permission queries by combining current flags, verified artwork-frame state and original/candidate Unlock attachment ownership. Add a distinct retained Native Scenery writer policy using the actual Source factories, FX targets and Casting controller. Verify committed local continuation, full applied undo and independent preparation/discard in the restored original encounter, then follow the null transitions and `426F10`/`426E80` callbacks. Correct the earlier source-only classification; the common movement path and original archer movement remain unfinished.

- Implement the original local continuation path probe (`426500/426560`), with a fresh invocation buffer, original mode1 flags and the real World search/budget services. Explicitly bound the legacy uninitialized capacity to the structure's 200-direction extent. Read native offset fields from the actual actor state and support original window open-state queries independently of interactive Door state. Verify the complete 51-step player detour through 17 genuine Run/Save/Load segments, placing the player within search range. At that cut, the native probe still refused the next Portal permission query; positive native routing and ranged combat remain unfinished.

- Implement original `42B090` standing cleanup through the genuine Native actor and World transaction. Preserve the independent processing gate, concealment flag, artwork masks, explicit equal-value setters and original read order. Verify the complete no-route unwind with four cleanups, event cancellation, slot release, fresh-request rollback and changed-Native save refusal in the checkpoint-restored 3,428-entity scene. Add numeric and World-boundary checks; original archer movement and playable ranged combat remain unfinished.

- Join original goal6 (`ag_move_to_pause`) to the genuine Source attack payload. Recover its actual pointer-selected table and all callbacks with Ghidra, implement packed LOCATION comparison using field2/selector5, and skip null cleanup before operand recovery. Preserve the original 1,000 ms delay and same-cell goal contribution; verify idle clocks, due dispatch, full RNG/clock/state rollback and prepared-callback teardown in the real moved-player scene. Pass 93 isolated checks. At that cut, native standing cleanup (`42B090`), positive paths, archer movement and ranged combat remained unfinished.

- Implement original `4246D0 pathPause` through the genuine World combat-mode gate shared with the no-route action stop, following the executable exports. Verify the callback's commit/publication, full RNG/state undo and defining-method dispatch in the real 3,420-entity scene. Verify genuine PC Run, centered Save, fresh Load, continued Run and another Save; the native attack image then uses the moved player's saved position, still outside search range. Pass 55 isolated regressions. Positive path directions, original archer movement and ranged combat remain unfinished.

- Execute original native approach search against a complete retained world image and the actual common planning budget. Add a genuine Native Ground/CurrentAid join, preserve full Script/PC/Social checks with explicit inner-world undo handling, and retain both attempts’ consumed facts. Reuse the same validated image for the original retry, fixing duplicate snapshots that exhausted the 512 MiB test heap. The real 3,420-entity scene now commits the expected no-route result at distance60, restores RNG/budget/state on undo, rejects late unrelated Scenery mutation and releases prepared captures on shutdown. Verify 54 distinct focused cases. Actual path directions, original archer movement and public ranged combat remain unfinished.

- Bind native attack planning to the real post-startup Source Server factory, with a distinct retained service capsule for map/AI associations, terrain, PC motion, CurrentAid, Editor and social owners. Preserve ordinary Run planning’s separate policy and dispatch through defining methods. Pass 24 isolated boundary checks and the real 3,420-entity scene, observing two map/AI associations and 13 terrain sectors; verify instance-override refusal, caught-fault disposal and complete state/RNG rollback. The full planning image and shared-budget search still require integration; original archer movement remains unfinished.

- Connect the original approach prefix (`4280D0 → 426320 → 425BF0`, mode0) to the selected archer’s actual common path bank and retained planner-input checks. Read canonical held equipment, effective Strength and fire resistance; fix resource planning to accept the already validated Elf and Halfling profiles. Confirm original mode0 omits the Run-mode flag. Pass 88 distinct isolated cases across the final affected initializer and unchanged regressions, plus the real 3,420-entity scene through the first unsupported search operation `41F3C0` and complete fault/RNG rollback. Full route/planning-image services, original archer movement and public ranged combat remain unfinished.

- Add a distinct current-artwork planning snapshot for the genuine native archer, retaining the player and other captured source rows. Read the archer’s current word, offset and spell flags from its private captured candidate; preserve ordinary planning’s refusal of unsupported word providers. Join snapshots to the real attack ray and Goal79 preparation, with separate checks for inner world undo before script-state restoration. Pass 78 isolated regressions and real 3,420-entity scenes covering committed undo and shutdown with artwork checks still prepared. Full route/planning-image integration and original archer movement remain unfinished.

- Join selected original attack callbacks to retained checks of their actual Native state, Source data, payload work and common animation work. Keep invocation tokens short lived and release the checks on publication, discard and shutdown. Pass 34 isolated cases and real 3,420-entity scenes covering committed undo, rejection of changed physical data before commit, RNG rollback, replay refusal and shutdown with a callback still prepared. The existing 22-step attack sequence is preserved; the approach planner, movement and playable ranged combat remain unfinished.

- Add invocation-scoped reuse of the genuine Source input reader and retained weak DATA/allocation checks for planning. Read the first native equipment match across all nine worn slots, including the archer's real 8118 Armor resistance fields. Retire public ports before closing suppliers, release failed/discarded captures and keep execution identity separate from full script-state validation. Pass 31 isolated cases and the 3,420-entity scene through commit, undo, caught-fault RNG rollback and shutdown. Native work-state capture and route integration remain unfinished; the original attack sequence still reaches the unbound approach planner after 22 primitives.

- Load and seal the selected original archer's Stand/Walk/Run assets during server startup. Independently verify five native ART suppliers, all four palettes, 325 converted atlas files, frame deltas and the six requested artwork roles; retain the original Bow Run fallback to Unarmed Run. Bind the content to the genuine World/Input owners, include it in content identity and release it on teardown. Eight focused owned-format cases and the full 3,420-entity scene cover altered assets, stale owners, active-input reads and rollback. This completes motion-content loading; approach planning, live attack movement and public ranged combat remain in development.

## 2026-10-28

- Add one private Native owner for the selected archer's current animation word, flags, packed location and screen offset. Join it to the actual current-AID reader and Source physical-placement checks; preserve every ordered intermediate/equal presentation write through collision and lighting preparation. Verify all 52 selected lighting, Source-boundary and placement cases and rerun the actual 3,420-entity/22-step attack scenario with the genuine paired readers. Release finished Native receipt references. Movement callbacks, pathfinding and positive Native mutation witnesses remain pending; no public attack or save format is enabled.

- Extend the original attack interpreter with Approach79 and movement61/80 tables, preserving the same physical slot, frame stack, event and transaction. The real 3,420-entity scene now commits twenty-two primitives before the unbound Source planner, then verifies complete rollback of a caught fault. Add readable original near-target, sound, ranged-child, path-planning and movement-timing kernels; verify their lazy queries, native arithmetic and frame timing. Authenticate the archer's raw Dexterity 8 and original effects, yielding effective Dexterity and initial Speed 11. Append 200 private original motion files, including the genuine Bow Run fallback to Unarmed Run. Source movement and playable ranged combat remain unfinished.

- Port original combat-mode entry/exit, equipped weapon/shield artwork refresh and two-channel combat-music selection as typed kernels. Preserve fresh native queries, local turn refusal, both artwork installations and full old-flag restoration after normal artwork failure while retaining earlier music/RNG effects. Fifteen focused cases cover ordering and real ScriptEngine commit/undo/fault/retry behavior. Live audio, player combat state and Source activation still require their world services.

- Connect native attack continuation, posture and range callbacks to actual Source NPC/player inputs and ordered world ray traversal. Verify twelve individually committed scheduler primitives in the 3,420-entity scene: distance 60 exceeds the worn bow's range 10 and selects the native approach branch. Preserve complete state and RNG rollback at its first unsupported path operation. Add current target/motion and ray/visibility regressions, fix a startup import cycle, and append 68 original Default Stand asset files without changing existing data. Native approach movement, combat activation and playable ranged combat remain in development.

- Connect the first genuine Source archer to the original Attack18 request and the existing 216-cell animation scheduler. Read the actual worn bow, native training/speed, ordered stat effects and current carrying weight; verify request allocation and its running flag in the 3,420-entity server. Verify preparation discard, committed undo, explicit refusal of active attack saves and clean teardown. Add a dedicated factory binding and preserve normalized canonical PRO lineage without inventing loader records. Broader combat callbacks and saved attack/projectile state remain in development; see [original ranged combat](docs/re/ORIGINAL_RANGED_COMBAT.md).
- Add the visible archer and Gaylin's original resource-effect profiles, with protocol 23 client parsing. Keep the hidden Gaylin generator Off and exclude its known unlisted inventory item from the first attack profile. Convert and append 134 original Gnome bow asset files without replacing earlier data or shadowing archive entries; verify original palettes, pixels, frame metadata and two sampled atlases. This is asset preparation, with live animation and projectile rendering still pending.

## 2026-10-27

- Port the original attack request, artwork selection, release wrapper and exact Attack18/AttemptAttack19 state tables. Add a numeric attack lane in the shared animation scheduler, with transaction, cleanup, cancellation and callback-scoped speed-flag checks. Preserve projectile originating-object references through conversion, including non-Weapon parents. Convert the original projectile5048, arrow flight and HMF bow clips into a separate ignored dataset while preserving the existing scene. These are integration foundations; live Source attack/projectile/damage owners and saved attack state remain pending. See [original ranged combat](docs/re/ORIGINAL_RANGED_COMBAT.md).

- Add the original ranged-combat core: attack admission/animation/repeats, context initialization, hit-location and ammunition ordering, hit/Dodge/Fate dispatch, projectile creation/collision and impact hooks/damage calculations. Verify 41 isolated kernel cases and six Source-field controls, including native false retaining pre-debit RNG and caught faults rolling back the real ScriptDraft. Read all original6117 bow inputs in the actual 3,420-entity server without changing inventory, RNG, allocations or pools. Correct physical-component admission to use existing authenticated loader-proxy readers. Live attack-slot, wield/projectile/damage owners and active-state persistence are subsequent integration work; playable ranged combat remains disabled. See [original ranged combat](docs/re/ORIGINAL_RANGED_COMBAT.md).

- Join inventory notifications to the supported generic NPC Run: set the original speed-refresh flag without rescheduling the current step, retain the real operation owner through transaction cleanup, and preserve atomic undo after a late fault. Verify the genuine movement callback through its exact live frame/offset, unchanged paused deadline and next-step scheduling, including complete fault undo and retry with known Source inputs. Fix shutdown of prepared but unused script actions while Source resources are still alive; reject their later commit attempts. Recheck native consumption and same/fresh-server public Save/Load with the new content identity. Pass the production TS7 build and verify all 2,399 retail plus 12 owned script outputs. Independent motion profiles, broader speed modifiers and ranged combat remain unfinished. See [ammunition](docs/AMMUNITION.md).

- Connect the real native ammunition service in the supported original-data server. Verify bow consumption 37 → 34, existing PC/NPC pile transfers 37/20 → 34/23 → 37/20, the default Insert21 hook, insufficient-ammunition refusal and private notifications after the matching snapshot. Preserve quantities, caches, RNG and allocations when shutdown interrupts three native-call boundaries or a script catches a later operational fault. Verify public Save/Load after real native consumption: 37 → 34/save → 31/load 34, plus a fresh load → native 33 → load 34 while preserving saved JSON, creation history, RNG and observer privacy. Preserve original Error/AggregateError causes in ScriptError diagnostics without adding them to client error projections. New-stack insertion, active native movement recipients and ranged combat remain pending. See [ammunition](docs/AMMUNITION.md).

- Fix copied NPC ammunition restoration in the full original-data server. Verify a real generated NPC and its seven inventory objects through retirement, reactivation and fresh-server restore; retain construction quantity 20 separately from saved quantity 17, literal source cache aliases, allocation identities, RNG and every saved JSON value. Verify a saved held-item position across sector boundaries, complete cleanup after an injected spawn-preparation failure and safe reuse of all eight discarded pooled objects. Give copied ammunition one inventory placement owner and reuse the validated physical inventory for saved carrying weight, preserving the 4000/4001 capacity boundary and late-fault rollback. Native consumption and ranged combat remain pending. See [ammunition](docs/AMMUNITION.md).

- Activate ammunition ownership, read-only private counts/subtypes and schema 64 / rules v90 / protocol 22 checkpoints in configured Source worlds. Verify real owner Save/Load of a held stack at quantity 34 with immutable construction quantity 37, both in the same server and a fresh process. Preserve carrying weight, RNG and observer privacy. Fix AI checkpoint membership to accept genuinely Source-attested Ammo births; keep native transfer/consumption and ranged combat pending. Pass the production TS7 build, all 2,399 retail plus 12 owned script builds and all 175 Electron UI tests. Add the original forty-row MT-AI cache kernel, transactional private inventory notification journal and an animation-pool query that refuses unsupported matching goals. See [ammunition](docs/AMMUNITION.md).

- Verify retained and fresh finite ammunition restoration with saved quantity 34, immutable construction quantity 37 and the real carrying-capacity boundary 4000/4001. Preserve unmanaged initial Source rows and use a private saved-weight view plus one Ownership dirty join. Reject an overweight saved image, preserve RNG/quantities/allocation identities through late restore faults, and verify exact inventory revision undo and retry. Running-world activation and public ammunition Save/Load remain pending. See [ammunition](docs/AMMUNITION.md).
- Join normal ammunition births to the actual quantity, inventory, Source and Reference owners. Verify construction quantity 37, same-draft debit to 34, immutable prototype quantity 10, complete undo, a late Reference-activation fault, restored pools/RNG and successful retry/publication. This uses original PRO/MES/ART with authored MOB/terrain fixtures; running-world activation and complete ammunition save/load remain ahead.
- Continue the ammunition foundation: native consumption/transfer control flow, literal critter caches, signed arithmetic, editable server script APIs and four authenticated original creation templates. Preserve quantity, destruction and allocation lifetime as separate state. Full running-world save/load and ranged attacks remain in development; see [ammunition](docs/AMMUNITION.md).
- Recognise the original seed NPC's arrow stack while validating its native fields separately from constructor-owned AI and waypoint objects. A real pooled-entity/Source/Ownership/Reference/script fixture passes same-draft weight changes with genuine Gold inventory validation.
- Add ammunition to public Base/Visual item presentation and its spatial collection guards. Four focused checks pass for private-data exclusion, isolated presentation pools, loaded-prototype isolation and atomic refusal of tampered Ammo buckets. The strict TS7 engine check passes; this does not establish native rendering parity.

## 2026-10-26

- Pass fresh and retained public Loads of the exact paid H Save3 image, preserving HP 30, PC Gold 300, NPC Gold 100, body, clocks, RNG and kit count 9. An extra internal request without another public fee uses unforced rolls 17/93 and charges 9 → 8; active paused Save returns BUSY with file bytes unchanged, then retained Load restores 9. Refuse two stale epochs and pass four normal post-load frames plus final public Save. Keep the paid public rolls 46/84 distinct; GUI, active-goal saving, chase/portal and spell services remain outside the slice.
- Pass the actual original public Talk/H/skill-10/price/yes route after a genuine Source Fire 10 wound. Fee 100 changes PC Gold 400 → 300 and NPC Gold 0 → 100; native queued healing restores HP 20 → 30 with unforced rolls 46/84, kit charges 10 → 9, public action frame 8 and cleanup to Standing. Public Save writes the preserved idle schema 62 image. Fresh/retained public Load and active Save BUSY are verified separately; no GUI, public injury input or native PC Walk claim follows.
- Pass full production Build 60 on cut 486 in 124.495 seconds, with all 4,255 monitored inputs unchanged and all 2,399 retail modules compiled. Preserve the normal resource limits; this is build verification, not a rendering or performance certification.
- Preserve native FIRST semantics for original range condition 34 and meeting condition 10 without editing SCR1280. Use exact tile coordinate/distance rules and genuine persistent Reaction slots 1..9; a pending conversation in slot 0 does not establish a previous meeting. Keep unsupported location/travel and strict synchronous-capability refusals.
- Correct the first-fee registration/H queue phase order: install genuine References before H queue/body state and undo H before References/physical Gold registration. Pass the actual Source same-draft fee-25/request commit, complete undo and same-owner retry regression. This authored-fee transaction proof is separate from the subsequently accepted original-price paid H route; idle public Load verification passes separately.
- Join Source NPC 17102 goals 33/34 to one actual common queue with 216 cells, canonical AID/body projection and idle Queue/GenericUses/Render checkpoints. Protocol 20 carries the native body; schema 62 / rules v88 preserve independent Script/native clocks. The standalone H profile refuses saves while a healing goal is active. Keep chase/portal branches explicitly unsupported and retire blocked restore reservations safely at World teardown.
- Pass the actual Source public-Move/internal-queue witness through action frame 8, kit charges 10 → 9 and cleanup to Standing while the PC remains healthy. Pass four real-scene checkpoint gates and 11 focused network/desktop/body gates. The Source H adapter stages current Dialog 9 fees and queue requests together, with a genuine nullable supplementary query; this earlier healthy-PC witness did not exercise a paid HP recovery. See [health recovery](docs/HEALTH_RECOVERY.md).
- Join the original NPC healing backend to real Source PC injury, canonical HP, original RNG and retained kit lifecycle. Add the fixed NPC Gold grid and explicit hashed module/bootstrap selection. Pass 21 additional focused cases and 16 existing Near/context/Server-damage regressions; that backend increment preceded the queue/body/idle-checkpoint join above. Preserve native UniqueNpc no-jump behavior, including window-pane blocking. See [health recovery](docs/HEALTH_RECOVERY.md).
- Implement the original NPC Heal10 calculation, genuine NPC17102 skill/kit readers, transactional world-owned kit charges and the reviewed unarmed healing context. Retain the exact selected kit through hooks; use real Destroy2 veto/removal and native inventory compaction without a premature zero-count write. Add the optional original H service bridge and reviewed Human speaker profile while preserving training. Pass 30 new focused cases and 28 existing dialogue/training/catalog regressions. At that foundation stage, public retail healing still needed the Gold/animation/Server/checkpoint join; see [health recovery](docs/HEALTH_RECOVERY.md).
- Fix partial-map ground censuses referring to unloaded inventory exceptions. Validate the complete original MOB input before selecting loaded item/owner pairs; retain all map suppliers for auditing.
- Add original damage60 execution for the standalone Source PC: null attacker, TakingDamage hooks, five resistance queries, canonical nonfatal HP damage, Resting and HP/FT0/Poison0 notifications. Check actual worn slots, support unworn inventory, preserve nested/veto/rollback behavior and save wounds under rules v87. Positive fatigue/poison, worn durability and death remain subsequent work; see [health recovery](docs/HEALTH_RECOVERY.md).
- Pass seven production Server damage cases and 19 resource/enrollment/checkpoint regressions, including healthy source-to-wound, retained/fresh restore, healing, RNG and refusal controls. In the headless original Firepit scene, public Move runs SCR2752 and changes HP30→20 with raw seed0 unchanged. Public load preserves the wound in retained/fresh worlds; API healing reaches23 then30 HP and keeps the Resting timer. The run takes8.186 seconds with unchanged inputs, clean teardown and no runtime errors.
- Pass the earlier 25 census/resource cases and original-scene readiness checks. Convert and record 23 missing original ART suppliers locally. Those earlier readiness checks did not establish rendered visual parity, native PC Walk or the original H/Heal interaction.

## 2026-10-24

- Extract the native 66510 NULL-output eligibility probe from reserving insertion and add a private same-draft4356C0 Queue continuation after prior requests/notifications. Pass cohort182 strict engine typechecking, configured test typechecking and 47 selected cases (24 Queue/priority, one foreign-probe gateway, 22 pure grids), plus the existing Source182 reserving-path full adjacent pickup regression in 155.307 seconds, 141 successful boundaries, 1,265 unchanged inputs and no watchdog. The new 3 Queue cases cover request/retarget/reentry paths; equipment+ItemCandidate composition and a genuine positive NULL-probe remain unverified. Keep autonomous Host wiring ignored/disabled until actual CAP+ItemCandidate Reference registration, fresh supplier fences and real cleanup Motion/ItemFlags phases share one defining-owner finalizer. Earlier build14 remains prior-cut evidence.
- Pass production build14 retry2 in 88.364 seconds with all required TS7 checks and build stages: TypeScript 7.0.2, 1,574 authored source/declaration files, 2,399 retail and 12 owned script modules, and 4,076 unchanged monitored sources. Preserve the first 44.771-second attempt as a sandbox/process-permission failure (“spawnSync tsc EPERM”). The unchanged rerun used required process permissions at the same memory caps; no source repair or performance improvement is inferred.
- Pass the complete triggered Source174 Food10083 goal15→8→61→16 scenario: real native path/tile crossing, Get4 and fresh checker, sole WholeItemTransfer mutation, genuine callback-state0x80 notification, Insert21, final Standing, whole-stack cleanup and the following equipment sweep. Verify effect and final-ART late undo/retry and refusal of an unrelated zero-allocation contributor. The closed run takes 155.954 seconds and 141 successful boundaries (128 approach plus 13 tail), keeps all 1,264 inputs unchanged, peaks at 1,040,846,848 aggregate RSS bytes and triggers no watchdog. Standing uses actual6 FPS →166 ms and clears render field 0x147 bit27.
- Pass Source178 direct same-location15→16 after genuine7/5 movement centers the NPC on the dropped item and actual Core drain closes its released event/slot. The prelude takes 140 boundaries; pickup takes 19 (6 approach plus 13 tail), with no 8/61 during pickup. Effect/contributor-refusal/late-undo/finalStanding/cleanup/sweep checks pass in 157.872 seconds, with 1,264 stable inputs, peak 1,056,530,432 aggregate RSS bytes and no watchdog. The new fixture prelude ceiling 160 covers 128 movement/continuation plus 32 cleanup boundaries; no production callback, clock or memory limit changes.
- Pass Source176 public Save with Food already held at published16:0/control/0x80, retained Load late-Reference-apply rollback and public retry, then fresh-world public Load with five saved slots reminted against the current allocation. Finish16 without another0042A9B0 effect, including final-ART late undo/retry, whole-stack cleanup and the next sweep. The two-boot case closes in 191.364 seconds, keeps 1,264 inputs unchanged, peaks at 1,052,049,408 aggregate RSS bytes and triggers no watchdog; post-stop/event-loop/GC heaps 48,447,720/47,962,504 bytes remain below 128 MiB. Preserve Source175's test-matcher failure: the correct public injected-restore response is CHECKPOINT_INVALID; Source176 requires that code, one actual apply, the exact fault text and complete rollback, with no production relaxation.
- Pass strict engine typechecking, test typechecking and 56 focused cases on cohort168 (two effect permits, six item candidates, 48 transfers), plus two cohort170 inactive-World debit4 and pure61 row9 order/fault cases. Source174 selects no433270 callback; no live debit4 claim follows. The sets overlap earlier verification and are not a repository-wide total. Update Source content identity for the bounded goal16/Standing/debit4 behavior while keeping schema61, rulesv83 and protocol19.
- Keep recurring Source Host positive pickup disabled pending a read-only66510 selection probe and same-draft constructor composition; initially held/clear-NoBlock targets, broader hooks and tier transitions remain separate owner work. Pass the separate 83-case regression set in fresh processes against runtime168 / cohort176 tests: Queue/priority21, Route29, Motion19, permit1 and pureControl13. This overlaps earlier sets, including the pure cost170 case; do not sum them into a full-suite total. The current build14 receipt now certifies the required build stages for this cut; historical build13 remains earlier evidence.
- Verify the separately pinned original-world A2/B2/C2 chain: Lukan dialogue/rewards, both henchmen's native movement, retained/fresh active checkpoints, original heartbeat removal and client poses. Extended command waits and separate processes leave responsiveness and single-process retention unfinished.
- Add world-owned transient pickup state, genuine synchronous priority interruption, scoped native carrying/insertion metadata, and cumulative target-reference capture with common rollback. Keep the recurring Source Host's positive pickup refusal; the later triggered Source174 pipeline does not enable autonomous selection.
- Register native goal15 through the genuine common allocator, five captures and event at clock+5. Persist target lineage, 24-byte ObjectIDs and five 40-byte reference slots, then remint runtime handles through actual SourceRestore. Require schema 61 / rules v83; keep protocol19 and positive Source Host refusal.
- Pass the separate Source158 constructor/restore case with late undo/retry and retained/fresh public Save/Load in 72.785 seconds, unchanged inputs and no watchdog. Peak aggregate RSS is about 1.00 GiB; the largest post-stop heap is 44.3 MB (42.3 MiB), below the unchanged 128 MiB guard. Pause before registration; that historical Source158 case did not pump the later pickup callbacks.
- Fix Motion current-word peeks dispatching through an instance-shadowed offset method. Retain ordinary Aid quarantine and verify captured Editor peeks through prepare/apply/rollback/retry, with the original shadow-call count at zero. Rerun all 70 selected focused cases on cohort164, with strict engine typechecking and test typechecking; the Source165 fixture also passes its test typecheck. This selected set overlaps earlier verification and is not the full repository suite.
- Pass Source165's actual loose Food10083 goal15→8→61 approach prefix, selected-event quiescence and genuine external cleanup and three visibility/mover rollback probes in 81.277 seconds, with all 1,263 inputs unchanged and no watchdog stop. Use a controlled player spawn in a private Map metadata copy while preserving every original NPC/PRO/MOB/SEC/script byte; actual PC Drop and public movement create and vacate the endpoint. Preserve the earlier far-endpoint no-path failures. At that historical Source165 cohort, full NPC tile crossing, goal16 effect and final Standing were not yet witnessed; initially held/clear-NoBlock/Off approach domains and positive Source Host pickup remain bounded work. Historical production build13 passed in 95.288 seconds: full TS7 checking and every build stage for 1,573 authored source/declaration files, 2,399 retail and 12 owned modules, with all 4,075 monitored inputs unchanged. This does not establish new renderer or Wine acceptance.
- Connect bounded Source NPC ordinary insertion to real ART footprints, fresh unchanged encumbrance, CheckWield, native Queue equipment notification and Insert21. Track native item membership through the actual validated Ownership table apply/undo path. Pass the retail Food10083 stock-to-PC, Drop, NPC insertion, late rollback/retry and following equipment sweep.
- Preserve real loader provenance through canonical prototype normalization without fabricating loader stamps; bound native metadata checks and keep private records out of legacy callback results. Verify an active goal7 insertion's slot80 notification, missing-CheckWield refusal and late rollback with its common event unchanged. Qualify the optional legacy inventory callback as an explicitly fresh headless null policy.
- Pass 69 Reference cases, 17 Queue/priority/capture cases, 57 input/ownership cases, 18 recipe/nine container-prototype cases, 18 fixed-Key/14 metadata cases and 48 transfer cases in their recorded cohorts, plus production build12 with strict TS7 and all 2,411 script modules. This is not a full-suite or complete autonomous-pickup acceptance run.

## 2026-10-23

- Add a complete declared Source NPC movement factory with genuine per-actor Motion/Planner/Route/Queue/Pump owners, checked Human/Half-Ogre artwork, one common 216-cell scheduler and one shared planning budget. Aggregate touched rows through one physical Ground/Light/Pool frame and preserve held Source publication/rewind tails. Schema 58 / rules v80 stores the complete roster, one budget image and actual external interrupt order in `originalNpcMovement`; protocol 19 is unchanged. Keep legacy singular APIs sole-owner, default/clock-only Script hosts absent, and one movement payload per actor. Automatic event 10/Heartbeat 19 agenda production and shared same-actor Motion/turn arbitration remain unfinished.
- Connect native goal 7 to the selected Source actor's actual World/Queue, shared allocator, planning budget and checkpoint owners. Preserve non-running fresh requests and native retarget history; reject out-of-table saved state 7. Pass original-map walking, active/completed save/load on retained and fresh servers, tampered-image refusal and late restore failure/retry. Adopt native physical-slot eligibility and priority interruption in the real turn adapter, with a genuine executing-cell/new-allocation/cleanup/rollback witness and existing speech save/load checks. Generic agenda timers, the full Source roster and same-actor Motion/turn arbitration remain unfinished.
- Preserve each admitted NPC's Human or Half-Ogre body, equipment and palette identity through Walk/Run words, rotation and motion restore validation. Dispatch current-AID and Editor reads by actual actor allocation, invalidate stale planning captures on enrollment and refuse competing word providers. Verify independent two-actor gait commits and late common-finalizer rollback, plus the existing motion/input/Editor/planning regressions. Materialize the original Half-Ogre motion artwork into a guarded private overlay. The broader Source roster and automatic recurring NPC agenda remain in progress; see [NPC movement](docs/re/ORIGINAL_NPC_QUEUED_MOVEMENT.md).

## 2026-10-20

- Reuse immutable Reference rows and Ground facts/order strings after every existing fresh validation and callback; retain exact current-ID, offset, ordering and allocation-lifetime checks. Pass 164 focused cases, including six new regressions and explicit-GC lifetime checks, and the full TS7 production build for 1,456 authored files / 2,411 script modules. The original-data twelve-draft diagnostic passes; its adjacent-coordinate Route median changes from 99.23 to 93.28 ms before the Ground change. The unchanged live scheduler still fails: the first movement tick improves from 110.04 to 93.31 seconds but both clients time out. Keep default scheduling and Source SCR RunTo disabled; the next substantial reduction requires an atomic callback-free planning image, with current flags, artwork, life and Portal permissions supplied by their genuine owners.
- Profile the unchanged failing scheduler: its first movement dispatch takes 111.71 seconds; sampled inclusive time under native route planning is 84.22 seconds. Preserve the raw profile and reconstructed source mapping, with weighted-parser verification. Remove Route's discarded extra Input snapshot while retaining Planner's full before/after reads and all source/pose/bucket guards; capture the original Engine so temporary service substitution still poisons its genuine draft. Pass 56 focused cases, the unchanged original-data 12-draft diagnostic and the full TS7 build for 1,456 authored files / 2,411 script modules. Route read median falls from 122.04 to 99.23 ms (18.7%); no faster complete route or live scheduler acceptance is claimed.
- Preserve queued NPC state through genuine same-epoch registry changes, including pending events, animation clock/frame and full outer rollback quarantine. Fix `AuthorityScripts.load` dropping an explicitly supplied queued-movement host. Pass 77 focused cases (one additional GC-only case skipped) and the final full TS7 build for 1,456 authored files / 2,411 script modules. Add an explicit experimental Server scheduler; keep default and Source SCR activation disabled. Its fresh original-data check currently fails: after scouting was made cooperative, the first movement tick blocks for 110.04 seconds and both sockets report ping timeout. Preserve both failed runs and investigate repeated cumulative pathfinding validation before claiming live route completion; see [queued movement](docs/re/ORIGINAL_NPC_QUEUED_MOVEMENT.md).
- Replace Planner's discarded third Input snapshot with the same captured Engine draft-ownership check, retaining complete before/after source and Ownership validation. Pass 46 focused cases across four files, including two new authentication/fault-poisoning regressions, and the full TS7 build for 1,453 authored files / 2,411 script modules. The unchanged original-data 12-draft diagnostic passes again: three-sample Planner facade median falls from 127.91 to 90.89 ms (about 29%); Route adjacent-coordinate median falls from 153.95 to 122.04 ms (about 21%). Input timing remains similar. No new end-to-end route timing or default Server activation follows from this scoped improvement.
- Measure selected Source movement read costs with one fresh host and twelve discarded drafts, preserving the full 27,280-file / eight-save census, clocks, RNG, references and poses. Three-sample median facade times are 31.59 ms for Inputs, 127.91 ms for Planner and 153.95 ms for a simple Route adjacent-coordinate calculation. The 29.23-second diagnostic and its strict typecheck pass. These measurements guide subsequent scoped validation work; no performance improvement or normal Server scheduler acceptance is implied.
- Compose the selected Source NPC's queued movement with genuine spell/effect writer exclusion, independent inactive action accounting, saved-RNG footsteps, source-absent Trap hooks and one accepted animation clock. Commit Queue/Route/Motion together and rewind event, slot-generation and cancellation state after faults. Add transactional readable `game.runTo` / SCR74 delegation; its Source host and default automatic scheduling remain unbound. Keep all critter pose/Off/travel checks while charging their trusted batch once within the unchanged script limit. Pass 101 focused cases across seven files and the full TS7 build for 1,452 authored files / 2,399 retail and 12 owned modules. Pass the original-data Gold/rotation/same-and-fresh Save/Load baseline followed by a genuine six-tile queued route: 317 transactional operations, 36 events, checked Run/Standing/public poses, saved RNG, protected bytes and clean teardown. The complete case takes 447.09 seconds; responsiveness remains unfinished. Queue checkpoints, registry rebasing and mixed Casting events remain separate work.
- Add the selected Source NPC's per-world Queue ownership and Queue/Route/Motion finalizer, with explicit checkpoint restrictions and reversible outer rollback. Recover native slot400 terrain/collision behavior and armor/terrain footstep selection with saved RNG. Verify 109 focused passes with three existing GC-only skips, the original-data movement/rotation/Gold/same-and-fresh-server Save/Load regression, and the full TS7 build (1,446 authored files; 2,399 retail and 12 owned scripts). Script-driven queued RunTo remains work in progress; see [queued movement](docs/re/ORIGINAL_NPC_QUEUED_MOVEMENT.md).
- Add paused, centered-idle checkpoints to selected Source PC movement v7, using modern schema 51 / rules v70 and unchanged protocol 17. Persist strict Motion identity/location/revision with the genuine standing AID image; rebind the same owners through a NEW Resource generation before derived Light in the existing reversible coordinator. Refuse active routes, pending work and retained offsets. Pass the focused SourceWorld (34), Inputs (16 plus one GC skip), default SourceWorld (17 plus one skip), Walk (14 plus one skip), Run (7) and direct Motion (4) invocations; the two composed restore cases also pass separately without being added again. Pass full TS7 build63 in 64.69 seconds and focused test typechecking. Pass one actual Source same/fresh-host public Save/Load case in 131.14 seconds: Run/Door progress and two private inventory rows restore, the new generation accepts a subsequent Run, and saved/source bytes and clean teardown remain verified. This is inventory persistence without an ownership mutation. Pass all 28 native gates in 131.435 seconds using 18 real inputs at default 1280×900: paused centered Save, Door mutation, Load/new Script epoch/restored pose, and a fresh native Door Use. The viewed PNG is the pre-Save paused Walk. Keep 5,742 runtime inputs, the complete Source/script suppliers and eight protected checkpoint/receipt files unchanged, with measured main/renderer limits, explicit server heap/OS evidence, empty fault lists and clean group shutdown. Preserve the first Save-then-unsupported-Gold-drop diagnostic without a Load or ownership-mutation claim. Earlier v6 frame timings remain historical; moving checkpoints, original save compatibility, Source travel and broad gameplay are not added.
- Repair the checkpoint-party test facade's missing mandatory Resource phases and combat rollback preflight; preserve all four single-map/world-map placement and late-fault scenarios. All four cases and the focused TS7 check pass. The original stale-fixture failure remains recorded; production checkpoint code is unchanged and Source-motion Save/Load is still unavailable.
- Protect initial Source Entity/Prototype identity structure while retaining mutable gameplay state, private terminal allocation lifetimes and explicit full-validation exclusions for foreign birth templates. Preserve writable own-data descriptor flags in inventory/party transactions and recapture Door receipts after protection. Use fresh complete population reviews for ordinary Source Light reads; no approval cache is added. Pass focused lifecycle/guard/ownership/Light regressions, including 22 current Light-population cases and 73 guard/context passes with one existing explicit-GC skip; overlapping invocations are not summed. Pass TS7 production build62 for 1,362 authored files / 2,399 retail and 12 owned scripts. The equivalent current two-frame diagnostic improves v5's 926 / 912 ms to 861 / 831 ms (about 7% / 9%) with identical poses/route and clean logs. Preserve the rejected first 1,551 / 1,571 ms trial. Pass all 23 current native7 Door/Hide/Show gates in 115.618 seconds at default 1280×900, with a viewed original PNG, unchanged inputs and clean shutdown. Responsive cadence, Source Save/Load, travel and broad gameplay remain unfinished; protocol17 is unchanged.
- Use a weak expected-roster recipe and fresh phase-local Reference/Light checks in the selected source-PC v5 profile. Retain full membership/cache, captured bindings, dynamic lineage and transaction-phase fences; keep one final preparation review after canonical callbacks. Pass 141 of 142 cases across nine files with one existing explicit-GC skip and full build58. The equivalent two-frame Source7 diagnostic improves from 1,200 / 1,178 ms to 926 / 912 ms (about 23%), with identical poses, empty fault lists and unchanged source/script/protected inputs. Movement remains far from realtime. Preserve the slower v4 descriptor-graph trial. Pass all 23 v5 native Door/Hide/Show checks in 119.051 seconds at default 1280×900, with a viewed original PNG, same-command centered action, unchanged inputs and clean shutdown; earlier native5 remains historical. No new protocol, full UI, Save/Load, travel or broad gameplay acceptance follows.
- Add keyboard-accessible Hide panels / Show panels for the right action stack, preserving mounted target/detail state, private Close/recovery barriers, independent Pause and a reset on new start without game commands. Pass four new HUD cases and 17 selected UI regressions: 21 exact cases / 264 assertions across three fresh processes under unchanged resource limits and the official 154 discovery guard. Prior full UI162 remains historical; no full 166 execution is claimed. Add a void full-population review for discarded Light snapshot output while retaining every fresh ordered membership/lineage/cache and receipt-phase guard; its 77-case invocation passes 76 with one existing explicit-GC-dependent skip in 11.29 seconds. No performance gain is claimed. Pass full build55 in 63.78 seconds for 1,360 authored files / 2,411 scripts, before the later directly loaded smoke CTS's separate focused TS7 check. Pass all 23 default 1280×900 native Door gates in 132.835 seconds: real Hide/Show without resize or pan, paused Walk frame9/offset[-1,0], same Use command6 centered Stand/action, retained selected-Door controls and near Use11/12 close/open. Root viewed the original 1280×900 paused PNG. Preserve exact current source/scripts/eight protected Saves, measured-role resource evidence, empty application/server fault lists and clean group shutdown. Keep the resized native3 and earlier HUD-occlusion failures separate; native4 was only a prelaunch build-log-parser refusal with no game process. No new full UI, native container/Talk or Wine claim follows.
- Join world-object Use approaches to the selected source-PC native Walk motor. Retain one accepted command, target allocation/context and current action checks; release centered Stand before applying the existing action once. Enable the reviewed idle inspection, inventory and dialogue/merchant routes while retaining held-item Use, character/combat mutation, travel and checkpoint restrictions. Correct initially distant original Talk to captured Near1 with lazy typed geometry, keeping immediate distance<5 readiness separate and never executing hypothetical Unlock probes. Completed focused invocations report 124 cases across eight files, including eight selected default-network top-level cases with ten nested cases; these overlap older coverage. Preserve the actual near-close failure at the unchanged 1,000-instruction Script draft budget: capture the full occupancy registry/pose/flags but charge draft Off reads only for relevant nonignored objects on the Portal tile. Pass three genuine 1,200-object blocker/entrant regressions within the complete 16-case Portal invocation. Pass the actual Source7 owner/observer Door/toggles, private container Inspect and Sogg/Talk case with unchanged inputs and clean teardown, and production build54 for 1,360 authored files / 2,411 scripts. Preserve earlier 420-second healthy-progress timeouts and sandbox build51 EPERM separately. The accepted actual case takes 436.47 seconds, so expensive validation remains a major performance gap. Pass all 23 native Door checks in 132.435 seconds: ordinary work-area-clamped 1600×900 resize, real source Portal click, frozen Walk frame9/offset[-1,0], same Use command5 centered completion/open, idle no-replay and two near UI toggles. Root viewed the original 1600×900 paused PNG. Keep measured main/renderer V8/OS limits, explicit server heap/OS evidence, unchanged source/scripts/eight protected Saves and clean shutdown/group exit. Preserve two failed native pilots where the default 1280×900 HUD blocks all Door points; resize fixes this witness, not the default layout. No new UI162, native container/Talk or Wine result is claimed. Preserve the completed Run/build50/native2 baseline and earlier diagnostics separately.
- Add selected ordinary source-PC16086 Run using genuine carrying, native encumbrance, positive source FT and empty Spell/Critter flags. Protocol 17 carries immutable per-Move intent and a subsequent-Move UI preference; actual source poses retain gait authority. Pass 183 focused Node cases, all 162 UI cases across four fresh processes, production build50 and all 21 native Run checks. Actual owner/observer Walk/Run routes preserve Pause, same-command centered completion and unchanged ordinary FT; the real NPC birth witness is idle Walk. Correct the unreachable Movement selector through the interactive Local game panel and preserve the first native failure. The fresh native check uses real Run selection and artwork, unchanged inputs and clean shutdown. Source-motion checkpoints, travel and broader fatigue-counter/exhaustion/status rules remain unfinished.
- Enable normal NPC generator births in the experimental source-PC Walk profile. Rebind movement and input readers across coordinated registry changes while retaining the same player allocation, route, frame and offsets; preserve rollback ordering and reject unsupported mixed mutations. Pass 95 focused cases, the actual Source7 route with an idle NPC birth (3,420 to 3,428 objects), TS7 production build48 (2,411 scripts), and all 20 native Move/Pause/Resume checks. A separate genuine fixture verifies registration during active Walk. Recover four original Run-policy functions from a protected Ghidra copy; keep Run, source-PC Save/Load and travel unavailable until their remaining state and policy requirements are implemented.
- Cache verified script modules and private import bindings per session, while retaining first-load checks and new-session content identity. Compile the exact hashed bytes, clear failed partial definitions and refuse loading resumed after disposal. Preserve editable TS as source of truth; rebuild and start a new session for edits. Pass 20 loader, eight provenance and 31 script-runtime cases, TS7 typechecks and production build47 (2,399 retail / 12 owned modules). Pass the actual Source7 owner/observer route and all 20 native Move/Pause/Resume checks with unchanged assets/checkpoints and clean shutdown. Two measured frame updates fall from 1,195 / 1,214 ms to 1,049 / 1,028 ms (about 14% mean reduction); movement still needs performance work. Preserve and revert a slower allocation-reader experiment rather than retaining it.
- Add an explicit experimental controlled-PC16086 Walk route driver, genuine retained motion/input/AID composition and optional exact-frame client source poses. Join each accepted frame to physical/reference/light state, preserve partial logical crossings before target-center completion, and retain offset on interruption. Bound elapsed clock advancement and due-frame debt; keep the trusted `--source-pc-walk` profile separate from default 1000 ms-per-tile routes. Its scope is plain Move, Pause/Resume and idle read-only views; Run, approached actions, travel, Save/Load and registry-generation transitions remain unavailable. Preserve the first actual Source7 route failure at an unsupported generator registry change. Select a fingerprinted, announced fixed-roster policy that holds new generator preparation without changing native disabled flags, while retaining existing NPC AI and ordinary script/calendar/decay processing; all registry rebinding remains unsupported. Pass the separate 26-case NPC birth/AI fixture suite. Pass one bounded actual Source7 owner/observer public-route scenario: original ART frame/offset, two partial crossings before center, paused phase, multi-segment completion, blocked-target refusal and trusted retained-offset interruption, with clean teardown. Retain the published reference generation for fixed-roster frames while preserving complete fresh membership/lineage/allocation/pose/render guards; pass the new ten-case Light and eighteen-case composed suites plus existing regressions. The actual route passes in 76.26s; measured per-frame updates fall from about 1.7s to 1.2s, so responsiveness remains unfinished. Pass TS7 production build46 (1,349 authored files / 2,411 scripts) and the actual Source7 native Move/Pause/Resume check: original-atlas frame9/offset[-1,0] holds while paused, then command5 completes centered. Verify actual Electron V8/OS limits, unchanged data/scripts/eight protected checkpoint/receipt files and clean application/server shutdown. Preserve two earlier harness failures separately; no Wine cadence or performance parity is claimed.

## 2026-10-19

- Add genuine controlled-PC motion inputs (13 cases), private transactional standing-direction AID (10), branded original Walk/Run content (10), and optional SourceWorld content loading/cleanup (6). Export the original eight-rotation suppliers, preserve all 65 existing Walk files and stage 69 additions without changing Source6 data or retained Saves. Pass actual Source7 headless startup with clean teardown and TS7 production build43 for 1,341 authored files / 2,411 scripts. Keep the Server AID writer disabled and player routes at 1000 ms per tile; native player locomotion remains unverified.
- Preserve selected source spell owners through genuine quiescent runtime registration and outer rollback, and fix a retained-receipt WeakRef closure leak. Reduce repeated lighting work with selected actor checks, immutable ambient metadata and one public light frame per broadcast; retain per-connection item disclosure. Keep component-name caching primitive and bounded, and registration Map validation fresh and ordered. Verify 201 cases across 11 files, then 86 reference/seed/population cases. On a genuine original-world Save, selected seed reads reduce fresh Load from 8.442s to 3.280s and let Talk complete in 1.863s under its unchanged acknowledgement limit.
- Implement source numeric NAME condition20 with native MindControlled-first semantics, preserve standalone item-destruction contexts, and publish checkpoint registrations after dependent light/reference consumers. Pass the real Source6 Salve loop from original spawn: original dialogue/barter purchase for 84 Gold, normal movement, consumption, queued Heal55→58 and paired902 retirement on both sockets. Restore genuine pending/active public Saves in fresh and same servers with exact saved clocks/words, no item resurrection or duplicate healing, and zero runtime error logs. Preserve earlier state-only passes and their newly exposed publication-error diagnostics.
- Correct source portal light sampling to use the requested original ART direction independently of its physical atlas rotation; pass all seven focused cases. Pass TS7 production build39 for 1,334 authored files / 2,411 scripts and native Source startup19/active20 checks (14/23): actual original-world rendering, unchanged active Save, paused GPU contribution/capture, resumed frame advancement and natural paired902 retirement with clean application/server logs and teardown. Honor the staged module's declared script manifest; retain the earlier incompatible-manifest rejection and failed diagnostics without editing save identities. Recover the bounded original speed-query helper for future controlled-player locomotion; player tile timing remains unchanged.
- Compose the selected source spell world in AuthorityServer, add native range/ray item approaches and private NPC targets without an authored Combat roster, and join private word/run/Casting restoration to the outer checkpoint barrier. Move saves to schema50/rules v69 and wire clients/desktop to protocol 16. Recover original mapinfo/SEC hourly indoor/outdoor ambient schemes from seven guarded Ghidra function exports, preserve native integer interpolation and correct floor ordering across dual client buffers. Complete the selected source light ART supplier closure without editing source actors or geometry. Pass 258 distinct focused cases across 14 files, TS7 production build35 for 1,328 authored files / 2,411 scripts and the existing eight-check native potion regression. Retail casting and source save/load remain unfinished.
- Add strict private source-overlay images and prepared source bindings for genuine registry/Resource-generation restores, retaining common light/render undo and outer rollback quarantine. Integrate the optional authoritative per-lane client snapshot path with native100/dry actor proof, selected PC87/NPC100 geometry, reusable verified artwork and stale-context cleanup. Verify 163 distinct targeted cases and production build33 for 1,319 authored files and 2,411 scripts; pass the native potion/storage/checkpoint regression with unchanged inputs and clean shutdown. Keep legacy transient events unchanged; source Server activation and checkpoint schema integration remain disabled.
- Add an explicit source current-overlay-word owner with reversible slots, frames, clock and derived flags, joined to the common light/render transaction. Preserve native first-empty/compensating-clear order, next-continuation paired cleanup, PC/NPC AID selectors and independent light fields. Verify 137 distinct targeted cases across 11 files and production build32 for 1,311 authored files / 2,411 scripts. Pass the existing native potion/storage/checkpoint regression with unchanged inputs and clean shutdown. Close two native AID selector bodies in a protected Ghidra copy. Keep source Server activation, current-word persistence and per-play scale presentation unfinished.
- Pass all 20 checks in the owned native Salve scenario on production build30: original Talk/Buy for 84 gold, real NPC damage, completed retreat, ordinary Use, consumption, HP4-to24, paired spell902 screenshot capture and natural expiry. Preserve observer privacy, clean logs, unchanged inputs and full process-group shutdown. All TS7 production checks pass for 1,309 authored files and 2,411 scripts; retail source-NPC casting remains unfinished.
- Allow ordinary movement while the client refreshes its private combat view. Keep attack/cancel locks, retire pre-move target capabilities before the movement RPC, and reject stale read replies across world, actor and epoch changes. Recover a rejected move through a fresh read without retrying movement. Pass 114 client/runtime cases across five files; the Native25 trace independently records the original rejection at7HP/7FT before any move was emitted.
- Prepare the selected spell902 assets on map-catalog attachment and reuse verified frame leases across effects. Retain at most two single-rotation atlases, release them with their context and last borrower, and preserve authoritative expiry. Pass 88 rendering/effect cases including 13 new preparation, teardown and error-observer cases. Native26 subsequently records readiness at frame 0 and verifies visible capture.
- Read the selected source NPC17190 current ART through its genuine GroundSources/Manager/prototype/resource binding. Preserve its UniqueNpc instance override and different Critter prototype, named-selector checks and restore/transaction lifetimes. Pass all 20 reader cases, including GC, and 45 related spell regressions; no mutable ART ledger or Server casting grant follows.
- Decode and construct native family14 EyeCandy ART words and retain selected Salve constructor facts behind the genuine verified spell-content capability. Preserve requested palette/rotation independently of physical resource fallback. Pass 19 codec/content cases, 68 related regressions and strict engine compilation; mutable source overlays and retail casting remain unfinished.
- Require the selected source Salve backend to pair its pool with authenticated source-initial-empty overlay fields. Preserve real source Heal55-to58 and separate light cancellation; pass all 10 composed backend cases, including default/foreign pool, own-field override and teardown refusals. Retail casting and Server enablement remain unfinished.
- Extend the source-reviewed peaceful NPC branch to the selected unconscious/dead PC16086 with unchanged native/current name, flags, no-party, reaction and alignment proofs. Reject late same-draft WillKos hooks before world effects apply. Pass 17 activity, 21 ScriptDraft and 98 related regression cases. Native23 has clean logs but fails retreat after player death before Use; no rendered-effect acceptance is claimed.
- Retain compact canonical-PRO byte/loader witnesses through genuine GroundSources and authenticate captured source effect owners without weakening the source assertion. Pass 54 source/pool cases and 79 related light/backend regressions; current overlay writes, underlays and Server enablement remain subsequent work.
- Fix the native peaceful-NPC adapter halt when its living controlled NPC target focuses an unconscious player outside the observer radius. Preserve the source-proved zero-assistance relation and all target, party, source, fault and callback guards. Pass 12 activity cases and 45 existing AI cases; verify the actual 2HP/0FT failure in Native21 before changing the guard. Native verification after the fix remains separate.
- Authenticate explicit initial-empty original foreground/background/underlay fields for declared raw-PRO/MOB suppliers in the common effect pool. Pass eight cases and 79 light/effect/backend regressions. Keep zero/null/hole semantics, genuine Manager/prototype/source lifetimes and kind8 refusal; leave GroundSources converted-PRO retention and mutable storage explicit prerequisites.
- Recover a private inventory read rejected during movement with one read after that exact authoritative movement completes or is interrupted. Recheck world, Manager, player allocation and epochs; keep unrelated errors terminal and never retry Use. Pass all 35 item-use client cases, all 60 network cases and TS7 engine/test compilation. The current native run now consumes the purchased Salve after retreat and reaches24HP from the captured4HP baseline. Its visible-effect lifetime capture still fails; preserve the failed report and clean shutdown/input checks.
- Capture the three original overlay fields as detached7/7/4-word source evidence, preserving whole-field inheritance, selected-null/hole zero, exact unsigned sentinels, sparse extras and source spans. Pass ten independently encoded native-byte cases and formats/converter compilation. Mutable runtime storage, client underlays and persistence remain subsequent work.
- Compose the selected source PC16086-to-NPC17190 Heal backend with genuine campaign skills, current AID, full source-world range/ray admission, Resources and source light population. Pass seven composed cases, including pre-use readiness through an earlier Resource participant, Heal55-to58/effect902, real light-slot clearing and late-failure rollback. Keep retail consumption, queued execution/restore, source overlay storage and Server enablement separate.
- Import the source Salve world's additional light catalog from 49 native prototypes, 13 sectors, nine Light ART suppliers and actual Tile0 artwork. Keep recipe-native suppliers distinct from a differing loose-file alternative, retain all source bytes, and leave source-instance population and spell execution to the later world composition.
- Own and cancel authored GUI background animations across rerenders, sprite/configuration replacement and teardown; skip identical self-resource readings. Pass all 160 UI cases / 1,418 assertions once across four fresh capped Electron processes, including real DOM animation counts. Retain the local server's redacted diagnostic tail through pipe closure and record actual exit/close/stop ordering; pass 18 lifecycle cases. Native17 disconnected during retreat before Salve Use; its cause and native healing pixels remain unverified.
- Preserve the explicitly selected item-use target through pending inventory refreshes, then revalidate the private owner and target permissions. Bind the legacy self health/fatigue vials to canonical resources with actual-point labels, ratio fills, unknown state and teardown. Pass all159 UI cases/1,391 assertions exactly once across four fresh capped Electron processes, including five new race/render/lifecycle cases. The native Salve gameplay rerun remains separate.
- Preserve explicit native NULL item parents on canonical prototypes and inherited instances, retaining pointer/ObjectID encoding differences in provenance. Leave nonnull GUID ownership to the complete region join. Pass 61 related conversion/current-art cases, including four new real encode/parse regressions.
- Select source fist, Stunned and FallDown artwork for owned combat presentation through detached render descriptors. Preserve inherited Prototype appearance fields, equipped attacks and asynchronous queue/epoch guards. Pass eight new cases, 33 existing combat/movement/picking/placement cases and the complete TS7 production build. Import twelve original PC/NPC clips with all four palettes/eight directions. Regenerate the owned stage from current source conversion and its exact workshop opt-ins. Native15/16 reach real room entry, NPC damage and retreat without missing clips; a pending inventory refresh clears the selected Salve target before Use. Native healing-effect verification remains pending.
- Bind the unchanged source controlled-player current-AID word to its genuine loader/prototype, resources and script world. Pass twelve focused cases including actual GameMap inheritance, transaction rollback/publication, restore invalidation and disposal. No mutable animation ledger or source spell-execution admission is implied.
- Resolve the source Heal context's effective Backstab-zero branch from actual campaign packed skills and reviewed current/staged stats. Pass eleven focused transaction/lifetime cases and 64 resource, Heal-context, campaign and social regressions. Keep nonzero facing/perception branches explicit; loaded source-NPC spell execution remains separate.
- Retain exact unsigned CURRENT_AID in converted dynamic visuals alongside their readable selectors. Add the recovered art-animation/prone kernel with native flag/type short-circuit order and lazy art reads. Pass ten focused cases and 47 existing projection/ART cases. Source-world execution admission remains separate from this conversion and arithmetic foundation.
- Pick world artwork by its current frame's alpha instead of transparent rectangular padding. Preserve opaque NoBlock hits, trimmed hotspots, mirroring and door-frame changes; unloaded sprites have no hit until artwork arrives. Reject off-frame points before CPU pixel acquisition. Pass nine real Sprite/EventBoundary cases, ten existing gesture/placement cases and the complete TS7 production build. Native room-entry and Salve rendering verification is in progress.
- Prevent camera drags and cancelled/outside releases from issuing gameplay clicks. Use the viewport's completed click classification while retaining the actual object target and hover behavior. Pass seven genuine Pixi/Viewport click, drag, threshold, cancellation, outside, re-entry and pinch cases plus the complete TS7 build. A fresh native Salve rendering check remains pending.
- Pass the complete original merchant/owned-combat Salve route through real purchase, NPC damage, consumption, pending save and fresh-server restore. The ordered Use/Examine/Save batch finishes in 7.906 seconds within its unchanged 12-second limit. All 33 gameplay checks pass, including one source902 event per owner/observer, pending-action and stale-epoch rejection, unchanged inputs and two clean stopped hosts. The 22 source-world startup checks and 23 unchanged-image restore checks pass separately. Native rendering remains under verification: attempt8 exposes a raw tap after a camera drag and correctly stops before healing.
- Combine Equipment's fresh ownership validation and detached actor inventory read within one private invocation, retaining source-zero admission, quantity/weight providers and terminal callback-drift checks without a cache. Separate read-only owned action status from equipment permission validation; keep genuine actor/resource/state/draft fences and unchanged full backend checks. Pass 108 focused status/activity/backend/heal-context/combat/resource cases, 42 inventory/census/equipment/Gold cases and the complete TS7 build. The subsequent source-world route passes as recorded above; native Salve rendering remains under verification.
- Preserve native Salve attempt5 as failed evidence: actual dialogue, Buy, character upgrades and door Use succeed, but a trusted pan ends over a DOM panel before room entry. Application logs remain clean and shutdown/input checks pass. Author bounded canvas-only drag paths without changing engine state, route or acceptance gates.
- Restore owned spell lights against the checkpoint's common entity registration. Keep strict render identity checks and verify fresh registry installation, rejection of an omitted registration, rollback after a later failure and a clean retry in 15 passing light-system cases. The complete TS7 build, all 22 source-world startup gates and all 23 fresh pending-cast restore gates pass: public Load keeps the real wound/cast paused, Resume heals and sends source902 once to owner/observer, and shutdown releases all allocations. Native pixels and the queued Save deadline remain separate work.
- Correct consumed-Salve retirement to discard the conversation changed-state result while retaining the strict synchronous notification contract. Pass all 15 focused backend cases, including actual server callback wiring, real Heal/902, rollback and one-time publication, plus the full TS7 build. The live route reaches real NPC damage, consumption and a pending checkpoint. Preserve its initial late Save/publication-error run as failed evidence; the corrected fresh-host restore passes separately, while native pixels and Save responsiveness remain under verification.
- Bridge the native peaceful-NPC adapter to current owned Utility AI and combat activity. Distinguish idle enrollment and ordinary navigation from actual attack focus; read canonical health without changing imported source fields. Authenticate observations across callbacks, object reuse and save/load. Support unmanaged runtime births without requiring a loader-time document, and bind combat after its construction. Pass 165 selected cases. Keep unsupported protection and native combat-assistance branches explicit; the live source-world Salve sequence remains under verification.
- Preserve player interaction views through proved quiet nearby native NPC callbacks. Require no invoked hooks, live and pending absence of every reached Heartbeat/WillKos binding, and unchanged flags. Keep all native assertions, RNG draws, saved deadlines, callback counts and reversible effects; bound hooks, flag changes and births still invalidate views. The live source route reaches Gaylin's original dialogue and buys a Healing Salve for 84 gold; its subsequent character-purchase revision race prompted this fix.
- Refresh private held-item targets after controlled health, fatigue or action-readiness changes. Handle stun expiry during ordinary hit feedback, coalesce client refreshes and discard stale responses. Reuse the owner-only invalidation packet and genuine server eligibility checks without an extra inventory scan or a protocol change. The full TS7 build and native Electron potion/storage regression25 pass with clean logs, unchanged inputs and server shutdown.
- Advance an empty original-spell scheduler without repeated actor/inventory reviews inside the transaction, retaining world/player lifetime checks, clock scaling and rollback. Require private empty cast bindings and empty goal storage; active casts keep full validation. Pass 40 focused cases and the complete TS7 build. Large source-world responsiveness and live Salve gameplay remain under verification.
- Replace repeated ownership scans within one validation with private indexes, retaining raw claims, all Item-parent backlinks and callback drift checks. Avoid item-specific reads on plain world objects. Pass 373 selected cases across 25 files, the 19 census regressions after a TypeScript-only narrowing fix, and the complete TS7 build for 1,282 authored files / 2,411 scripts. Correct stale Remove28 event expectations and use genuine resource services in manual server fixtures; full source-world Salve gameplay remains under verification.
- Add pre-consumption Salve eligibility checks, explicit world execution/storage policy, transaction-safe scalar foreground/background cancellation and genuine overlay-light removal. Preserve paired layers, reject stale asynchronous completions, save the separate authored empty-light owner in schema49, and require protocol15. Verify422 selected cases across29 processes, the full TS7 build for1,281 authored files /2,411 scripts, and native potion regression20 with clean logs and teardown. These checks precede the pending-cast Examine guard; genuine Salve gameplay remains under verification.
- Distinguish owned real-time combat from native turn-based AP accounting so enabling attacks no longer blocks source door Use. Initialize equipment after native Gold and carrying-weight services; retain strict inventory and source checks.
- Keep Gold ownership contexts separate from NPC/item contexts during runtime reference restoration. Permit read-only spell-run queries during script finalization while retaining transaction checks on mutations. Block script-running object Examine during pending casts; retain null-target pane clearing.
- Verify197 selected cases (188 isolated component/composition cases plus9 actual server checkpoint cases), the complete TS7 build for1,274 authored files /2,411 scripts, and native potion/storage regression19 in23.725 seconds with clean logs, teardown and all1,459 suppliers unchanged. Close two cleanup bodies/448 bytes in a fresh sealed Ghidra copy; default Salve enablement and its native UI witness remain unfinished.
- Compose the owned real-time Salve backend with genuine actor/resource/skill and unarmed inventory contexts, default Food consumption, the idle script-clock transaction and schema48 pending-run/goal restoration. Limit the first private target capability to the wounded controlled actor; retain explicit unsupported cancellation, weapon and broader retail context branches. The default data is unchanged; a native Salve UI witness remains outstanding.
- Share one authoritative EyeCandy pool with seven slots per actor across script and spell catalogs, including actor incarnations, clock, slot assignments and ordered publication. Merge both client event lanes and reject global sequence reuse, mismatched shared state and stale resource completions. Preserve single-catalog playback. See [current item-spell verification](docs/re/ORIGINAL_ITEM_SPELLS.md#current-verification).
- Add selected spell150 admission/Begin processing, native range and projectile traversal, and reconstructed line/projection geometry. Correct retained-target LOCATION retries, consumed-source checks, parent-owned Heal context and ordered Begin/End writes using bounded executable evidence. Preserve explicit unsupported host branches.
- Add modern pending-run snapshots with historical consumed-item provenance, fresh restore generations and authenticated world/reference/resource joins. Capture five queued-goal references in the same transaction prefix. Outer pending-cast checkpoint and live Salve Use integration remain in progress.
- Add a separate spell902 transport/catalog/playback lane over the existing transactional effect renderer. Publish selected resource-only retail NPC poses and resolve basename-indexed client allocations by unique source path. Retain folded source SPELL_FLAGS for exact spell obstacle queries; resource facts see staged HP damage and Off changes. See [item spells](docs/re/ORIGINAL_ITEM_SPELLS.md).
- Pass380 selected cases across29 fresh processes, the full TS7 production build for1,261 authored files /2,411 compiled scripts, and the native potion/storage/effects/save-load regression in23.766 seconds with clean logs, unchanged staged suppliers and server teardown. Recheck14,464 evidence/input pins. Preserve failed fixtures and sandbox-blocked attempts without raising memory limits; live Salve Use and outer pending-cast save integration remain subsequent work.

## 2026-10-18

- Separate canonical world resources from combat actions and add selected source-backed PC/NPC profiles, transaction-safe vitals publication, client resource display and schema47/protocol14 checkpoints. Add reversible item-spell reference capture and the selected49→1B goal scheduler with mandatory world host operations. Fix initial client resource validation before the player exists. Pass 215 focused cases across 15 files, 154 UI cases / 1,331 assertions across four fresh processes, the TS7 production build for 1,241 authored files / 2,411 script modules and the native potion/storage save/load check with clean logs and teardown. Live Salve admission, component effects and pending-run saves remain unfinished. See [current verification](docs/re/ORIGINAL_ITEM_SPELLS.md#current-verification).
- Implement original critter resource/effect arithmetic and explicit HP-healing plans, including signed32 overflow, native effect aggregation order and mandatory health notification. Add a separate SpellEyeCandy index/importer with correct runtime902 → MES1502 mapping, original loading stops, verified foreground/background ART resources and no-op/candidate imports. Preserve spell/script content namespaces. Add the typed source150 definition and detached512-slot run model with partial recovery, consumption detachment, retirement and modern stale-key guards. Verify151 distinct focused cases, the full TS7 build and the native potion/storage regression with clean logs and teardown. Continue target-list and write-path reconstruction in sealed Ghidra copies; live Healing Salve casting remains unfinished. See [original item spells](docs/re/ORIGINAL_ITEM_SPELLS.md).
- Finalize native birth prototypes before map instances and source-reference capture. Fix real merchant-world startup when native-null fields require normalization, while retaining canonical identity checks and pre-startup source history.
- Add the full 223-slot original SpellList index and converter output, with the technology offset, five headers, 44 contiguous component slots, preserved after-gap records and reserved row 49 separation. Capture whole byte identity and bound file intake before allocation. Add revocable source-item spell metadata and private per-item target subsets with RunDefault acknowledgement checks; keep generic live item-spell execution disabled. Recover nineteen item-use/loading and twenty-eight parser/target/effect bodies in sealed Ghidra copies. See [original item spells](docs/re/ORIGINAL_ITEM_SPELLS.md).
- Connect the creation expedition to zero-baseline purchased skills, the shared five-CP budget and actual melee/Dodge combat. Add a reusable local potion-expedition staging tool and launcher, preserving original suppliers and combining two-map aptitude, inventory geometry, source scripts and saved decay with the accepted build. Keep the authored 100+200 XP rewards and original merchant boundaries unchanged. See [created expedition](docs/CREATED_EXPEDITION.md).
- Fix mixed native Food/owned gear slot reachability and atomic list compaction during pickup, container transfers and ground actions, preserving independent inventory grid cells. Recognize the locally staged expedition in desktop readiness and pass its actual module identity to the client; identify imported supplies explicitly in startup copy.
- Verify 323 focused cases across 20 files and the complete TS7 production build for 1,201 authored files / 2,411 script modules. Pass the actual-source created-Elf server witness, visible creation/expedition with 73 confirmed trusted button clicks and four saved decay timers, and the 37-intention source-potion/storage UI regression. Both native runs report zero application errors or failed requests and clean server teardown. Preserve the Chromium latency diagnostic, required host scheduling switches and failed harness/timing variants. Recheck both complete staged trees and 1,476 producer input byte hashes. Receipt: `local-data/test-results/2026-10-18-created-expedition/verification-attempt1.json`, SHA256 `31872253d72fc97285126dbcc1b7eb64cb25b7688a48ee05a22ae4ec79b6ae03`. See [verification scope](docs/CREATED_EXPEDITION.md#verification).
- Correct the Healing Salve research note: spell 150 selects installed SpellList rows 10500–10506, not row 7507. Record its Heal/Item_Used data while retaining the unimplemented generic spell-engine boundary.
- Connect readable script HP/fatigue reads and healing to the authoritative combat ledger, with transaction rollback, unconscious-target recovery and an owned recovery station. Add the first four source-bound Food potions through actual script30282: pickup, held/container transfer, dropping, private target selection, approach, magick/technology adjustment, original animated EyeCandy and saved type25 decay. Use schema46/rules-v64; protocol13 remains unchanged. See [potions](docs/POTIONS.md) and [health recovery](docs/HEALTH_RECOVERY.md).
- Recover the original MES field lexer from three exact executable bodies in a protected Ghidra copy. Preserve apparent starred ART-table rows and admit a bounded decimal-ID subset without changing strict rule-family parsers. Keep original bytes, source bindings, editable TS and source provenance separate. Verify purchased technological-rank branches through the real potion script, including reduced healing, zero-effect consumption and threshold failure on a neutral recipient.
- Fix native Food transfer acknowledgements and reconcile exact owner-list compaction separately from inventory grid coordinates. Correlate inventory invalidation with the active command's exact committed revision so pickup completes cleanly; later mutations and superseded requests still refresh or reject. Keep Food batch transfers unavailable.
- Pass 428 focused tests across 32 files and the complete TS7 production build for 1,196 authored files / 2,411 compiled scripts. Witness all four potions through the real server, two through native Electron controls after ordinary combat wounds, default-driver effect pixels, pause/expiry and checkpoint restore. Full campaign acquisition, poison, salves, native junk-pile dropping and original-game raster parity remain unfinished; see [verification scope](docs/POTIONS.md#evidence-and-current-verification).
- Complete the final 37-intention native potion/storage scenario in 23.967 seconds and the Bates gameplay/checkpoint regression in 91.546 seconds, both with no application errors or failed requests and clean server teardown. Independently verify all effect PNG pixels and 24 point pairs; recheck 8,046 inputs, including the original executable and nine Ghidra project files. Receipt: `local-data/test-results/2026-10-18-healing-potions/verification-attempt1.json`, SHA256 `bccf651895291e973334d00ee392c42b84e409b9f9a931496fb1f4bc49b5cb86`. Preserve failed diagnostics and unchanged memory limits.
- Bind saved notification-reference recovery to genuine maintained loaded queries: preserve global cache-hit order, signed TEMP_ID matching, warmup and positional query cleanup, source-only execution boundaries and raw positional aliases through checkpoints. Reject fabricated query owners and disposed early validation; keep missing sector acquisition explicit. See [live reference recovery](docs/re/ORIGINAL_RUNTIME_REFERENCES.md).
- Separate the optional ordered position journal's lifetime from script epochs, preserving intermediate asynchronous map contexts across travel while expiring checkpoint-era work and ACKs. Correct selected-object APIs to action-point requirement previews using nine additional exact executable bodies, including the common backward-branch override and ignored Boolean result. Full live queued refresh remains unfinished.
- Verify 568 selected tests across 24 fresh processes, the complete TS7 build for 1,099 authored files / 2,410 scripts, and the built Bates gameplay/checkpoint check with zero application errors or failed requests and clean teardown. Recheck 7,825 source/data pins and all script suppliers under the established limits. Preserve the partial Ghidra export and corrected fixture attempt; receipt `local-data/test-results/2026-10-18-reference-recovery/verification-attempt1.json`, SHA256 `0382382654b7d68872799191ea361274b2ca973ec69d2fa094948222082a0cb5`. See [recovery verification](docs/re/ORIGINAL_RUNTIME_REFERENCES.md#verification).
- Activate maintained source loaded/Find ordering in the authoritative server for admitted PC/AI movement, direct and scripted item transfers, NPC generation, party placement and checkpoint restore. Preserve held-item map/LOCATION/offsets, separate allocation/Find/world-entry phases, and bind NPC copy chronology to genuine final allocations. Use schema42/rules-v59 with private source-order state; protocol13 remains unchanged.
- Add final reference/link undo barriers and stop simulation after a fatal rollback without rewinding earlier physical state. Keep failed NPC cleanup sticky, release completed host callbacks, and serve original follower Near from complete maintained buckets. Native queued refresh, sector acquisition, explicit retirement and changed retained-graph recreation remain separate work.
- Verify 839 selected cases across 53 files, the complete TS7 build for 1,094 authored files / 2,410 script modules, and the real Bates gameplay/checkpoint check with zero application errors or failed requests and clean teardown. Recheck 7,820 source/data pins and all script suppliers under the established limits; retain failed attempts and exact fixture-impact proofs. Receipt: `local-data/test-results/2026-10-18-live-spatial/verification-attempt1.json`, SHA256 `a956219cc7c89c1c704a36f9c474cd5bc8f7abe8d2968b5184f45756986edc72`. See [live source-order verification](docs/re/ORIGINAL_SOURCE_GROUND_ORDER.md#verification).
- Preserve original item-operation prefixes through nested callbacks: Remove28 sees the compacted list with the old parent/Inventory, pickup records loaded removal, and unheld native Destroy preserves its offsets through checkpoints. Capture movement frames, equal-pose writes and party resets before final state overwrites their history; stop an AI brain safely if spatial rollback fails.
- Extend private source-ground state to authenticated allocation admission/retirement and version2 direct-array restoration, including inactive retained birth futures. Add an ordered semantic coordinator tested with genuine allocation and item transactions; complete production-server lifecycle/type32 activation remains pending. See [source-backed object order](docs/re/ORIGINAL_SOURCE_GROUND_ORDER.md).
- Verify 483 selected cases across 32 files, the full TS7 production build for 1,085 authored files / 2,410 script modules, and the real Bates gameplay/checkpoint regression with clean application logs and server teardown. Preserve exact input/test-impact and erased-type proofs, fixed diagnostic limits and failed attempts. Recheck 7,811 source/data pins plus all script suppliers; receipt `local-data/test-results/2026-10-18-spatial-journal/verification-attempt1.json`, SHA256 `4659ee03a21c40d98615c86be22eb79c586fee12e75db50133cc9984f564df5a`.
- Add a source-backed loaded/Find service over genuine fixed-roster allocations, with explicit modern acquisition order, offset-aware operation journals and reversible direct-array restoration. Add a maintained-bucket follower Near consumer path; reject missed moves, offset changes, pooled reuse and unsupported new allocations. Keep full server lifecycle/type32 activation pending. See [source-backed object order](docs/re/ORIGINAL_SOURCE_GROUND_ORDER.md).
- Verify 290 selected tests across 21 fresh files, the complete TS7 build for 1,079 authored files / 2,410 scripts, and the real Bates gameplay/checkpoint regression with zero application errors or failed requests and clean server teardown. Release completed test-fixture graphs after a bounded allocation failure; retain the same diagnostic limits and all failed attempts. Close two exact animation-initializer functions through a protected derived Ghidra project, preserving the originals.
- Connect real pointer hover to private source-backed object descriptions and authoritative SAP_EXAMINE0 hooks. Preserve veto effects and postcommit publication, reject stale epochs and unsupported trap/Generator dispatch, and provide an owned MES fixture plus an edit-preserving importer. Keep full original detail/action services separate. See [Object Examine](docs/OBJECT_EXAMINE.md).
- Preserve mutable current ObjectIDs, exact TEMP_ID provenance and world-global sorted cache aliases separately from immutable source identities. Replay supported mobile/base-SEC link subsequences and certify distinct-key cache commutation without inventing global bootstrap order. Persist version2 reference state in schema41/rules-v58 checkpoints; protocol13 remains unchanged.
- Fix retained-item replay through a genuine Manager-minted unchanged-registration capability, preserving allocation branding and the live registry. Verify 711 selected tests across 57 fresh files, the complete TS7 build for 1,077 authored files / 2,410 scripts, real-pointer private Examine and full workshop gameplay, plus Bates movement/use/checkpoint regression with clean logs and server teardown. Import the supplied system MES byte-exactly, keep retail data/candidates ignored, and retain all failed diagnostics separately. See [verification](docs/OBJECT_EXAMINE.md#verification).

- Implement the complete position-refresh coordinator for native modes0/1/2, including captured LOCATION/current-map ordering, the entry render field 0x147 overwrite, two-handle selected refresh and independently committed script stages. Add shared numeric render storage, private ordered roof/wall/camera presentation machinery and transactional SAP_EXAMINE0 dispatch. Verify the lazy ObjectID getter and query cleanup against eight exact executable bodies; reject unsupported source-null captures instead of silently erasing their notification subjects. Full live queued refresh remains unfinished. See [position refresh](docs/re/ORIGINAL_POSITION_REFRESH.md).
- Share current render field 0x147 with object lights, admit unplaced births only through genuine staged-registration/map proof, revalidate before first live leases and retire pending light graphs through weak token facades. Verify 576 targeted tests across 27 isolated files, the full TS7 build for 1,062 authored files / 2,410 scripts, and the default-driver scheduling-assisted Bates scene with clean application logs and server teardown. Keep schema40/rules-v57/protocol13; ordered presentation is available only to a future complete host profile.
- Add a world-owned live object-reference registry with exact original ObjectIDs, separately identified modern allocations, activation incarnations and complete lifecycle provenance. Install it after finalized script/NPC birth transactions and persist it privately in checkpoint40/rules-v57; keep protocol13 unchanged. Add exact modern queue persistence groundwork and recover the native static-object predicate. Full queued position refresh remains unfinished. See [live references](docs/re/ORIGINAL_RUNTIME_REFERENCES.md).
- Preserve effective Wading for all 18 native object types in private schema39/rules-v56 `objectTerrain` state. Keep the protocol13 character projection unchanged. Authenticate omitted future NPC graphs, items, Containers and Gold against their exact candidate allocations and creation bits; exclude inactive item birth futures from new saves so fresh-world restoration can reconstruct the saved universe. See [object terrain persistence](docs/re/ORIGINAL_OBJECT_TERRAIN.md).
- Pass a frozen sealed-candidate game clock to script teleport, finalization and object-consequence host hooks while keeping the normal draft revoked. Delayed and restored script candidates no longer need to consult a potentially different live clock to prepare their later native requests.
- Verify 630 selected tests across 27 fresh files and the full TS7 production build for 1,043 authored files / 2,410 script modules. Pass actual client/server movement, idle lighting, travel and checkpoint rewind. The complete Bates gameplay smoke also passes with the default graphics driver and scheduling-only test switches, without a software-renderer override; application errors and failed requests are empty and the server stops cleanly. Preserve the earlier unmodified-default first-frame failure; production graphics flags remain unchanged.
- Recover base/four-overlay object-light fields from complete PRO/MOB/SEC/aggregate suppliers, preserving whole-field inheritance, sparse holes and literal ART0. Validate source Light ART metadata, palettes, frame geometry and atlas pixels. Add a deterministic importer with no-op reimports and preserved edit candidates; document [object light scope](docs/re/ORIGINAL_OBJECT_LIGHTS.md).
- Add world-owned light nodes, opaque presentation incarnations, ordered sector registration, a separate animation clock and schema38/rules-v55 checkpoints. Share one derived-state batch for script Off changes and party placement, with apply preflights before physical writes. Admit only complete initial owner/SEC profiles with supported constant ambient; population, currency and movable-item bindings remain subsequent work. Keep protocol13 for the optional projection.
- Add owned client mask handles, verified resource leases and ordered bright/Dark rendering using the recovered direct-point saturation rule. Preserve alpha, depth, existing filters, camera transforms and shared textures; retire stale map loads and removed handles. The modern full-resolution floor remains distinct from native buffered-grid/Wine pixel parity.
- Pass the final full TS7 production build for 1,042 authored files and 2,410 script modules. Verify 365 selected existing regressions in 15 fresh processes, focused light suites, seven actual authority-world cases and 18 owned GPU pixel points. Keep animation updates out of the private command mutation revision. Preserve the default-driver failure where a visible, ready Chromium scene received no animation frames; the software-profile Bates gameplay run passes with clean application logs and server shutdown. An owned real client/server run verifies atlas intake, five PC slots, idle animation, travel, checkpoint rewind, retained allocations, retired masks and changed stage pixels.
- Prepare type-32 map-event removal and multiple enqueue requests as one reversible batch, using a detached candidate script clock without advancing the last pump. Preserve duplicate/equal-time order and expire prepared work when its pump phase ends. Generalize the terrain service to all 18 native object types with allocation and conditional Critter guards; live noncritter queue/checkpoint/presentation integration remains unfinished. Keep schema 37, rules v54 and protocol 13.
- Verify the complete TS7 production build for 1,019 authored files / 2,410 scripts and 139 selected regression cases across ten fresh files. Preserve the compiler-child sandbox rejection and corrected pooled-alias test fixture; retain the successful build only after proving the final change affects that standalone test. Recover 27 bounded native light/selection bodies with independent PE/CFG and original-project guards. Document authoritative Examine callbacks, mutable ambient colors, owner-light writeback and remaining lifecycle gaps.
- Recheck the installed Bates scene after the terrain changes: movement, doors, containers, checkpoint rewind, pause and the explicit roof presentation diagnostic pass, with no application errors or failed asset requests and clean server shutdown. This is a modern-client regression run, not full queued native refresh or Wine comparison.
- Add an optional source-backed roof kernel, private coverage/MES/SEC importer and per-map client FILL/FADE overlays. Preserve all source ART bits, table absence, original propagation order and raw-ground coverage; join actual loaded grid allocations and resources. Compose the supported accelerated corner/clipping calculation with lighting, trim and mirroring. Release filters and source bindings on world disposal; keep checkpoint schema 37, rules v54 and protocol 13. See [roof occlusion](docs/re/ORIGINAL_ROOF_OCCLUSION.md). Full queued refresh and other video modes remain unfinished.
- Verify 524 selected Node cases across 29 files, the full TS7 production build for 1,019 authored files / 2,410 script modules, all 136 UI cases / 1,188 assertions and owned roof/wall/Wading pixel fixtures. The ordinary Bates edge route clears/restores all 72 FILL states, retains source records and ART allocations, and passes stairs/save/load with clean logs and teardown. Observed retail FADE roofs are hidden indoors; the reached edge has no FADE requests, so roof-alpha pixels have the separate owned GPU witness. Retain 114 passing cases from nine unchanged files after exact dependency comparison, and run the remaining 410 freshly. Preserve rejected diagnostics and scope corrections.
- Add optional original wall occlusion with a source-pinned private table importer, shared selection kernel and world-owned client controller. Preserve signed lookup semantics, protected walls, last-request assignment and roof references. Compose horizontal constant-alpha fading with static lighting, full original frame coordinates, mirror orientation and the original clipped corner calculation. Retain source flags, collision, picking and shared textures. See [wall occlusion](docs/re/ORIGINAL_WALL_OCCLUSION.md); native queue chronology, roof edge gradients and complete renderer parity remain unfinished.
- Verify legacy direction and empty-component serialization for all 517 private Bates walls. Admit explicit instance stages and known zero low-bit omissions with canonical prototype/allocation guards, preserving source records. Pass 26 fresh client cases and retain 215 passing cases from 18 unchanged regression files after exact source comparison; pass the full TS7 build for 1,010 authored files / 2,410 script modules, all 136 UI cases / 1,188 assertions and owned wall/Wading pixel fixtures. The live original-data scene walks, uses both stairs and saves/restores downstairs with five visible wall-fade pairs, retained source allocations/textures and clean teardown. Keep earlier failed diagnostics; no Wine pixel parity is claimed.
- Add source-backed `map.jmp` exits from complete, hash-pinned MapList/JMP suppliers. Share the original map readers between formats, converter and runtime intake; preserve record order, opaque words, empty tables and uncovered destinations. Add a source-pinned importer with unchanged-output no-ops and separate candidates for edited output. See [original jump points](docs/re/ORIGINAL_JUMP_POINTS.md).
- Reserve the first PC jump before source tile/sector/follower callbacks and consume it through existing atomic party travel afterward. Preserve newly committed private source messages across activation. Keep native pump timing, cross-map serialization and destination notification 32 outside this adapter. Add owned cross-map and current-map JMP examples, use MapList keys 5000/5001, and advance rules to v54 with schema 37/protocol 13 unchanged.
- Verify the jump adapter with 710 passing selected Node cases across 51 fresh files, the complete 136-case UI suite / 1,188 assertions, and the strict TS7 production build for 1,000 authored files and 2,410 script modules. The visible owned Electron run covers current-map and cross-map jumps, editable-TS Use, checkpoint rewind, terrain, private discovery and clean teardown without application errors. Preserve earlier diagnostics; these totals are selected regressions and owned gameplay, not complete campaign or Wine pixel-parity coverage.
- Validate actual private import of four complete JMP suppliers with 23 records and the full 81-entry MapList, including genuine empty tables and Tulla's current-map records. Match source hashes, every decoded word and exact reconstruction against the retained census. Keep original-file intake separate from admitting destination geometry or claiming positive retail gameplay.
- Connect script teleports and declared exits to destination Wading and controlled-PC townmap discovery in the existing atomic party placement transaction. Preserve no-op positions and saved checkpoint state; reject missing source coverage and rewind state before physical placement on later faults. Advance rules to v53 with schema 37 and protocol 13 unchanged. See [relocation state](docs/re/ORIGINAL_RELOCATION_STATE.md).
- Expire old townmap replies immediately when a checkpoint load is admitted, recover the current pane after failed loads, and resume private reads when load/map activation completes without waiting for another rendered frame. Add editable owned wet/dry waystones and independently authored terrain/townmap bytes to the travel workshop.
- Verify relocation with 666 passing selected Node cases across 47 files, the complete 136-case UI suite and a strict TS7 production build for 994 authored files and 2,410 script modules. Run the visible owned world through wet/dry teleports, checkpoint rewind and an expedition round trip, with observer privacy and clean teardown. Preserve the pre-cleanup townmap screenshot; retain earlier diagnostics. Full native queued refresh and Wine pixel parity remain unfinished.
- Add per-character townmap exploration with original TMI/SEC metadata and private BMP projection, schema 37/rules v52 persistence and a visible interactive pane. Verify that earlier delivery with 398 selected Node cases, 134 UI tests and a TS7 build for 985 authored files plus 2,399 retail/nine owned scripts. Its actual Bates run verifies native pane input, exact bitmap requests, movement discovery and rewind under the recorded software graphics profile; full native queue and original Wine parity remain unfinished.

## 2026-10-17

- Add an ordered authoritative tile/sector/direct-follower arrival coordinator. Snapshot the dense party order after sector Use, retain exact allocation leases, resolve each current physical NewSector27 attachment, ignore default vetoes and preserve prior commits on later faults. Apply the original Generator gate after rejecting unsupported trap metadata. Keep schema 35 / protocol 12 and advance rules to v50. Separate travel activation faults from post-travel script faults, and cancel stale routes/pending interactions after teleport. See [follower scripts](docs/re/ORIGINAL_FOLLOWER_SECTOR_SCRIPTS.md).
- Recover the central trap interceptor and its two metadata helpers through independent byte-verified Ghidra project copies. Establish metadata-bit precedence, the built-in 30000..30007 range and its ordering before NPC Generator suppression. Preserve all frozen inputs and original project files; leave native trap effects and cache timing outside the supported adapter.
- Verify four additional native loader bodies, closing the SCR disk/runtime metadata bridge: eight-byte prefix plus record offset `0x28` establishes disk offset 48 for flags; code begins at byte 64 with 132-byte instructions. Confirm the converter's existing mapping without changing editable scripts. Keep direct-pointer mode, file/VFS and full native cache behavior outside the numeric-ID adapter.
- Pass the strict TS7 production build for 946 authored files, all 2,399 retail/nine owned scripts and all 3,678 Node cases across 275 files, including 23 new cases, with no failures or skips. Execute 3,675 cases sequentially under the existing 512 MiB heap / 8 MiB semi-space / 1 GiB data bounds, plus three fresh standard launcher cases; peak test RSS is 497,124 KiB. Preserve the fixture-context, obsolete rules assertion and sandbox EPERM diagnostics. No current actual-source startup, renderer or Wine gameplay run is promoted from earlier evidence.
- Recheck 25,900 current implementation, runtime and native-evidence inputs in `local-data/test-results/2026-10-17-follower-sector-scripts/run2/verification.json`, SHA-256 `36e15f4e3fc54473ef2004a3af467a99a58e5f61f4968b47e9d32ef789fe608a`. Keep all earlier receipts and failed diagnostics intact.
- Add authoritative controlled-PC sector Use after tile Use on sector crossings. Share immutable SEC source metadata while independently indexing sector headers; persist the modified three-word header, including ID-only replacement/removal, in a bounded private world overlay. Keep dirty markers sticky and invocation-local custom attachment data fresh. Support loaded mod-script identities, conditional writeback, faults and reversible header/shared-state transactions. See [sector scripts](docs/re/ORIGINAL_SECTOR_SCRIPTS.md).
- Move checkpoints to schema 35 / rules v49 with `originalSectorScripts`, validated source coverage and server-module identities, atomic restoration and older-save rejection; retain protocol 12. Publish quiet sector mutations mid-route and preserve captured-location/current-map ordering after tile-triggered teleport. Strengthen tile and sector lifetime checks so prepared restores cannot outlive their authority world, controlled-PC allocation or script service. Full queued position refresh and other native sector notifications remain unfinished.
- Pass the complete TS7 production build for 944 authored files, all 2,399 retail/nine owned scripts and 3,655 Node cases across 274 files, including 32 new cases, with no failures or skips. Run 3,652 cases freshly in 273 sequential processes; retain only three launcher-contract cases after exact six-source byte/stat checks. Real twelve-sector startup verifies twelve zero-number sector headers, 100 positive tile headers, schema 35 state, healthy ownership and real teardown in 10.73 seconds at 469,964 KiB peak RSS; test-file peak is 495,976 KiB under unchanged diagnostic caps. Recheck 30,240 inputs in `local-data/test-results/2026-10-17-sector-scripts/run1/verification.json`, SHA256 `16730ffc86e156a22b0f8522ac8c8df34ad25e1cade2674a648d2b700bd335c1`. Keep repaired fixture/typeguard failures as diagnostics. Owned worlds establish executable behavior; the source-only startup supplies no new rendered/Wine campaign acceptance.
- Recover three missing [position-refresh prerequisites](docs/re/ORIGINAL_REFERENCES.md#recovery-and-terrain-prerequisites) in an independent guarded Ghidra copy: saved-ID recovery's map/positional-query gate, SEC tile-AID lookup/failure and Wading flag-set invalidation. Verify all bodies/raw spans, 59 frozen inputs and nine untouched original project files. Distinguish Wading `0x20000` from DontLight `0x100000`; do not apply the latter's render-mask change to Wading. Native queued refresh and its presentation/loading delegates remain unfinished.
- Retain compact byte-backed SEC tile/sector script headers in authoritative source intake, without retaining a second sector/object graph. Add trusted copied-header invocation and source-bound tile execution for PC/NPC movement, with the moving critter as triggerer, null attachee/extra and SAP_USE. Recover five exact native functions proving that local header changes are discarded while the original header is written back and the tile/list marked modified; preserve that behavior rather than using object-attachment persistence. Shared state, RNG, timers, presentation and modification markers commit or roll back together. See [tile scripts](docs/re/ORIGINAL_TILE_SCRIPTS.md).
- Save tile modification markers in schema 34 / rules v48, with source identity, same/fresh-server restoration and older-save rejection. Keep protocol 12. Publish quiet tile effects as mutations even during an unfinished route; preserve completed placement on script faults, cancel faulted original follower tasks and prevent retired AI entries from running callbacks after a same-tick registry replacement. Update native smoke schema expectations. Full type-32 position refresh, sector-script execution and original bootstrap remain unfinished.
- Pass the full TS7 production build for 941 authored files, all 2,399 retail/nine owned scripts and all 3,623 Node tests across 272 sequential files, including fifty new tile/copy/AI cases, with no failures or skips. Actual twelve-sector source startup verifies 100 tile headers, twelve sector headers, schema 34 state, healthy ownership and real teardown in 11.13 seconds at 471,320 KiB peak RSS; test-file peak is 471,404 KiB under unchanged diagnostic caps. Recheck 30,168 inputs in `local-data/test-results/2026-10-17-tile-scripts/run1/verification.json`, SHA256 `3dfd971f33d0b6e65ce80838b6f91be62ba83e006ec753384d60eab84e176459`. This source-only startup invokes no scripts or game ticks and supplies no new rendered/Wine campaign acceptance.
- Recover the five-function [sector-script contract](docs/re/ORIGINAL_SECTOR_SCRIPTS.md) in a separate byte-verified Ghidra project copy. The original compares all three header words and persists the modified header, including ID-only removal/replacement, unlike tile execution and the comparison source's apparent two-word condition. Preserve the first raw-window boundary failure; a fresh bounded export and postexit finalizer pass with all nine original project files unchanged. Sector execution itself remains the next implementation step.
- Recover the remaining original pool initialization, free-slot acquisition, free-index growth, generation setter and requested-handle functions against exact executable bytes. Implement the shared bounded pool with native header/generation arithmetic, LIFO reuse, requested-handle restoration and detached snapshots. Preserve the original non-top request/free-prefix anomaly and zero-live scan gate; reject unsafe pointer-domain operations. Keep the initializer's returned seed word explicit because its clock source is not yet attributed. See [object pool](docs/re/ORIGINAL_OBJECT_POOL.md).
- Add an initial source-scoped runtime reference registry to authoritative startup and inventory admission. Register required prototypes, active mobiles and selected statics in per-map virtual pools; bind selected entries to exact Manager allocation leases. Keep source-only lookup as inert metadata, expire retained capabilities on teardown and include registry identity in content identity. Preserve the immutable reference baseline separately from mutable ownership. The explicit modern seed and source-required prototype universe do not reproduce complete native bootstrap or save mutable allocation history.
- Pass the complete TS7 production build for 934 authored files, all 2,399 retail/nine owned modules, test typechecking and 678 focused cases across 41 sequential processes, including 23 new pool/registry cases. Real-data startup verifies 10,875 virtual allocations, 10,474 source references, 3,189 selected entities, 7,001 source-only targets, actual GUID/prototype lookups and real teardown. Peak RSS is 317,820 KiB for tests and 482,572 KiB for the 9.48-second startup, under unchanged diagnostic caps. Preserve the initial literal-field typing failure and receipt helper's startup-log path mismatch. Recheck 22,723 implementation/runtime/evidence inputs; receipt `local-data/test-results/2026-10-17-runtime-references/run2/verification.json`, SHA256 `3dc8aff9006e33cf796053c42a7b2f15609ec94a8fd0259344cd16d5e58e0015`. No new rendered gameplay, queued position refresh, full native bootstrap or campaign acceptance is claimed.
- Add Manager-owned allocation leases and use them in original source bindings and reviewed unlisted inventory guards. Released pooled entities cannot revive earlier proofs even when their ID and component aliases are restored. Revoke before teardown observers, retain lifetimes through publication and map movement, and reject foreign/unregistered captures. Leases retain no strong world graph. Give disposable-world tests a JavaScript job boundary so weak-reference kept objects can expire within the unchanged diagnostic limits. Recover the original allocator's separate normal/requested-handle branches and confirm that its permanent-ID removal entry is a no-op; full native pool initialization and free-slot ordering remain pending.
- Verify allocation-lifetime changes with the full TS7 production build, all 2,399 retail/nine owned modules and 655 focused cases across 39 sequential file processes. Recheck actual-source startup, 7,417 mobile records, 10,474 references, 3,189 selected entities and real lease invalidation on server stop; peak RSS is 315,240 KiB for tests and 472,004 KiB for startup under unchanged diagnostic caps. Retain initial capped diagnostics, the corrected proxy-identity fixture, sandbox loopback denial and first receipt-validator path-scope error. Recheck 22,607 inputs/evidence files; receipt `local-data/test-results/2026-10-17-allocation-leases/run2/verification.json`, SHA256 `6aa1976ed188a191e9ad9f185378008cc1216df7368c879a7c4c62f044724b54`. No new rendered gameplay, native bootstrap or campaign acceptance is claimed.
- Add authority-owned original source-reference baseline bindings, exact selected-allocation guards and startup parent/inventory/cache consistency checks. Native profiles retain unselected source targets and overlay allocation epochs without granting ECS/query/transfer access; editor profiles explicitly retain selected scope. Preserve omitted static null aliases, bind content identity only for source-enabled worlds and dispose private caches at teardown. Avoid retaining a second complete resolved mobile field graph. Expire disposed binding validation state and release all world captures even when diagnostics retain the capability; freeze inherited null-ID views.
- Complete an isolated native object-postpass trace with verified map-open caller/path: 7,423 target objects, 8,850 lock returns and exact descending handle/ID/frame checks. Preserve the preceding unnamed 48-object pass separately. Reproduce GDB's mixed-mode displaced-stepping fault with an owned ELF64/compat32 program; disabling displacement passes instruction-result checks and the subsequent game trace. Join all 7,417 base GUIDs with zero prototype/raw-ID mismatches, observing one reverse aggregate-order run after six additional GUIDs also seen in the earlier pass. Recheck 732 audit inputs at 200,920 KiB peak RSS. A separate actual-MDY audit byte-exactly joins those six to one PC and five reciprocal inventory items, including its Gold cache; all six use different handles, pool slots and data pointers between passes, and the target visits them in reverse MDY order. Its 68 input guards remain unchanged at 88,812 KiB peak RSS. Retain all failed attempts, immutable evidence and unchanged-input/cleanup guards. Full allocation history, native bootstrap, sector/Find registration and queued position-refresh dispatch remain unverified. See [object references](docs/re/ORIGINAL_REFERENCES.md).
- Verify the source-binding integration with the TS7 production build for 929 authored files, all 2,399 retail/nine owned scripts and 321 passing focused cases across 25 sequential processes. Include 13 new cases and real-data headless startup over 7,417 mobile records: 10,474 reference edges, 3,189 selected source entities, 7,001 source-only targets and healthy 93-owner/303-item ownership. Startup/teardown and unchanged-input guards pass at 480,972 KiB peak RSS under the unchanged diagnostic caps. Receipt: `local-data/test-results/2026-10-17-native-reference-bindings/run3/verification.json`, SHA256 `72c0af959c6a8656805eb78a80cafdaa36eff6f78de97f22e040db1e821b6baf`. Preserve failed helper/check attempts and the isolated pre-attachment WineDbg failure; no new full-suite, rendered-game or native gameplay acceptance is claimed.
- Add shared original reference conversion, native permanent-ID comparison/cache operations and an ordered own-field restoration view. Preserve all untouched ObjectID bytes, distinguish inherited fields from null pointers, retain sparse slots and keep derived handles separate from source-record hashes. Recover the complete normal reference-field tables in a separate Ghidra project copy; all scalar/array entries match the shared schemas. Guard the original analysis project unchanged.
- Audit actual source references independently of native live allocation: ShopMap has 79 owned non-null GUID references, Arcanum has 10,485 across 7,423 active mobiles, and the twelve retained SECs have no owned reference fields across 2,773 records. Every mobile reference joins an active source allocation. Confirm six reached Teleported objects and the separate +1 Game-Time millisecond position-refresh event; source joins and conversion kernels do not establish native pool membership or full world bootstrap. See [object references](docs/re/ORIGINAL_REFERENCES.md).
- Verify the reference layer with the complete TS7 production build for 927 authored files, all 2,399 retail/nine owned scripts, test typechecking and 246 passing cases across twenty sequential processes. Include 38 new conversion/cache/object-pass cases, preserve the corrected negative-fixture typing failures, and retain the 512 MiB heap / 8 MiB semi-space / 1 GiB test data limits. Independent review fixes wrong-type hidden own fields being silently omitted and adds regression coverage. Peak test RSS is 290,616 KiB. Recheck 14,511 implementation/source/evidence inputs and unchanged source directories; receipt `local-data/test-results/2026-10-17-native-references/run2/verification.json`, SHA256 `60723f665adb00997ae5963a2db944015826373a7241b3507273bc4d2f230320`. No new full-suite, rendered-game or Wine gameplay acceptance is claimed.
- Apply explicitly supplied MD, DES and MDY stages to immutable original mobile state before regional selection. Preserve original full records, cumulative effective fields, last serialized masks, per-field origins and separate allocation epochs when a deleted GUID returns. Add the distinct v3 overlay census, byte-backed source reproof and real authority startup admission; changed flags, pose and reciprocal inventory state become the admitted baseline. Keep empty/omitted sources distinct and reject mixed profiles, text patches, sector differences and patched unlisted inventory without a complete lineage review. Compact report provenance to avoid repeatedly serializing inherited origin tables.
- Verify the overlay-state integration with the TS7 production build for 918 authored files, all 2,399 retail/nine owned modules, test typechecking and 208 passing cases across seventeen sequential processes. Include 43 new footer/state/proof/authority cases and two 10,000-update regressions, with peak test RSS 309,312 KiB under the unchanged diagnostic caps. Remove quadratic lineage copying and event-ownership scanning. Preserve the initial assertion expectation, TS assertion-target typing error and compiler-child sandbox denial alongside their corrected checks.
- Recover three additional exact native function bodies for loaded module GUID access, mounted repository lookup and DAT footer parsing. Add a bounded shared footer reader and source-byte retention predicate; confirm DAT1's GUID overlaps the marker and both retained archive copies match all four inspected aggregate prefixes. This remains conditional source evidence: mounted supplier selection, live aggregate retention and native bootstrap are unverified.
- Verify actual source-state application with complete raw PRO closure: ShopMap keeps 41 active allocations after forty identical-value parent writes, while six oracle MDY objects extend Arcanum's 7,417 records to 7,423 active allocations. Preserve field origins, source spans, events and all supplied inputs; the large phase peaks at 255,484 KiB RSS. Recheck 13,604 implementation/source/evidence inputs and observed directories. Receipt: `local-data/test-results/2026-10-17-mobile-overlay-state/run1/verification.json`, SHA256 `65e2532a58d0195454f7ff189c617027a224f0cce66b584a8dcae9c92590b0ee`. Actual v3 regional startup and Wine/rendered parity remain separate; authority startup acceptance uses owned byte fixtures.
- Add bounded shared readers for original `mobile.mdy`, `mobile.des` and `mobile.md`, plus standalone object-difference frames. Preserve headerless full records, all supported deletion ObjectIDs, outer/inner difference identities, native TYPE-dependent masks, explicit nulls, immutable sparse fields and exact source spans/hashes. Share the existing field codec without changing complete-record behavior. Decode the actual six dynamic objects and forty ShopMap differences against both retained identical 41-record aggregates; recheck source bytes and native Save inventories. Overlay application, reference restoration, supplier precedence and native bootstrap remain unfinished. See [mobile overlays](docs/re/ORIGINAL_MOBILE_OVERLAYS.md).
- Recover eleven exact native function bodies and two existing instruction regions against the original executable. Confirm nonzero matching module-GUID aggregate retention, module preprocessing order, descending pool-slot traversal, current-map access and sector-lock recursion gates. Preserve the partial first export and distinguish immutable parser rejection from native difference failure that can follow partial writes and Find relocation.
- Verify the overlay readers with the TS7 production build for 907 authored files and all 2,399 retail/nine owned scripts, the test typecheck and 165 passing related tests across thirteen separate bounded processes. Include 25 new byte-fixture cases; peak test RSS is 290,288 KiB. Recheck 12,893 implementation/source/evidence inputs and unchanged native Save inventories. Receipt: `local-data/test-results/2026-10-17-mobile-overlays/run1/verification.json`, SHA256 `3a1a511b3824475c9e9e0ffd71bdfc3baa3fb8069062570f70c710768d9aa506`. Preserve the initial compiler-child sandbox denial and diagnostic-helper whitespace error. No new full Node suite, rendered game or Wine gameplay session is claimed.
- Add a world-owned authoritative ground ledger with independent ordered loaded-tile and sector Find lists, explicit membership events, exact allocation guards and atomic commit/rollback. Bind an optional owned Generic profile to ordinary pickup/drop, script destruction and checkpoints. Two workshop stones can occupy one tile and preserve equal-key reinsertion history; default worlds retain their existing occupancy rules. Save exact lists in schema 33 / rules v47, retaining protocol 12 and rejecting older development saves. Native bootstrap, retail ordered queries and automatic junk-pile/drop/decay behavior remain unfinished. See [owned ground order](docs/OWNED_GROUND_ORDER.md).
- Close the native type-10 NPC enqueue clock question with byte-matched Ghidra exports and an independently mapped event-table entry: game-clock domain, +1 millisecond, 32-bit addition and strict greater-than-day normalization. Preserve the queued event boundary rather than invoking the handler inline. The mutable Wine oracle's existing `mobile.mdy` still requires isolation or explicit overlay replay before native bootstrap comparison.
- Verify ground integration with the TS7 production build for 901 authored files, all 2,399 retail/nine owned script modules and 3,426 Node tests, with zero failures/skips. Preserve isolated fixture corrections and source/dependency-checked earlier passes across 256 test files; peak test-file RSS is 397,132 KiB under the diagnostic caps. The full rendered workshop passes real mouse input in 148,181 ms: two independent visible items share a tile, pickup/redrop changes A→B into B→A, ordinary Save/Load rewinds and restores order, observer state agrees and the host stops with no application errors or failed requests. Native peak RSS is 284,704 KiB. Recheck all 24,939 source/runtime inputs, transitive test evidence and prepared artifacts. Receipt: `local-data/test-results/2026-10-17-ground-ledger/run2/verification.json`, SHA256 `c56f1842c3f335aada5de3129aa7ca4e75fc7c4ea56bbe994133af9bb3c83ff1`. Preserve the initial display-tool PATH failure; the successful run explicitly uses the locally installed Xvfb tools and test-only frame-rate argument. Native bootstrap, retail drop/decay and Wine parity remain unfinished.
- Verify native-world loading with the TS7 production build for 893 authored files, all 2,399 retail/nine owned scripts and 305 related tests across 26 separate sequential processes, with zero failures/skips. Recheck all 37,451 frozen implementation/runtime/source inputs. Receipt: `local-data/test-results/2026-10-17-native-world/run3/verification.json`, SHA256 `8e1a5d92fd4c8914d32ed890d81a69643f01923b1f69f1d414480c47d46051bd`. Preserve the combined-process allocation failure after 210 passes, the passing isolated delayed-travel case and the zero-file resource-check padding rejection; the successful per-file run retains the same caps, completes in 44.06 seconds and peaks at 275,560 KiB RSS. Convert linked-object travel assertions to bounded identity predicates and recheck test typing. Full Node, native rendering and Wine gameplay were not rerun for this delivery.
- Load the complete declared source rectangle independently of Travel rules. Bind positive native inventory-source IDs and reviewed unlisted-item quarantines to minted source proofs and exact world allocations; merge compatible ownership baselines without granting recipe, merchant or ground-transfer capabilities.
- Admit the unchanged installed-native candidate through actual headless AuthorityServer startup: twelve sectors, 3,189 source objects plus the retained controlled PC, 193 runtime prototypes and valid ownership for 93 owners/303 listed items. Remove the redundant whole-proof clone while retaining immutable parser-owned data and caller/callback isolation. Preserve the capped first attempt; the second passes the same 512 MiB old-generation/8 MiB semi-space/1 GiB data limits in 37.31 seconds, peak RSS 488,456 KiB, with unchanged inputs and complete teardown. Rendering, gameplay ticks and Wine parity for this candidate remain unwitnessed.
- Verify fourteen movement, Find, NPC queue and SEC bookkeeping routines against the supplied executable. Preserve separate tile/Find order, queued NPC initialization, the observed delay pair, bounded matching-event removal and difference-mask reset. Keep the clock-table/arithmetic and actual bootstrap/overlay sequence gaps explicit in the ground-query documentation.
- Verify native aggregate delivery with the TS7 production build for 891 authored files, all 2,399 retail/nine owned scripts and 240 related tests, with zero failures/skips. Recheck 29,848 frozen implementation/runtime/source inputs, including all 1,427 installed PRO payloads and complete source archives. The real installed-data candidate contains 3,189 objects, 192 converted prototypes and 3,395 files across twelve sectors; validate 756 actual ART sources and retain the exact native unlisted-Weapon quarantine. Receipt: `local-data/test-results/2026-10-17-native-ground/run1/verification.json`, SHA256 `064133e7edd4789c897f218bd3ff529d15d1dec593bd76c9fd4372a5dd0d6ed9`. Preserve the initial ownership rejection and two capped import attempts. The successful pilot releases persisted audit graphs and constrains young-generation reservation to 8 MiB, keeping the 512 MiB old-generation/1 GiB data caps; 50.51 seconds, peak RSS 492,364 KiB. This verifies a source candidate and owned-world admission; retail world startup, atlases, rendering, Wine parity and a new full Node run remain unwitnessed.
- Add a separate native aggregate converter and version 2 source census. Preserve the complete original stream inventory, record spans, opaque header and raw prototype dependencies; verify selected converted documents and real hydrated entities through authority startup without enumerating editor MOB files. Keep source provenance separate from live ground membership and insertion order.
- Recover native property-slot inheritance from nine fresh executable exports. Preserve Food instance types backed by Generic PRO15095, map compatible slots into Food fields, retain own zero/null overrides and reject incompatible layouts. Keep the original numeric prototype identity and isolate runtime component families. Fix pooled entity update-state reset and vector observer registration exposed by the new real Manager regressions.
- Compare all installed prototype suppliers and every ZIP namespace: the archive contains no `.pro` files, all 685 required installed prototype IDs are unique, and seven of the twelve selected installed sectors differ from the editor archive. Preserve those source differences instead of mixing the profiles.
- Add an optional complete ground source census through conversion and authority startup. Reparse bound SEC/editor-MOB/PRO bytes, preserve source spans and ordinals, compare actual converted documents and hydrated component allocations, and independently discover the complete MOB directory before and after asynchronous loading. Retain held, Off, Destroyed and unselected source inputs; include their identity in content hashing. Add source-only MOB delivery and real Manager/server regressions. Native ground membership, insertion history and gameplay permission remain separate.
- Decode the shipped mobile aggregate's opaque header and sequential version-119 records, with immutable facts and exact stream spans. Recover its executable filename transform and bootstrap phases. Freshly compare both retained aggregate copies and every editor MOB in the complete unpacked archive: 7,417 aggregate records versus 7,399 editor records, 7,387 GUID pairs, 3,014 identical pairs, 4,373 differing pairs, 30 aggregate-only and 12 editor-only instances. Preserve all differences privately without normalizing serialized bitset IDs. The datasets are not equivalent; the next runtime profile must project the installed aggregate's own records.
- Verify this source-admission delivery with the complete TS7 production build for 884 authored files, 2,399 retail/nine owned scripts and 173 related tests, with zero failures/skips. Recheck all 24,926 frozen inputs, including complete streaming archive and original/oracle payload hashes. Receipt: `local-data/test-results/2026-10-17-ground-census/run2/verification.json`, SHA256 `5ca9943df016dd756eaaec4a3f51d83eea851555f3624860c215eb02618f856a`. Preserve failed fixtures, typing checks and sandboxed child-process attempts; the unchanged child regression passes outside the sandbox with the same memory caps. The focused run uses a 512 MiB heap/1 GiB data limit and peaks at 484,620 KiB RSS. Full Node, native rendering and Wine gameplay were not rerun for this step.
- Share the executable-backed loaded ground insertion/query kernel with follower Near. Preserve native signed 32-bit overflow, Flat/UnderAll and Wall/Portal splices, type masks and immutable handle snapshots; keep candidate Off projection unsigned for Teleported objects. Add owned first-pile, callback-mutation and real Near first-blocker regressions. Document verified native unlink/move, base/diff loading and Find-list mechanics. Complete source ordering, transactional ground membership, saved order and retail drop/decay remain unfinished.
- Verify that kernel with the complete TS7 production build (873 authored files, 2,399 retail/nine owned scripts) and 234 related tests, with zero failures/skips. Recheck 24,862 frozen inputs. Receipt: `local-data/test-results/2026-10-17-ground-order/run1/verification.json`, SHA256 `a567c2100bcbe8c10293853600fb09e0cfe33d287ad34a0c21aed8bf2cd112ff`. Ghidra exports all seven missing unlink/move/load/Find helpers against the supplied executable. This step does not rerun the full Node suite, native rendering or Wine gameplay.
- Connect declared Container birth content to world loading, one shared prototype initialization, script object resolution, common registration, AI restore membership and checkpoints. Add readable transactional `ctx.game.createContainer`, separate audience-specific `nativeContainers` publication and Base/Visual-only client replicas with asynchronous rendering/retirement. Add an owned Pile builder station with independently authored PRO/MES/ART/SEC data and the same source pixels in its PNG. Advance protocol to 12, checkpoint schema to 32 and rules to v46. Retail gift/drop query ordering, collapse and decay remain subsequent work.
- Verify live Container integration with the strict TS7 production build for 871 authored files, all 2,399 retail/nine owned scripts, all 3,271 Node tests and 133 focused cases. The full native inventory workshop passes in 136,456 ms with zero application errors/failed requests and a stopped host, including 1,689 exact source-color scene pixels in six colors, private observer state, prebirth rewind, retained replay and active checkpoint restoration. Recheck all 24,901 frozen inputs after every runner. Receipt: `local-data/test-results/2026-10-17-container-integration/run8/verification.json`, SHA256 `f394c06528f670cd77e8ba49685f48c44a32e8bb8531cf8314023336cd0df98a`. Full Node time 12m30s, peak RSS 3,374,548 KiB. Retail Container bootstrap, ordered queries, gift/drop, collapse, decay and Wine parity remain unfinished.
- Fix the owned Container atlas exporter to derive rotation, palette and timing metadata from its parsed ART; retain strict Sprite validation and red/green loader regressions. Verify actual stage pixels without promoting the live sprite into a Pixi render group during extraction. Preserve the independently reproduced Xvfb frame-delivery stall and the explicit test-only `--disable-frame-rate-limit` setting. Update privacy tests to validate canonical public Container templates before narrowly allowing their name metadata; forged private fields still reject. Keep exact workshop atlas and ownership assertions current and preserve failed attempts and their count correction.
- Add the original junk-pile Container foundation: strict PRO/facts/MES/ART intake, one atomic recipe/Container prototype registry, privately minted owners, mixed Container/item/Gold transactions, exact retained replay and same/fresh restoration. Add separate Base/Visual-only client staging with pool ownership and retirement guards, and preserve the original Container branch that skips the KeyRing finalizer after insertion. The initial profile supports stationary basic 3023/runtime 3043 piles and empty-only destruction; live original-world bootstrap, networking, collapse and decay remain unfinished. Protocol 11/schema 31/rules v45 are unchanged while the production world remains unbound. See [junk piles](docs/re/ORIGINAL_JUNK_PILES.md).
- Verify the Container foundation with the TS7 production build for 855 authored files, all 2,399 retail/eight owned script modules, all 3,210 Node tests and 128 focused cases. The rendered inventory workshop passes in 129,998 ms with zero application errors/failed requests and a stopped host. Recheck all 24,937 frozen implementation/runtime/script/selected-source inputs after all runners. Preserve the failed attempts, outdated coordinator test double and a deterministic idle-publication revision regression; the corrected test checks the synchronous rejected handler without weakening ownership/privacy assertions. Receipt: `local-data/test-results/2026-10-17-container-foundation/run3/verification.json`, SHA256 `cb05fedfe4968e61ba3d4128952862c8a67deb9f28308cd4ff37ecc167815449`. Full Node time 12m11s, peak RSS 3,508,088 KiB. Dynamic original Container rendering and Wine parity remain unwitnessed.
- Share native first-NAME lookup with lazy original DLG IN/NI conditions, using current direct followers and the exact substitute gates. Add transactional GF/LC conditions and effects, strict PS/XP/FP syntax and complete unchanged280-row Lukan compilation. Implement the full original gift/drop orchestration with normal-veto fallbacks, ordered pile collection and required native leaf capabilities; owned worlds verify it without claiming retail gift admission. Advance rules to v45, retaining protocol11/schema31. Lukan's social/heartbeat profile and dynamic pile/decay authority lifecycle remain in progress. See [dialogue item work](docs/SCRIPT_ITEM_TRANSFERS.md#original-dialogue-items).
- Verify v45 with846 authored TS7 files,2399 retail scripts/eight owned modules, all3150 Node tests and136 focused cases. The actual original-world shop and rendered inventory workshop pass with zero application errors/failed requests and stopped hosts; native condition diagnostics follow the wine before/after real Buy/Sell. Fix two reproduced faults: a caught/repaired condition validation could escape draft poisoning, and same-draft Gold birth replaced the registry expected by an earlier NAME read. Retain exact baseline/candidate registry proofs and real mixed-birth/rollback regressions. Recheck24842 implementation/runtime/script inputs and65653 native inputs after all runners. Receipt: `local-data/test-results/2026-10-17-dialogue-items/run3/verification.json`, SHA256 `bbaaa3bf89efa379ff72e3e265c2b3b2552769c637da43d43ace633f954ec2e0`. Full Node peak RSS3147776KiB; workshop130263ms, unchanged memory caps. Retail gifts and Wine parity remain unwitnessed.
- Add readable server `game.transferItemNamed` and original SCR action41 over the shared item transaction. Preserve cached native inventory count, logical slot order, first-NAME selection, ordinary veto effects and fault rollback. Compose independently branded fixed-Key MOB/PRO/MES/ART lifecycle metadata with existing PC grid, weight, identification and checkpoint state. Require the post-Insert21 original-recipient KeyRing check; positive Ring consumption and DLG `IN` gifts remain subsequent work. Advance rules to v44, retaining protocol11/schema31. See [scripted item gifts](docs/SCRIPT_ITEM_TRANSFERS.md) for the admission limits and separate source/runtime evidence.
- Pass the strict TS7 production build for 839 authored files, 2,399 retail scripts and eight owned modules, all 3,076 Node tests and 66 focused cases. The native original world initializes six byte-backed Keys and passes the existing entrance, source NPC pixel, trade, privacy and UI Save/Load checks; the rendered inventory workshop also passes, with zero application errors or failed requests and stopped hosts. Recheck 24,716 implementation/script/runtime pins and 65,651 native pins, plus relevant installed VFS directories and four packed/raw payloads. Preserve differing archive MES tables and failed launch/time-limit attempts; the accepted workshop takes130042ms with unchanged memory caps. Full Node peak RSS is3,183,832KiB. Receipt: `local-data/test-results/2026-10-17-key-gifts/run3/verification.json`, SHA256 `1f8a75e855ab0abf98f288ef53b82519ee86c0efac538d023772ef18715f4769`. Retail gift execution, acquired-key door access and Wine parity remain unwitnessed.
- Connect original PC Use, NPC door arrival and follower Near to the source goal/permission kernels in one authoritative script transaction. Preserve repeated live Unlock/Use resolution, permitted veto effects and fault rollback; use candidate party/inventory state for native key sharing. Add optional byte-backed fixed Key/KeyRing intake, guarded source approach/final frames, original timed-lock hours and final candidate Off checks. Prove real Manager/Prototype Visual wrappers without substituting prototype ART for instance ART. Advance rules to v43, retaining protocol11/schema31. Native combat AP, raycasts, animation timing, original key acquisition and denial-specific feedback remain unfinished.
- Pass strict TS7/production builds for 834 authored files, 2,399 retail scripts and eight owned modules, all 3,027 Node tests and 64 focused service cases. The actual Electron/TCP original entrance uses the new adapter and passes indoor roof/source sprite pixels, unchanged Talk/Barter, Buy24/Sell5, private observer and UI Save/Load checks. The rendered inventory workshop also passes; both record zero application errors or failed requests and stopped hosts. Recheck all 22,298 implementation inputs and the complete 65,491-input original closure after all runners. Preserve failed attempts, including the 640×480 Xvfb screen that let development panels cover the sprite; the accepted explicit1280×1024 run keeps every pixel assertion. Receipt: `local-data/test-results/2026-10-17-portal-live/run6/verification.json`, SHA256 `5a827047becd1028c5e0549662d7dc136c27806d31c741fac40ea6337eec0f9d`. Native key sharing remains unwitnessed on this NeverLocked/empty-hook entrance; Wine parity and the original-spawn route remain unfinished.

- Add source-attested lazy script slots and editable `game.changeScript`/original opcode99, retaining flags, counters and typed data. Reproduce native final-header comparison across nested calls; verify rollback, optional-slot rewinds, fresh restoration and generated registration. Advance rules to v42, retaining protocol11/schema31. Verified opening/closing, permission and local-party keyring kernels are implemented; their complete live adapter remains unfinished. See [portal actions](docs/re/ORIGINAL_PORTAL_ACTIONS.md).
- Pass the TS7 production build for 827 authored files, 2,399 retail scripts and eight owned modules; all 2,975 Node tests pass. The rendered inventory workshop passes with zero application errors or failed requests and a stopped server. All 21,982 pinned source/runtime/example inputs are unchanged. Receipt: `local-data/test-results/2026-10-17-portal-actions/run2/verification.json`, SHA256 `c1c0ef4d1798956f6aa79286543c58bade7347e3b4846e602f9a17b47de21745`. Actual converted SCR1053 passes four replacement/rollback cases over controlled objects, preserving 4,824 inputs; original death-route and Wine parity remain unverified. Preserve partial attempts and correct obsolete nil-slot and exact-public-revision test assumptions while retaining foreign-owner and item-conservation checks.

- Verify ordinary original shop entry through the real Electron/TCP client: original door Use, indoor movement and roof uncovering expose Gaylin; Talk/Barter, buying for 24 Gold, selling for 5 and UI Save/Load preserve the same NPC, wine and Gold. Confirm the complete source sprite and three actual scene colors before/after load, normal near AI callbacks, observer trade rejection, private state and clean teardown with no application errors or failed requests. Use a labelled outdoor setup point, without claiming a walk from spawn or Wine parity. Receipt: `local-data/test-results/2026-10-17-shop-entry/run15/verification.json`, SHA-256 `ae5ba32c1661d52290f108e861c1016b95e3cd53944342ece1d12eef847aeab1`.
- Fix identical speaker rosters disappearing after map presentation reset and pending Talk being invalidated by a mutation carrying its older Use command. Require current private ACKs and retain newer-command, stale-reply and world/player replacement guards. Pass 69 related regressions and the strict TS7 production build for 819 authored files, 2,399 original scripts and eight owned modules. Preserve the earlier full-suite baseline without claiming a new full run. Document original portal fields, flag masks, opening/notification evidence and remaining scripted-door gaps in [original shop entry](docs/re/ORIGINAL_SHOP_ENTRY.md).

- Verify merchant selling with strict TS7/production builds for 819 authored files, 2,399 original scripts and eight owned modules; all 2,897 Node tests pass without failures, cancellations or skips. Pass 130 rendered Electron cases / 1,149 assertions and the native inventory-workshop loop, with no recorded application errors or failed requests and stopped child hosts. Restore the production UI and recheck all 13,284 non-Markdown source/fixture hashes, 377 runtime inputs and the complete original-data closure. Final receipt: `local-data/test-results/2026-10-17-merchant-sale/verification.json`, SHA-256 `626c41aa34cd0a9338e9792caf2f9c3b7568af6394fe42519258dd1cffc1f1cb`. Native workshop automation uses renderer evaluation; original merchant/Wine parity remains unverified. Project-local scratch and memory limits are unchanged.

- Add authoritative selling of reviewed whole Food, Generic and Written items, with separate private Sell offers and PC inventory controls. Recover native raw-worth/destroyed-ART, Haggle/BuyObject/list/Stolen eligibility, seller retail/HP arithmetic, and cash clamping. A positive quote clamped to zero still moves and identifies the item, while skipping Gold/reaction hooks. Preserve captured ordinary prices, exact allocations, source placement and one transaction for goods, reverse Gold and reaction; faults roll back and committed publication failures retire undisclosed leases. Advance protocol to11 / rules v41, retaining checkpoint31. Equipment, stacks, arbitrary goods and nonempty native BuyObject scripts remain unfinished.
- Validate the complete42-prototype source5 buy list with12 exact shared recipe refs and30 additional pristine PRO/facts records, granting no new runtime birth/ART permission. The actual original191-row Gaylin route buys the same wine for24 and sells it for5, leaving PC381/merchant1162/stock27 with conserving Gold, identity, private observer checks, deterministic rewind and separate-process fresh restoration. Preserve all earlier data/helpers/receipts and reject the unchanged older v40 save. Source walking, near physical AI, native interior/TCP rendering and Wine parity remain unverified.

- Pass the final production native inventory-workshop gameplay/checkpoint loop in 2 minutes 12 seconds with no recorded application errors or failed requests and a stopped child host. Restore the production UI and verify all 13,276 non-Markdown source/fixture hashes, plus the source witness's 373 runtime inputs and complete original closure. Save the bounded final receipt at `local-data/test-results/2026-10-16-merchant-purchase/verification.json` (SHA-256 `b9ca089a1c24016e5cb5ef4ea94a47f066760a4f68acef2f254dfc0fc960f790`). The native regression uses renderer evaluation, without OS-input or original merchant/Wine parity claims; memory caps and project-local scratch remain unchanged.
- Verify the corrected merchant purchase implementation with strict TS7 checks for 811 authored files, the production build, 2,399 retail and eight owned scripts, and all 2,843 Node tests without failures, cancellations or skips. Pass 126 rendered Electron cases / 1,100 assertions with no recorded application errors or failed requests and a stopped child host. The source witness buys the exact original wine for 24 Gold, preserves the PC's 376 and merchant's 1,167 through deterministic rewind and a separate fresh-process restore, and rechecks all 373 runtime inputs and original source hashes after teardown. Primary assembly corrects ordinary purchase settlement to retain the captured offered price and reread worth before Gold hooks; a real-service regression changes replacement quotes from 88 to 65 without changing the current charge of 88. Selling and Wine/native merchant parity remain unfinished.

## 2026-10-16

- Add authoritative original merchant purchases for reviewed Food, Generic and Written stock. Private one-use offers bind exact source instances and current quotes; funds preflight, native goods hooks, conserving Gold settlement at the captured offered price and trade reaction share one transaction. Reread worth after goods for reaction; pending Haggle/reaction changes affect next offers. Primary assembly distinguishes the ordinary goods branch from the separate flag0x10 no-goods reprice branch. Legitimate transfer vetoes retain allowed hook effects without payment; faults roll back goods, Gold and script/RNG state. Preserve native PC grid, carrying weight, held pose and same/fresh checkpoint identity; retire unpublished replacement leases after committed purchase publication failure. Add private Buy controls and advance protocol to10 / rules v40, retaining schema31. Selling, equipment purchases, stack splitting and arbitrary campaign admission remain unfinished.
- Verify all 2,802 Node tests, strict TS7 and the production build with all 2,399 retail and eight owned scripts. Pass 122 rendered Electron cases / 1,063 assertions, including four merchant lifecycle cases, plus the native inventory-workshop gameplay/checkpoint loop, with zero application errors or failed requests and stopped child hosts. Restore the actual source merchant world, repeat offered Barter and exact private Close, and preserve its 27 rows through six idle NPC callbacks. Fully validated clock positioning dispatches the saved native22 event: 47 independent draws, 29 ordered items and 1,131 stock Gold, with merchant 1,143 and PC 400 unchanged. All 371 current implementation hashes, original inputs and 13,273 source/fixture files match after verification; purchases and Wine/native interior parity remain unfinished.
- Connect original dialogue Barter to atomic source merchant opening and a private read-only client panel. Bind exact world services, same-draft party/Off checks, Gold sweep, source identification, repair no-op proofs, native horizontal arrangement and saved type22 scheduling. Add exact opaque closure, connection retirement, stale-view guards and source inventory ART projections; purchases remain unfinished. Bind restock due dispatch to the captured source census and recovered fixed-window vicinity under explicit authoritative interest regions. Advance protocol to9 and rules to v39; checkpoint fields remain schema31.
- Preserve native inventory-repair compaction, selective count rereads, parent gates and ART repair order through a guarded synchronous kernel. Add bounded sector-backed terrain loading with unchanged point identities, compact source tables and lazy witnesses. Original Gold births now carry terrain identity and native Dynamic/Wading flags through checkpoint31 / rules v38; source drift rejects before registration. Share explicit server-owned interest regions with generator visibility and the stock kernel. Automatic merchant opening and due-event binding remain unfinished. Verify all 2,717 Node tests, strict TS7 and the full production build; the refreshed source-5 witness matches 47 draws, 26 items and 1,041 Gold, exact rollback/replay and private publication. All 362 runtime input hashes and 13,258 source/fixture files remain unchanged.
- Add audience-specific native Food/Generic/Written/Gold publication and Base/Visual-only client replicas, including retained hidden/destroyed states, original ART selection, shared NPC/item registration and guarded terminal pool cleanup. Advance protocol to 8, checkpoint schema to 30 and rules to v37; older development saves reject.
- Connect direct original source-5 stock generation to authoritative reset, original RNG, native births and held insertion. The fresh current-source witness matches 47 independent draws, replaces 28 source stock items with 32 items plus 959 Gold in one 33-allocation registration, preserves the PC's 400 Gold and private inventory, and verifies late-fault rollback and exact retained rewind/replay. All 361 current implementation hashes match before and after; the earlier 24-item/805-Gold seed receipt remains preserved. Automatic due events, merchant UI and Wine parity remain unfinished.
- Destroy owned item/NPC sprites after pending ART and scene work retires, retaining shared textures and adopted static objects. Isolate failed snapshot recipients and enforce the explicit 4,096-identity connection budget without rolling back committed gameplay.
- Pass all 2,669 Node tests without failures or skips, strict TS7 and the full production build, including 2,399 retail and eight owned script modules. The real Linux Electron witness passes four native item types, ten live-stage pixel checks, checkpoint offsets, private/hidden/destroyed/inactive states and clean sprite/host teardown, with no application errors or failed requests. All 27,470 pinned inputs remain unchanged. Preserve failed native attempts and separate static source proofs from the resident authority process; diagnostic memory caps remain unchanged.
- Verify project scratch on local Btrfs and preserve a trusted heap ceiling for the desktop's authority child while stripping inherited preload/debug flags. Fourteen bounded real-child checks pass.

- Connect ordinary native Food/Generic/Written transfer to one authoritative draft, preserving held location/offsets through removal and insertion, hook decisions and NPC maintenance. Add source-pinned stock Container placement over the native 960-cell ART grid and Container Gold without a critter cache. Pin inventory array identity/order/count through an independent ownership projection. Keep checkpoint schema 29, advance rules to v36 and reject unsupported native decay outcomes; automatic stock refresh, purchase UI and new rendered/Wine acceptance remain unfinished.
- Pass all 2,591 Node tests, strict TS7 and the full production build. Real-data authority checks insert all 39 admitted templates and new stock Gold through one 40-allocation registration, preserve pose during held transfer and restore complete stock state across same/fresh worlds and retained rewind. Original inputs remain unchanged. Full-suite peak RSS is 2,678,772 KiB; dynamic native item/Gold client replication is still required before connected regeneration can be admitted.
- Add source-backed retained Food, Generic and Written births, native overlapping drops and one Gold/item registration and ownership coordinator. Bind the complete 46-entry Herbalist recipe, 39 prototypes, native empty attachments and 72 decoded ART payloads; initialize missing prototypes and only proved native-null aliases without changing source files. Preserve identification, parent, grid, offsets and tombstones through checkpoint schema 29 / rules v35 and exact-instance rewind/replay. Extend AI restore with private item-registry proofs; forged, discarded and stale source witnesses grant no admission.
- Pass all 2,565 Node tests and the full strict TS7 production build, including 2,399 retail and eight owned script modules. Real authority checks create all 39 templates alongside a Gold change, verify same/fresh restoration and fixed-stock destruction, and replay retained allocations without a new registration. All 354 implementation hashes match and original inputs remain unchanged. Full-suite maximum RSS is 2,836,028 KiB with local scratch and memory limits; automatic restocking, merchant purchases and new rendered/Wine acceptance remain unfinished.

- Pass strict TS7 checks for 748 authored files, the production build with all 2,399 original scripts and eight owned modules, a full 2,395-case Node regression run and 85 final source-inventory follow-up cases. Pass 118 rendered Electron cases / 1,017 assertions with no application errors or failed requests and a stopped local host. Restore the production UI bundle. Source merchant gameplay and Wine parity remain unverified.

- Bind the explicit merchant inventory descriptor to real AuthorityServer world loading before startup births, keeping its inputs in content identity and its captured definition private. Guard canonical source paths separately from Manager runtime IDs. Real-source validation checks 3,418 ECS instances, all 28 stock items and seven copied items; stock locks, 1,143 Gold, the PC's 400 Gold and existing ownership/currency/birth state remain unchanged. Preserve all 18,560 candidate files and prior source data.
- Verify the original stock-refresh eligibility/cancel/due/recipe order and fixed-byte PRNG behavior. The requested 12–24-hour bounds yield 43,200,000–43,232,767 ms through this executable's 15-bit sampler; equal bounds consume no draw. Document the current ScriptEngine PRNG difference. Native saved events, visibility/substitute gates, ordered regeneration and remove/drop/destroy reset still require implementation.

- Add original training, healing and story service trees with source text/class selection, price formatting, private branded cursors and same-draft host capabilities. Preserve apprentice probe/reset, source refusal and acknowledgement continuations. Healing requires real queued skill/spell requests; full retail service admission remains unfinished.
- Implement source-ordered merchant opening and close kernels: explicit stock Gold sweep, identify-all, distinct immediate/recursive leader gates, repair/arrangement, required refresh and exact private leases. Native close returns to the world without automatically running dialogue line82. Bind no fake stock, free goods or synthesized dialogue.
- Save source-approved identification through the sole ownership flag writer, preserving other flags and permissions. Add explicit lazy NPC Gold enrollment, real retained Gold/cache allocation and same/fresh restoration with inactive rewind. Preflight raw flag Sets and recipient partitions before rollback; reject the unsupported mutable-identification/starter-Armor overlap. Current checkpoints require schema27 / rules calendar-social-campaign-merchant-v33; protocol remains7.
- Add strict byte-backed merchant inventory intake for all28 original stock items and seven copied NPC children, including complete MOB/PRO/runtime/attachment and selected ART checks. Keep the substitute container's source locks and traps intact. Production merchant binding, stock regeneration and playable purchases remain pending.

- Add world-owned original story, personal/module quest, rumor, area and packed training state, strict hashed source intake, named transactional TypeScript APIs and dialogue bindings. Keep requested-completion XP before native quest coercion, capture native timestamps and share the progression receipt with checkpoint validation. Current saves require schema 26 / rules calendar-social-campaign-v32; protocol remains 7.
- Compile the full unchanged 191-row Gaylin dialogue with verified quest/story/skill/money conditions, typed effects, A/F/T/H/C text/control and expert-training refusal/continuation handling. Generated services and merchant admission remain incomplete; compilation is not a playable-route claim.
- Implement original source-ordered inventory arrangement with native exclusion, nested dimension ordering, horizontal/vertical first-fit packing and atomic no-room failure. Shop opening, identification and refresh remain separate integration work.
- Fix campaign content identity depending on asynchronous source-entity registration order and scheduled quest/rumor timestamps reading the prior calendar tick. Verify strict TS7 production builds for 735 authored files, all 2,399 original scripts and eight owned modules, and all 2,288 Node tests. Actual-source authority checks pass same/fresh-host restore, seven checkpoint rejection cases, quest XP/rollback and an owned idle callback on the preserved original world; all 343 runtime input hashes and 18,390 fixture files remain unchanged.
- Pass the rendered Electron UI regression suite: 118 cases / 1,017 assertions, no application errors or failed requests, and the local child host stopped. Restore the production UI bundle afterward. Native merchant gameplay and Wine parity remain unfinished.

- Register retained generated NPCs additively in the existing party, reaction and flag ledgers, preserving source actors and Sogg memory. Restore candidate actor universes atomically, reset inactive future copies to their copied baselines, and prepare generated conversation targets only for complete admitted programs and verified Dialog9 bindings.
- Make social state the sole saved NPC flag owner. Native AI snapshot v2 saves callback scheduling; retained births use snapshot v3. Share native and inventory flag changes through one staged candidate and guarded physical writer. Current checkpoints require schema 25 / rules calendar-social-v31; protocol remains 7.
- Implement the original purchase-reaction calculation and guarded staging kernel from verified executable behavior, with signed arithmetic, native thresholds, lazy reaction reads and transaction fault handling. Private merchant sessions, identification, refreshed stock, full source dialogue and purchases remain unfinished.

- Bind the reviewed original module calendar to hashed GameInit source, year 1885 and a 3 p.m. origin. Advance once from the existing scaled script clock, preserve native strict-greater-than-day normalization and restore raw DateTime atomically in schema 24 / rules calendar-v30. Full NPC agendas remain pending.
- Preserve the expanded private map's 13 nonzero inventory recipes through complete source-byte, inherited-field, runtime-alias and loaded-instance checks. Keep installed VFS metadata separate from archive-editor MOB provenance; recipe execution, stock refresh, unlocked access and merchant transfers remain unsupported.
- Merge loose and ZIP discovery deterministically, retaining loose precedence and archive-only children inside overlaid directories. Add nine real ZIP/disk regressions, including missing-directory and filesystem-error behavior.
- Add a source-bounded native event10/param0 NPC AI kernel and authoritative host, separate from Sogg FOLLOW and authored Utility/BT policies. Preserve self-triggered Heartbeat19, post-hook lifecycle gates, reviewed unchanged equipment/cache selection, standpoint checks, original RNG draw order and saved deadlines/flags. Retained snapshot v2 resets future AI baselines on rewind; strict source/world guards reject unsupported physical changes. Current-source headless checks pass natural birth at 5,000 game-ms, distant callback at 10,000, pause/RNG/calendar freeze and retained same/fresh-host restoration. All 341 source inputs match and 18,380 private fixture files remain unchanged. The earlier near-route receipt remains explicitly partial after its private pause-baseline assertion failure.
- Fix startup sprite placement accessing an uninitialized Pixi position; three new regressions pass within a 33-case focused run. Native verification confirms the exact 35×74 source atlas is loaded/attached and the roof correctly hides the generated NPC from the outdoor player. A visible interior frame remains deferred until ordinary interior entry.
- Fix timer-only distant NPC callbacks expiring unrelated Sogg dialogue. Only the kernel's read-only `schedulingOnly` classification for verified far/no-Heartbeat/unchanged-flags callbacks saves its deadline/count without changing the dialogue revision; all near callbacks and births remain mutations.
- Replace quadratic repeated Map spreads in generated-script metadata guards with fresh linear ordered scans on every preflight, preserving stale-reference/content/order checks. The same actual-source nonmoving checkpoint improves fresh restore from 10,551.7 to 1,727.0 ms and warm restore from 10,600.6 to 1,720.7 ms. Actual native load acknowledgements take 1.53–1.60 seconds. Client timeouts, retries and acknowledgements are unchanged.
- Verify the final strict production build with 721 authored TS7 files, all 2,399 original scripts and eight owned modules; all 94 final focused cases pass. The 2,112-case full Node suite passed before the final timer/restore fixes, which the focused rerun covers; the 118-case UI baseline remains passing.
- Pass final native generator/Sogg acceptance: five generator stages, four restores, eight saved checkpoint copies, 95 inputs and 812 observer snapshots. Moving, fresh-host waiting and fresh-host dismissal preserve exact AI/calendar/game-clock pairs. All 166 observed commands resolve; application, asset-request, privacy and timing errors are empty, and the child host stops. Preserve failed attempts 1–5, including the last harness's Pause-after-Load ordering error; the passing run pauses before loading with ordinary controls and unchanged exact comparisons. Complete merchant dialogue, purchases, visible interior-frame acceptance and Wine parity remain unfinished.

## 2026-10-15

- Verify 711 authored TS7 source/declaration files, production builds, all 2,399 original scripts and eight owned modules. Verify all 2,054 Node cases: the initial full run passed 2,032, with 22 outdated rules-label expectations; all 327 cases in the 18 corrected files pass on rerun. Rendered UI regression passes 118 cases / 1,017 assertions. Native Sogg/startup passes 93 inputs/read checks and five inventory stages without application errors or failed requests; host cleanup and observer privacy pass. Preserve failed compiler-sandbox and fixture-label attempts alongside the successful evidence.

- Add authoritative generated-NPC ownership, dynamic script attachments and a reviewed combined registry for AI validation. Stage NPC and Gold allocations together, preserve inactive future copies across rewind and include source opt-ins/retained state in schema 23 / rules v29 and protocol 7.
- Connect generated presentation to ClientEngine with immutable source templates, candidate identity validation, sprite reconciliation, travel and deferred atlas teardown. Keep private copied items and script state out of public projections.
- Share byte-exact native format readers between converter and authority in a strict TS7 workspace. Validate complete original MOB/PRO/SEC/ART provenance before source admission; quarantine only explicitly reviewed source items absent from their parent's list, preserving their original fields and restricting permissions.
- Keep the retail generator opt-in disabled pending installed VFS metadata intake and native generic first-AI implementation. The saved first-AI deadline currently faults explicitly; merchant dialogue, trade sessions and purchases remain unfinished. Preserve failed private materializations and native executable/packed-mobile evidence separately from playable acceptance.

- Implement original NPC generator policy with packed flags, native game-time rates, initial distance-based delay, day/night/visibility gates, count limits and deterministic retained birth identities. The first reviewed profile preserves Gaylin's same-tile branch; multiple seeds, death notifications and randomized placement remain unfinished.
- Add a reversible real eight-object ECS copy and sanitized, hash-verified client birth staging. Preserve original child coordinates/offsets, worn locations, copied attachment state, the seed Ammo cache and shared stock; coordinate pooled registration, spatial buckets, rollback and publication. Retain Ammo/substitute-stock references through conversion and reject stale source/geometry/prototype candidates. Live scheduler/ownership/AI/script/save/protocol admission remains pending; current schema 22 / rules v28 / protocol 6 is unchanged.
- Confirm the bounded initialization sequence through 13 further completed read-only executable exports and private original-source/tile/art witnesses. The actual-source headless copy passes source preservation, complete publication, rollback/pool cleanup and deterministic fresh-manager identities. These checks do not establish a rendered generated merchant, Wine gameplay parity or playable purchases.
- Validate all 1,946 Node tests, 118 rendered UI cases / 1,017 assertions, strict TS7 checks for 693 authored files and production builds, including all 2,399 original scripts and eight owned modules. Native Sogg/startup regression passes 93 inputs/read checks, five starter-inventory stages, source movement, travel, same/fresh-host restoration, observer privacy and host cleanup, with no application errors or failed asset requests. Preserve the initial Wayland frame-stall report; the passing native run uses private X11 and real mouse input. Original inputs and both fixtures remain unchanged.

- Resolve the original Gaylin generator's copy-stage Ammo-cache policy through 16 additional completed read-only executable exports: copy the original cached handle unchanged while separately cloning/reparenting the seven inventory children. Verify the source-zero refresh gate and absence of a Use script at the exact seed birth tile. Record these prerequisites without claiming a live generated merchant or purchase.

- Bind the reviewed original default Human male/background 0 starting sequence to fresh-world loading through a hashed source opt-in. Create real 400 Gold and a carried, unworn suit before fixed ownership capture, with native inventory grid positions and a PC-only Gold cache partition. Other creation/background/tool branches and general clothing equipment remain unfinished.
- Add an owner-private weight-only Armor capability without granting equip, Drop or Put permissions. Capture source bytes across asynchronous reads, roll back unpublished startup objects on cancellation and preserve notification errors after publication.
- Save immutable startup provenance separately from changing currency/ownership in schema 22 / rules v28, protocol 6. Validate it before restore allocations; travel and load do not repeat grants.
- Validate all 1,870 Node tests, strict TS7 checks for 687 authored files and production builds, including all 2,399 original scripts and eight owned modules. Actual-source headless checks pass grants, exhaustion/recreation, source grids, carrying weight, travel and same/fresh-host restoration. Native acceptance passes 93 inputs/read checks with five starter-inventory checkpoints and the Sogg regression, no application errors or failed asset requests, observer privacy and host cleanup. Protected original inputs remain unchanged. The rendered UI suite was not rerun; Wine gameplay parity, generated Gaylin admission and playable merchant purchases remain open.

- Implement native inventory icon footprints, 10-column grids, source-ordered insertion checks and corrected Ammo quantity/weight arithmetic. Connect reviewed grid capabilities to runtime Gold, including NPC maintenance, dense list compaction, transactional grid positions and fresh-host restore validation. Checkpoints now require schema 21 / rules v27; protocol remains 6.
- Retain explicitly reviewed source inventory recipes without unlocking stock or granting free container transfers. Add source-backed Gaylin effects, live reaction/Haggle inputs and guarded generated-speaker lineage, plus inclusive original MA/TA dialogue gates.
- Recover the complete bounded default starting-inventory sequence: 400 Gold and clothing prototype 8069, verified source ART permission, fallback handling and a saved initialization marker. The actual world bootstrap and generator birth/presentation still need binding; full Gaylin training/quest dialogue and playable purchases remain unfinished.
- Preflight coordinated rollback before restoring Gold, ownership, registry or ScriptEngine state. Add regressions for stale references, dense inventory lists beyond the grid-cell count and an interleaved presentation snapshot. Keep the native Sogg checkpoint check independent of transient artwork-loading readiness.
- Validate all 1,788 Node tests, strict TS7 checks for 678 authored files, production builds and all 2,399 original script modules. Native economy and Sogg checks pass 13 and 88 inputs respectively, including exact moving-frame restoration, observer privacy and host cleanup, with no application errors or failed asset requests. Original inputs remain unchanged; 49 completed read-only Ghidra exports and byte/source witnesses support the new kernels.

- Bind Gold to real retained ECS objects, authoritative inventory ownership, scoped cached references and editable TypeScript APIs. Implement original hasGold2/adjustGold35 semantics, signed overflow faults and private quantity invalidation.
- Add staged entity allocation/registration and explicit transaction resource disposal so failed preparation, stale candidates and unused restores release IDs/pool reservations without publishing partial objects.
- Save currency births, quantities, caches and allocator state in schema20/rules v26. Restore the candidate item universe through equipment, carrying weight, timer-target and AI registry validation; retain inactive future births and exact replay identities.
- Recover original Gold cache handles through the converter's ownership graph, preserving null/omitted values. Verify original loader/script behavior with read-only Ghidra exports and unchanged-input witnesses.
- Add an owned currency workshop with grants, transfers, full-pile spending and recreation. Creation uses an explicit scoped modern single-cell policy; original grid binding, legitimate starting funds and playable merchant sessions remain unfinished.
- Validate all 1,730 Node tests, 118 rendered UI cases / 1,017 assertions, strict TS7 checks for 672 authored files and production builds, including all 2,399 local original scripts. Native currency and workshop regressions pass; currency preserves exact quantities/identities through a fresh authority session. Review fixes cover unapproved recipients/slots, live zero quantities, partial entity cleanup and client Gold carrying metadata.
- Recheck the original Sogg slice through 88 native inputs for dialogue, orders, source motion, travel and same/fresh-host restoration. Currency, workshop and Sogg runs report zero application errors or failed asset requests and pass host cleanup. Original files remain unchanged.

- Add original barter pricing rules for identification/worth, Haggle, eligibility, retail markup, reaction and exact integer rounding, with explicit overflow rejection.
- Add source-ordered whole-item and gold settlement kernels with typed draft capabilities, captured source quantities, fresh recipient resolution, retained exhaustion and normal created-Gold insertion. Runtime Gold allocation/checkpoints and playable merchant sessions remain unfinished.
- Add a revocable synchronous ScriptDraft guard so caught orchestration faults cannot commit partial effects; consume rejected async preparation results. Correct an inventory publication regression to cover an interleaved idle snapshot deterministically.
- Verify the supplied executable through 40 completed read-only Ghidra exports and retained byte/table witnesses. Document the actual Gaylin stock route, Gold cache semantics and remaining trade bindings without manufacturing original funds or stock.
- Validation: all 1,655 Node tests, 116 rendered UI cases / 1,000 assertions, strict TS7 checks for 660 authored files and production builds pass, including all 2,399 local original script modules. Native workshop and original Sogg regressions pass without application errors or failed asset requests. These checks establish the kernels and existing gameplay; original purchases remain a separate acceptance milestone.

- Add transactional scripted item destruction with live Destroy/RemoveItem hooks, immediate-owner NAME lookup, stable object identities and saved ownership tombstones. Preserve source timer behavior for targets destroyed before or after enqueue.
- Add an editable owned workshop recycler and protocol 6 client lifecycle projection, including private inventory invalidation, cached artwork cleanup, epoch-bound restoration and shared actor/item sector placement. Checkpoints now require schema 19 / rules v25.
- Verify the exact original wine through SCR1644 with its untouched NPC holder and same/fresh-host restoration. Normal wine acquisition and its playable PC dialogue route remain unfinished; broader equipment/stack and nonitem destruction remain explicit gaps.
- Harden rollback against superseded collection contents and restore scheduler metadata together with ScriptEngine state. Generated retail source and primary executable research remain private.
- Validation: all 1,607 Node tests, 116 rendered UI cases / 1,000 assertions, strict TS7 checks and production builds pass, including all 2,399 local original script modules. Native workshop consumption/save/load and original Sogg follower regressions pass without application errors or failed asset requests. Primary executable witnesses and original inputs verify unchanged.

- Implement original Sogg Follow acquisition, Spread Out and Stay Close with persistent flags, distinct one-shot goals, captured child range/gait/path, source retries and transactional scheduling.
- Drive reviewed ordinary movement from all eight original Walk/Run ART frame deltas and integer speed cadence. Preserve logical crossing phases, sub-tile offsets, initial facing and frame deadlines; render exact announced frames through protocol 5.
- Reproduce original Near floor/facade causes, typed first-blocker traversal, insertion rules and directional portal lock bypass. Run Unlock alone for permission and prevent stale placement after reentrant script effects.
- Save pending/active source goals and native motion in AI state 6, checkpoint schema 18 / rules v24. Preserve the owned AI policy and reject older development saves.
- Add source-backed follower documentation and retain executable/source-ART research privately. Full path-selection parity, spell/body families, follower combat and campaign coverage remain unfinished.
- Validation: all 1,525 Node tests, 116 UI cases / 1,000 assertions, strict TS7 checks and production builds pass. Native Sogg checks cover 88 inputs, exact Walk/Run frames, 79 crossings and moving checkpoint restoration; the owned creation/combat/travel regression passes 68 inputs. Original inputs remain unchanged.

- Integrate original Sogg dialogue/recruitment and persistent party/reaction/flag state with normal Character Point purchase and same-instance hybrid Follow/Wait. Batch player/NPC checkpoint placement atomically across sector boundaries.
- Complete direct original follower travel through authored exits and SCR teleports, including same-map relocation, deterministic connected arrivals and pending recruitment/Wait/dismiss membership. Preserve untouched AI tasks and map clocks.
- Store a complete unique dynamic NPC map partition in checkpoint schema 17 / rules v23. Restore following, waiting and dismissed migrants in a fresh host; protocol 4 projects public managed NPC IDs/maps/poses without party ownership.
- Relocate retained client NPC instances and their tile/sector/sprite membership before map activation. Reject malformed rosters/projections before mutation and prevent inactive-map ghosts after fresh load.
- Document read-only original executable transfer evidence, distinguishing modern retained-instance/formation/rollback policies from native behavior.

- Preceding follower-travel validation: all 1,463 Node tests, 116 rendered UI cases / 1,000 assertions, the full TS7 production build and original-data/owned native gameplay checks pass. Retail assets and research artifacts remain private.

## 2026-10-14

- Added an immutable original-dialogue AST and bounded Sogg expression/session
  core with source-profile diagnostics, signed conditions, five-response
  selection, once-per-visit NPC entry effects and explicit JO/UW success/refusal
  continuations. Both supplied Sogg profiles and the source override compile;
  private headless checks cover Charisma gates, wait/rejoin and dismissal flags.
  Added revocable ScriptEngine drafts for live attachment LF writes, negative
  SCR continuations and atomic reversible host participants. Opening SCR/NPC
  entry effects share one candidate; stale/reentrant work rejects, cleanup
  continues after rollback faults, and publication failures cannot replay a
  committed choice. Actual SCR1644 checks pending LF31 routing and rollback
  of unsupported wine destruction. Generated text/replies, reaction/met
  services, live Talk/recruitment, follower AI/travel and party saves remain
  unfinished. Validation: 1,255 Node tests, 114 UI cases / 985 assertions,
  strict TS7 checks for 601 authored files and production builds pass.
  Native original temple travel/save-load, owned travel and character creation
  regressions pass without application errors or failed asset requests.
  See [dialogue coverage](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md) and
  [host transaction API](docs/SCRIPTING.md#host-driven-dialogue-transactions).

- Added original Shrouded Hills/Panarii temple region conversion with exact
  coordinates, 8,192 ground cells (including 782 Facades), 601 statics and 56
  original mobile objects. Recover complete selected ownership and script
  attachments; four held items load without inventing terrain at their stored
  outside coordinates. Static null GUIDs receive traceable deterministic IDs.
  Actual ART resolution covers static families and Critter/Monster/UniqueNpc,
  recording original missing-art, rotation, palette and hotspot semantics.
  Fixed standalone ground atlases, mirrored placement, Wall/Portal anchors,
  same-tile Flat/UnderAll order, source door pose interpretation, bounded route
  detours, ordinary array inheritance and failed entity/component allocation.
  Checkpoints retain schema 15 and advance to rules v21. Independent conversion
  reproduces all 3,002 generated files exactly; all 658 loaded identities match.
  Actual authoritative SCR1321/1322 temple travel, same-instance save/load and
  fresh-host ownership restore pass. Validation: 1,227 Node tests, 114 UI cases /
  985 assertions, strict TS7 and production builds pass. Native original temple
  travel/save/load uses five actual inputs, preserves 57 object references,
  and finishes without runtime errors or failed requests; owned travel and
  creation regressions also pass. Original conversations, recruitment,
  complete ambient lighting and campaign simulation remain unfinished. See
  [source region coverage](docs/re/ORIGINAL_REGIONS.md).

- Added lossless version-119 readers and structural encoders for all 18 original
  object schemas and complete sequential sectors. Preserve sparse slots,
  explicit null/empty overrides, tagged identities, padding, source spans,
  lights, ground/roof tables, blocking masks, metadata and scripts. Local
  verification reconstructs 1,427 PROs, 7,421 MOBs and ten SECs with 2,749 statics
  byte for byte; 14 owned reader/map checks pass. This is structural import
  coverage; original-map rendering and gameplay acceptance remain separate.
  See [reader contract](docs/formats/LOSSLESS_OBJECTS.md).

- Added original dialogue and party foundations: a strict sequential DLG parser
  with NPC speech/PC condition distinction and explicit source profiles; staged
  SCR Dialog requests and immediate-leader/jilted predicates; an immutable,
  transactional reciprocal party ledger with original admission, wait/rejoin,
  dismissal and timeout rules. Added bounded sparse map regions that preserve
  original dimensions/coordinates and cap sector/path allocation. Read-only
  executable checks resolve Master capacity, extraordinary Charisma waiting,
  attachment-header and recursive leader semantics. Both private Sogg dialogues
  parse, ZIP/DAT gameplay differences remain explicit, and SCR1644 selects five
  verified branches through its actual MOB attachment under controlled inputs.
  Original conversation UI, reaction/AI integration, follower travel/checkpoints
  and campaign dialogue remain unfinished. Validation: 1,152 Node tests, strict
  TS7 checks for 581 authored sources, production builds and native creation,
  owned travel and original Bates stairs pass. Native runs report no runtime
  errors or failed requests; observer privacy, fresh-host creation restore and
  child-process lifecycle checks pass. See
  [dialogue and party coverage](docs/re/ORIGINAL_DIALOGUE_AND_PARTY.md).

- Added authoritative character creation with the original eight races, twelve
  legal race/gender combinations, five-point attribute allocation, names,
  portraits, ages, raw/effective caps and racial/gender effects. The editor uses
  server previews and accepts the build once on the existing actor; simulation
  waits until acceptance or a checkpoint load. Racial Melee/Dodge/critical and
  normal-resistance bonuses feed the encounter, and schema 15 / rules v20
  checkpoints replay purchases from the accepted build. Added six complete owned
  body families and a creation expedition with real inventory, combat and travel.
  Executable evidence corrected supplemental-source Half-Elf Beauty/body and
  age/heal minimums, including the existing neutral heal preview. Lost creation
  acknowledgements reconcile through private reads without repeating acceptance.
  Original backgrounds, starting money/items, skills, spells and technology
  purchases remain unfinished. Fixed narrow inventory rows and synchronous
  renderer shutdown before document reload. Validation: 1,103 Node tests,
  114 UI cases / 985 assertions, strict TS7 and production builds pass. Two
  contrasting native builds each complete 66 click/type inputs, actual document
  reload and fresh-host restoration of identity, five real items, gear and 300 XP.
  Native travel, Workshop, Bates, original stairs, renderer pixels, observer
  privacy and lifecycle checks pass without gameplay errors or failed requests.
  See [creation](docs/CHARACTER_CREATION.md).

- Added same-session authoritative world travel and an owned camp/expedition
  scenario. Retains actor/item identities, shared ownership/equipment/quests,
  inactive-map AI, combat consequences and script timers. Tile exits and original
  numeric-map Scenery Use teleports commit transactionally; schema 14 / rules v19
  saves restore both maps, and map epochs reject old intentions/private events.
  The client caches maps and retires their display roots, preserves its socket,
  detaches held ground sprites and refreshes progression after combat deaths.
  Added executable-backed MapList/PRP/JMP readers, exact reconstruction of all
  45 supplied jump records, and a private Bates stair round-trip/checkpoint
  witness. Validation: 1,056 Node tests, 109 UI cases / 927 assertions, strict TS7,
  production build, native original stair travel/save/load and native owned travel with 56 UI inputs, observers, exact world restoration and lifecycle
  checks pass. Full campaign travel, streaming worlds and cross-map followers
  remain open. See [travel](docs/TRAVEL.md) and [map formats](docs/formats/MAPS.md).

- Added an opt-in authoritative real-time melee encounter and redistributable
  Combat workshop: mundane weapon/armor effects, original hit/Dodge/Strength/AC
  and critical chances, HP/fatigue, timed recovery, cancellation and an explicit
  owned critical-outcome profile. Utility/BT opponents pursue sampled sightings
  and request strikes through the same service. Owner-only controls and
  directional Attack/Hit/Unconscious/Death art consume server state. Schema 13 /
  rules v18 retain pending attacks, RNG, life and once-only encounter XP. Fixed
  restoring the initial state after victory by applying encounter completion
  before equipment revalidates progression; regression tests also cover corpse
  placement, static NPCs, impact permission and movement gates. Byte-checked
  original evidence confirms Dodge uses 2× skill and unconscious bodies remain
  solid. Retail injuries, ranged/spell combat and campaign encounters remain
  unfinished. Validation: 1,005 Node tests, 101 UI cases / 856 assertions,
  strict TS7, production builds and native combat, equipment, complete Workshop/
  Bates gameplay, NPC doors, renderer, observers and lifecycle checks pass.
  See [combat](docs/COMBAT.md).

- Added authoritative mundane equipment: nine named original slots, private
  equip/swap/unequip, original fixed/flexible handedness and low-Strength penalty,
  worn armor class, drawn/stowed appearance and transactional schema 12 / rules
  v17 persistence. The owned workshop armory has four conserved item instances
  and distinct artwork across all Stand/Walk combinations. Ghidra confirms seven
  original equipment routines; the prototype census identifies missing legacy
  coverage/damage/resistance metadata for subsequent retail recovery. Equipment
  bindings now preflight before ownership changes; public appearance projection
  cannot fault after a transfer commits. Equipment actions refresh stale private
  views after movement or pause. Validation: 970 Node tests, 98 UI cases / 830
  assertions, strict TS7 checks, production builds and native equipment,
  full Workshop/Bates gameplay, NPC doors, renderer pixels, save/load,
  observer privacy and lifecycle checks pass. See
  [equipment](docs/EQUIPMENT.md).

- Added explicit original slot-zero palette fallback for reviewed sparse atlases,
  preserving requested selectors and physical palette inventories while caching
  the actual stored palette. Strict defaults, invalid-metadata rollback and
  roof/tile restrictions remain. Guarded original-correlated recovery changes
  only the weapon field on four AirElemental NPC prototypes. Installed nine
  reviewed Stand/Walk resource paths, including the required Air Walk alias,
  as 221 new private loose files with a rollback receipt; original archives and
  modder edits remain preserved. Independent verification covers 1,344 exported
  projections and all 184 Monster source identities. Native checks exercise
  sixteen inherited prototypes through Stand/Walk/restoration and palette-cache
  sharing/isolation. Validation: 944 Node tests, strict TS7 checks and production
  builds pass. Native artwork, original patrols, complete Workshop/Bates
  gameplay/checkpoints, renderer and lifecycle checks pass without runtime errors
  or failed resource requests. All 221 installed hashes match their receipt;
  three earlier strict imports retain their content identities.
  See [elemental artwork recovery](docs/ELEMENTAL_ARTWORK.md).

- Added bounded Monster ART-ID decoding and numeric atlas imports, with separate
  species/armor fields, original missing-art ordering and private same-archive
  name-table provenance. Editable visuals use canonical runtime species names;
  source aliases/case are preserved and edited imports create candidates.
  Audited all 184 original Monster NPCs to exact EOF and verified their resolved
  source identities. Reported ten absent requested palettes and twelve missing
  legacy elemental atlas paths separately. Independent pixel checks cover 512
  projections across 40 sheets; the native fixture renders selected AirElemental
  and LesserMummy imports without adding authoritative actors.
  Validation: 913 Node tests, TS7 checks and production builds pass; all 184
  normalized identities match the independent census and 174 requested
  presentations select stored data. Native Monster/trailer/Critter/palette,
  action-frame, Bates gameplay/checkpoint, startup, renderer and lifecycle checks
  pass without runtime errors or failed resource requests. Strengthened shared
  palette/direction/atlas-key assertions pass their native reruns.
  See [Monster artwork identities](docs/MONSTER_ARTWORK.md).

- Added opt-in opaque ART trailing-data preservation following the original
  executable's declared-frame loading boundary. Strict defaults and normal
  header/RLE/pixel bounds remain; imports keep exact trailer bytes separately in
  the hashed artifact inventory and preserve edited output through candidates.
  Corrected Explode's resolved gender against the original executable, retaining
  Both/NoArmor filename selection. Confirmed that absent nonhuman female artwork
  does not justify a generic Human-body repair. Added independent original pixel
  comparisons and a presentation-only native trailer witness.
  Validation: all 13,977 original ART records reconstruct byte-exact with opt-in
  preservation; all 437 tail-bearing records export into 549 sheets unchanged
  from strict-prefix pixels/metadata. 891 Node tests, TS7 checks and production
  builds pass. Native trailer/Critter/palette/action-frame, Bates gameplay and
  checkpoint, startup, renderer and lifecycle checks pass with no runtime errors
  or failed resource requests.
  See [opaque ART trailers](docs/ART_TRAILERS.md).

- Added bounded original Critter ART-ID decoding with three-bit body selectors,
  separate requested/resolved fields, filename normalization and supplied
  missing-art masks. ID-based imports emit editable visual descriptors and
  provenance; normalized gender is an explicit renderer opt-in. Guarded recovery
  correlates original PRO data and changes only the artwork race on 37 male Elf
  prototypes, preserving gameplay stats, female fallback and edited descriptors.
  Installed private loose overrides and a pixel-verified Elf Stand atlas without
  replacing original archives. Native checks witness the ordinary prototype
  manager, inherited Elf artwork and a preserved Human modder override.
  Other body/gender producer inconsistencies remain open.
  Validation: 880 Node tests, 94 UI cases / 804 assertions, TS7 checks,
  production builds and all native gameplay/checkpoint/renderer/lifecycle checks
  pass without runtime errors or failed resource requests. All 102 installed
  private files match the rollback receipt.
  See [Critter artwork identities and repair](docs/CRITTER_ARTWORK.md).

- Added deterministic, bounded indexed PNG atlas export for all original palette
  slots and stored directions, preserving frame geometry and timing. Explicit
  imports keep provenance/output hashes, preserve edited output and create
  separate comparison candidates. Sprite honors declared sparse palette IDs,
  separates palette caches and accepts loose exported atlas directories.
  Legacy resources retain slot 0 pending reimport; roof/tile palettes and Elf
  metadata remain open. Independent Pillow checks match 600 palette/frame
  combinations and 120 legacy GIF frames; native palette changes, source colors,
  missing-slot rollback, pause and teardown pass in isolated private data.
  Validation: 849 Node tests, 94 UI cases / 804 assertions, strict TS7 checks,
  production builds and all native artwork, AI, scripts, Workshop/Bates gameplay,
  checkpoint, renderer and lifecycle checks pass with no runtime errors or failed
  resource requests.
  See [palette import and rendering](docs/ART_IMPORT.md).

- Added a bounded 8-bpp ART reader retaining original header words, sparse
  palette identities, encoded payloads, signed hotspots/motion and decoded
  indices. Full local corpus checks accept 13,540 records exactly and reject
  437 unclassified trailing-data variants explicitly. Corrected the historical
  offset-8 label to bits per pixel. Added a metadata/hash inspection CLI without
  changing source assets. Named eye-candy paths now resolve the effect directory;
  Sprite consumes original converted action frames and commits replacement
  assets atomically, cancelling stale playback callbacks/completions. Palette
  atlas generation, Elf metadata repair and full effects/combat remain open.
  Validation: 827 Node tests, 94 UI cases / 804 assertions, strict TS7 checks,
  production builds and native artwork, AI, scripts, Workshop/Bates checkpoint,
  renderer and lifecycle checks pass without runtime errors or failed requests.
  See [ART decoding and presentation](docs/ART_IMPORT.md).

- Audited the five supplied original engine headers and added references for
  objects, prototypes, artwork, multiplayer and the data pipeline. A restricted
  TS7 utility resolves all 40 enums / 1,958 members and records macros, aliases,
  gaps, sentinels and provenance; a separate C compiler checks the enum values.
  Original/converted comparisons cover 1,423 prototype identities, reviewed
  full object records and ART samples. Documented palette/action-frame/race
  metadata and effect-path defects, legacy sparse-array and ownership/script
  data loss, and remaining coverage. This is an audit delivery; gameplay and converted assets
  are unchanged. Validation: 201 focused tests, strict TS7 checks and independent
  C assertions for 1,958 enum members / 120 numeric macros pass.
  See [original formats](docs/re/ORIGINAL_FORMATS.md).

- Added an explicit original-waypoint adapter for the two reviewed Bates guards.
  It derives routes, original initial index and matching standpoints from loaded
  NPC data without editing assets. Executable-backed radius-three Chebyshev
  arrival and single index advancement preserve duplicate points; a bounded
  multi-goal path search supports blocked exact goal tiles. Heartbeat permissions
  and house-purchase Off/removal remain authoritative. Rules v16 changes content
  identity; schema 11 / AI state 4 / protocol 3 remain unchanged. Full calendars,
  sleep, hostility, combat and original movement-speed parity remain unfinished.
  Validation: the 785-test Node regression run, 94 UI cases / 804 assertions,
  strict TS7 and production builds pass. Final checkpoint validation adds a
  ninth focused waypoint case. Native original/owned patrol, door, perception,
  companion, scripting, Workshop/Bates, desktop lifecycle and renderer checks
  pass with zero application errors or failed requests.
  See [original patrols](docs/AI.md#reviewed-original-waypoint-patrols).

- Added bounded NPC traversal of ordinary unlocked doors, using an explicit
  original-packet D17 capability and shared server actions. Unlock then Use
  execute with NPC triggerer/extra identities in one rollback-capable script
  sequence; opening is idempotent and pending door work is saved/cancelled with
  its intent. The existing Perception sentinel adds owner-private companion
  orders and an authored packet-0 sample, growing the module to 99 files with
  the same 35 PNG sheets. An import CLI preserves edited catalogs and records
  private provenance for all 41 local original packets; original EXE branches
  were checked statically. Schema 11 / rules v15 and AI state 4 replace the
  prior perception contract; protocol 3 is unchanged. Automated tests and native Linux checks pass. Original lock bypass/party keys, agendas and combat
  remain open. Validation: 766 Node tests, 94 native UI cases / 804 assertions,
  strict TS7/production builds and native door, perception, companion, workshop,
  Bates, scripting and renderer checks pass with zero application errors and
  failed requests. The UI now reflects autonomous door changes while keeping
  original action responses; pooled NPCs clear stale packet permission.
  See [NPC doors](docs/AI.md#npc-door-traversal).

- Added the isolated owned Perception workshop with conservative tile sight,
  wall/closed-door opacity and last-seen investigation after sampled sight is
  lost. The sentinel can search and return without tracking unseen movement;
  bounded logical-clock memory, deadlines and sighting identity use checkpoint
  schema 10 / rules v14 and AI state version 3. Protocol 3 remains unchanged.
  The deterministic module contains 98 files and 35 procedural PNG sheets;
  Inventory workshop outputs remain unchanged. Original Perception, stealth,
  hostility and combat remain open.
  Validation: 735 Node tests, 93 native UI cases / 793 assertions, strict TS7
  and production builds, plus native perception, companion, patrol, workshop,
  Bates, scripting, lifecycle and renderer checks pass with zero application
  errors or failed requests.
  See [owned perception](docs/AI.md#owned-perception-and-investigation).

- Added the owned companion foundation on the existing Workshop patroller:
  owner-private Follow, Wait and Patrol commands, dynamic free spacing goals,
  immediate task/reservation cancellation and separately saved orders. Script,
  Off and dialogue gates retain orders while suspending execution. Checkpoint
  schema 9 / rules v13 and AI state version 2 replace the patrol save contract;
  protocol 3 remains unchanged. Validation: 712 Node tests, 90 native UI tests /
  773 assertions, strict TS7/production builds and native companion, workshop,
  Bates, scripting, rendering and lifecycle checks pass. Recruitment,
  Charisma/alignment, complete parties, original follower rules and combat orders
  remain open. See [companion scope](docs/AI.md#owned-companion-orders).

- Added the first authored hybrid AI slice: Utility selection with explicit
  eligibility and commitment, plus small behavior trees with saved task progress.
  A separate owned Workshop patroller supplies return-to-post, patrol and waits;
  the authority owns tile reservations, collision and cancellation. Protocol 3,
  schema 8 / rules v12 add opted-in NPC state. Fixed signed AI-packet parsing and
  0/1 portal permissions, with a private audit of all 41 original packets.
  Validation: 685 Node tests, 87 native UI tests / 755 assertions, strict TS7 and
  production builds, plus native AI/workshop/Bates, scripting and lifecycle checks.
  Original AI/combat fidelity remains open.
  See [AI integration](docs/AI.md) and [architecture research](docs/AI_RESEARCH.md).

- Added editable TypeScript SCR imports with named symbols, original entry lines,
  protected reimports and strict TS7 builds. The local archive converts 2,399
  scripts and indexes 709 dialogue files; retail-derived output remains private.
- Added transactional server scripting, scoped persistent state, original
  attachments, saved timers/RNG and a presentation-only client runtime. A verified
  Bates heartbeat and separate owned Workshop door supply the first witnesses.
  Schema 7 / rules v11 and protocol 2 replace earlier development contracts.
  Remaining original opcodes, DLG expressions, AI and campaign coverage are open.
  See [scripting](docs/SCRIPTING.md).
- Added declared typed custom-data keys, reviewed local aliases and explicit
  module/runtime disposal. The complete regression suite passes 635 Node tests
  and 87 native UI tests; original and owned native gameplay checks pass.

## 2026-10-13

- Added authoritative carrying capacity for the owned neutral-human character.
  Whole Generic/Key Take, Take All and Pickup preflight the complete stone weight;
  exact capacity succeeds and overweight batches leave all ownership intact.
  Private item/total/capacity views update after Strength purchases, transfers
  and load. Added a separate 4,000-stone Workshop ballast witness.
  Schema 6 uses rules v10 and validates saved ownership against saved Strength
  before any restore. Encumbrance bands are displayed; their movement/fatigue
  effects remain ahead. Validation: 557 Node tests, 86 UI tests / 746 assertions,
  strict TS7 checks, production build and native Workshop/Bates gameplay with
  lifecycle cleanup. See [carrying capacity](docs/WEIGHT.md).

- Completed the owned-source TypeScript 7 migration across the engine/ECS,
  renderer/physics, authority, Ember UI, Electron host, asset converter, authored
  GUI definitions, research tools, launch/build scripts and tests. Production
  configurations use strict native compiler checks; deliberately malformed test
  fixtures use separate configurations and consume emitted engine declarations.
  A source inventory check rejects authored JavaScript and unchecked TypeScript
  suppressions while retaining upstream PSON, generated FlatBuffers and build
  compatibility output.
- Added checked `.cts` configuration sources and an `.mts` Ember build entry,
  generated conventional config files, compiled GUI `.cjs` output and native
  Node 24 launchers. Preserved protocol 1, checkpoint schema 6 / rules v9 and
  authored GUI data. Clarified [dormant adapter contracts](docs/LEGACY_ADAPTERS.md)
  and corrected latent GUI/socket helpers without claiming playable legacy
  multiplayer, Realm, Google services or modal-window support.
- Corrected pooled component ownership/initialization and custom primitive
  serialization offsets. Preserved adversarial shared-prototype door coverage.
  Fixed authored root GUI registration, method payload forwarding and TypeScript
  UI test discovery; embedded renderer scripts now have JavaScript syntax checks.
  The completed migration passes strict checks, production build, 526 full-suite
  Node tests plus seven new syntax tests, 83 UI tests / 726 assertions, renderer
  pixels and native Workshop/Bates gameplay with server lifecycle checks.
- Initially switched to stable TypeScript 7.0.2 with strict engine, UI and desktop compiler
  configurations, CI checking and native Electron host compilation. Migrated
  the active game UI/runtime, character/dialogue sessions, neutral formulas,
  movement/grid, checkpoint storage and content identity to checked TypeScript.
  Removed Flow annotations/configuration and repeated build/test transforms;
  remaining owned JavaScript was migrated in the subsequent step above.
  That initial migration passed strict checks, production build, all 506 Node / 82 UI tests, renderer pixel
  checks and native Workshop/Bates gameplay with server lifecycle checks passed.

- Committed and pushed the previously validated local-authority foundation as
  [`11aa4cb`](https://github.com/dev-zetta/OpenArcanum/commit/11aa4cb84ee8a979fd12ca9f34911c898eab2639).
  Publication review confirmed owned Workshop binaries and excluded retail
  inputs, reference captures, credentials and build output.
- Added permanent purchases for the eight owned neutral-human base attributes:
  one point per increment, capped at 20. The server checks current revision,
  budget, actor permissions and idle/unpaused state, then commits the attribute
  and debit atomically. Private ACK conservation checks and one-time recovery
  reads prevent optimistic or duplicated purchases.
- Added ten private derived previews with reviewed rounding, extraordinary
  values and clamps. These values are separate from incomplete legacy stats;
  combat, movement speed, weight enforcement, effects and follower behavior
  remain unfinished. Refunds, respec and other point purchases remain absent.
- Added progression definition version 2 and checkpoint schema 6 / rules v9.
  Ordered quest/purchase events preserve the moment of bank overflow, validate
  every point debit and match the completed quest set. Save/load restores the
  corresponding purchase/reward timeline and recomputes previews. Expanded the
  owned fixture and [attribute documentation](docs/ATTRIBUTES.md).
- Passed 506 Node tests, 82 UI tests with 712 assertions and production build.
  Native Workshop input spent the five starting points, restored an earlier
  purchase checkpoint, earned and spent the quest point, rejected an unfunded
  purchase, and displayed the reviewed derived values. The full scenario took
  about 102 seconds before lifecycle checks. Private observer boundaries and
  unchanged legacy stats were verified. Bates rendering, movement, doors,
  containers, pause, checkpoints and lifecycle passed; both game reports captured
  no application errors or failed requests. Existing build/desktop warnings remain.
- Added authoritative owned-character XP, level and banked Character Points.
  The Workshop actor explicitly starts at 0 XP, level 1 and 5 points; completing
  **A closer look** now grants 2,100 XP, reaches level 2 and banks a sixth point.
  Quest completion and progression share one atomic transaction. Replays, racing
  replies, declining and merely accepting do not duplicate the award.
- Added private Character reads and UI values, including the next total XP
  threshold. Conversation and journal ACKs carry the same private progression
  view. Paused idle reads preserve active dialogue; observers receive no XP,
  level or point balances. Uncertain replies reread state without retrying.
- Added checkpoint schema 5 / rules v8 for consistent quest/progression state
  alongside supported ownership and poses. Save validation reconstructs XP from
  completed authored rewards and rejects fabricated balances; earlier-timeline
  load and fresh-host restore retain the corresponding reward state. Original
  actors remain unsupported without explicit opt-in, and legacy stats stay intact.
- Added reviewed numeric XP thresholds through level 50, one point per gained
  level plus an extra every fifth level, and the source-defined 56-point bank
  cap. XP saturation at 1,300,000 is an explicit development policy pending
  reference verification of the original cap edge. Character Point spending,
  derived statistics and complete original rewards remain unfinished.
- Extended the deterministic owned module to 89 files and added
  [progression evidence](docs/PROGRESSION.md), updating the pitch, roadmap and
  player/development instructions.
- Passed 465 Node tests, 76 UI tests with 665 assertions and production build.
  Native Workshop input verified private balances, exactly-once completion,
  active/completed reward checkpoints, earlier-timeline replay and terminal
  reopening without extra XP. The full Workshop scenario took about 102 seconds
  before lifecycle checks. Bates rendering, movement, doors, containers, pause,
  checkpoint and lifecycle checks passed; reports captured no application errors
  or failed requests. Existing build and desktop/driver warnings remain.

## 2026-10-12

- Added the owned **Workshop guide** and **A closer look** quest. Talk approaches
  the NPC, then privately offers server-selected replies. Acceptance records an
  active quest; showing the currently held Workshop pebble completes it without
  consuming the item or granting rewards. Declining leaves the journal empty,
  and a completed conversation cannot repeat the transition.
- Added connection-bound conversation turns, fresh-revision replies, current
  inventory-condition checks and a private journal. Movement, pause, checkpoints
  and other world actions invalidate old replies. The client clears stale
  choices and rereads the journal once after an uncertain reply without retrying
  it. Observers receive NPC descriptors and generic completion summaries.
- Added checkpoint schema 4 / rules v7 for the complete authored quest-state
  set, restored atomically with position, doors and supported ownership. Transient
  dialogue pages are reopened after load. The bounded authored rules file is
  part of simulation identity; original DLG scripts, stat checks, rewards,
  quest timestamps and party dialogue remain unfinished.
- Extended the owned module to 88 deterministic data files with a stationary
  ochre-clothed guide, eight directions of generated Stand artwork and declarative
  conversation data. Added native Conversation and Journal sections in one
  scrollable interaction stack, plus [dialogue evidence](docs/DIALOGUE_QUESTS.md)
  and updated pitch, roadmap and development instructions.
- Passed 422 Node tests, 70 UI tests with 614 assertions, and production builds.
  Native Workshop input verified acceptance, held-item reply filtering,
  nonconsuming completion, active/completed checkpoint restores, terminal
  reopening, guide-artwork clicks and expanded journal text. The full scenario
  took about 102 seconds before lifecycle checks. The separate Bates rendering,
  movement, door, container, checkpoint and pause regression passed. Reports
  captured no application errors or failed requests. Initial malformed-ground
  fixtures were isolated from unrelated dialogue rules before the passing rerun.
- Added the first authored whole-Generic ground pickup/drop loop. The new
  **Workshop pebble** has procedural artwork at `(4, 7)` and an explicit reviewed
  opt-in. Ground Use chooses the approach; a separate fresh-revision Pickup
  transfers ownership. Drop names only the held item and lets the server choose
  the actor tile. The existing token, keepsake and key retain their prior rules.
- Added public loose-item descriptors and private Drop capabilities. Pickup
  removes the held item's ID/name from public floor and completion state in the
  same commit. Client conservation checks, ownership epochs and timeout rereads
  prevent optimistic or duplicate inventory; stale artwork loading cannot revive
  a picked-up item. Native artwork clicks and the Ground items panel share the
  same server commands.
- Added schema 3 / ownership rules v6 checkpoints for reciprocal parent links
  and validated ground coordinates. Placement, tile registration, actor, doors
  and ownership restore atomically. Source flags and item UI locations stay
  immutable authored metadata; runtime ground state drives visibility. Portal
  tiles and another loose item on the same tile reject placement. Original
  scripts, junk piles, decay, stack/Key ground rules, weight and grid packing
  remain unfinished. Development saves remain disposable.
- Extended the deterministic owned workshop to 68 data files, including the
  pebble prototype/instance and its PNG atlas. Added ground behavior/evidence
  documentation alongside the current pitch and roadmap.
- Passed 382 Node tests, 64 UI tests with 542 assertions and production build.
  The visible workshop passed native panel Pickup/Drop, artwork-click approach
  and pickup, native container Put/Take preserving Drop capability, held/floor
  checkpoint restoration, all prior token/key/container/door loops and host
  lifecycle. The separate Bates rendering/movement/door/container/checkpoint/
  pause/lifecycle regression passed. Final reports captured no application
  errors or failed requests, recorded authority children were reaped, and all
  68 generated owned files remained unchanged after gameplay.
- Added matching-key access to explicitly reviewed locked containers. The host
  checks possession before approach, at arrival, inspection and each whole-item
  transfer, including commit preflight. Access preserves `Locked` and the key;
  putting the key away immediately revokes further access. Original Bates locks
  remain unchanged because converted script attachments are incomplete.
- Extended the immutable ownership universe through an initial attainable-key
  chain. Reviewed locked containers can supply later keys, while self-locked
  keys and inaccessible cycles cannot bootstrap access or forged saved ownership.
  Current possession guards actions separately from saved-state validation:
  even putting the matching key inside its locked crate remains a valid save,
  although another matching key is then needed to access it. Schema 2 checkpoints
  now require current ownership rules v5; older saves remain disposable.
- Added a third owned workshop crate at `(6, 8)` holding the named **Workshop
  keepsake**, accessible with the existing standalone key. All 63 data files,
  including updated catalogs and manifest, are generated deterministically.
  Locked-container UI controls use the existing private server actions; clients
  supply no key numbers or possession decisions.
- Passed 349 Node tests, 60 UI tests with 496 assertions and production build.
  Core/socket coverage includes key chains, inaccessible cycles, arrival/commit
  rechecks, atomic failure and save/restart after putting the key inside the
  locked crate. The visible workshop passed native locked-crate Inspect, Take,
  Put and Take All, keepsake checkpoint restoration, key-away rejection, its
  existing token/door loops and host lifecycle. An observer matched public actor,
  door and container state without receiving private contents or key metadata.
  The original-data Bates movement/door/container/checkpoint/pause/lifecycle
  regression also passed. Reports captured no application errors or failed
  requests; recorded authority children were reaped and all 63 owned files stayed
  byte-for-byte generated.
- Added whole standalone-Key Take/Put/Take All through the authoritative
  ownership transaction, alongside Generic items. Key metadata and component
  identity are immutable; actors with keyrings remain unsupported to avoid
  inventing original ring merging. Mixed supported batches retain identity,
  counts and lowest-free placement, while unsupported contents reject atomically.
- Added target-only matching-key door access. The host checks actual ownership
  before approach and at arrival, follows zero/master/equality matching, preserves
  the key and leaves `Locked` unchanged. An open supported door can close after
  the key is put away; reopening requires possession again. Key access needs an
  explicit reviewed `Portal.keyUseSupported` declaration because the historical
  converter discarded script references. Original Bates locks and unknown actor
  inventory remain intact; container keys, rings, sharing and lock picking are
  unfinished.
- Extended the owned workshop with a separate key crate and matching locked
  door, retaining its initial empty actor and original token loop. All 60 data
  files are generated deterministically. Current schema 2 / ownership rules v4
  restore key-opened door poses after the key is put away, using the attainable
  immutable key universe. Removed older-rule hash and compatibility branches;
  development saves are disposable and only current rules are supported.
- Passed 329 Node tests, 59 UI tests with 480 assertions and production build.
  Core and socket scenarios cover matching/master/wrong/missing keys, immutable
  metadata, arrival rechecks, races, unsupported keyring/script behavior, pose
  rollback and fresh-host saves after putting the key away. The visible workshop
  passed native key inspection/Take/door Use/Put, traversal, no-key closing,
  rejected reopening and restoration of an open locked door with its key back in
  the crate. Its original token loop and host lifecycle also passed, with no
  captured application errors or failed requests. The separate original-data
  Bates movement/door/container/checkpoint/pause/lifecycle regression passed;
  all 60 generated owned assets remained unchanged after gameplay.
- Added private item names from converted system description IDs, following the
  original known/unknown identification gate. Missing unknown descriptions never
  reveal the known name. Bounded, immutable per-host catalogs support array and
  ordinal-object converter shapes, reject ambiguous/malformed entries and keep
  type fallbacks. Keys, module-specific names and complete examination remain
  unfinished. Names decorate only private replies after ownership validation;
  public snapshots, ownership signatures and the ledger contain no catalog text.
- Authored **Workshop token** through explicit prototype naming fields and an
  owned description table; the deterministic example now has 56 data files.
  Added fields change the earlier unnamed workshop's development fingerprint,
  so old workshop checkpoints may reject while retaining their files. Text-only
  catalog edits preserve otherwise compatible saves after host restart; schema 2
  and ownership rules v3 remain unchanged.
- Passed 295 Node tests, 56 UI tests with 447 assertions and production build.
  Original prototype/MOB evidence supports the naming gate; tests cover unknown
  and missing fields, ambiguous text, private labels, escaped UI text and
  text-only save compatibility. The visible owned workshop verified the named
  token across native inspection, Take/Put/Take All and ownership restoration,
  with no captured application errors or failed requests and clean host lifecycle.
  The separate Bates movement/door/container/checkpoint/pause/lifecycle regression
  also passed; all 56 generated owned assets remained unchanged after gameplay.
- Added atomic server-owned Take All for nonempty containers whose complete
  contents satisfy the existing whole-Generic transfer rule. The host selects
  items in sparse slot order and fills the actor's lowest unused slots. Any
  unsupported item, insufficient bounded inventory space or failed write leaves
  all items with their prior owners. Private replies include the ordered batch;
  observers receive one completion revision without item IDs or contents.
  Native UI uses the shared transfer guard and validates full item conservation
  before updating either owner view. Checkpoint schema 2 and ownership rules v3
  remain unchanged because the resulting ownership is reachable by single Takes.
- Verified Take All against multi-item fixtures, mixed-item atomic rejection,
  failed second-parent writes, concurrent single/batch requests and fresh-host
  save restoration. Passed 284 Node tests, 55 UI tests with 436 assertions and
  production build. The visible owned workshop passed native Take All, empty
  rejection, saved-state restoration and lifecycle checks with no captured
  application errors or failed requests. The original-data Bates scene passed
  movement, doors, read-only containers, checkpoints, pause and lifecycle again.
  Original corpse/equipment/stack/weight rules remain unfinished.
- Added server-owned whole Generic-item Put into verified accessible containers,
  including another container and items initially owned by the known actor.
  The token can be taken, put and taken again with the same identity; both
  directions allocate the lowest unused destination slot and preserve item UI
  placement. Private actor rows expose Put only for the freshly inspected
  selected container; shared transfer validation rejects duplicate, stale,
  unauthorized, locked, paused or conflicting intentions without optimistic UI
  ownership changes.
- Extended checkpoint rules to preserve legitimate inventory holes after Put.
  Document schema remains version 2; new rules use ownership-v3. Safe saves from
  ownership-v2 load only after old content identity and Take-only transition/slot
  validation, without automatic disk rewrite. Version-1 saves remain incompatible.
- Verified native Take/Put/re-take, duplicate rejection and restoration of a
  saved Put state in the asset-free workshop. Socket tests cover competing Put
  requests and a fresh host restoring an actor inventory with a legitimate gap.
  Validation passed 266 Node tests, 50 UI tests with 381 assertions and
  production build; older-rule compatibility also passed an independent raw
  content hash check.
  The visible Bates movement/door/container/checkpoint/pause/lifecycle regression
  passed. Both game reports captured zero application errors or failed asset
  requests and reaped all recorded authority children; bundled assets stayed
  byte-for-byte unchanged.
- Added server-owned whole Generic-item Take and a private actor inventory panel.
  Fresh inspection revisions, explicit actor ownership, locks/range and replay
  checks guard each transfer. Reciprocal owner lists/counts and the item parent
  change together without editing prototype arrays or item UI placement.
  Delayed/indeterminate acknowledgements cannot optimistically create items;
  the client re-reads ownership instead of retrying mutations.
- Added checkpoint version 2 with complete verified ownership, strict item/owner
  universe validation and atomic position/door/ownership restoration. Known
  content identity and supported transitions constrain loads; original unknown
  actor metadata and locks remain intact. Version-1 saves report incompatibility.
  Equipment, stacks, weight, dropping, barter, keys and full campaign saves
  remain unfinished.
- Verified native Take, duplicate rejection, private inventory and restoration
  of the same token to either owner in the asset-free workshop; a new host also
  restores taken-item ownership. The visible Bates rendering, door, container,
  pause, checkpoint and lifecycle regression passed. Validation passed 248 Node
  tests, 45 UI tests with 322 assertions and production build. Both game runs
  captured zero application errors/failed requests and reaped recorded hosts.
- Added a bundled owned inventory workshop that runs without retail assets:
  an animated actor, 120 floor tiles, a door and an accessible container holding
  one uniquely identified item. Deterministic source generates its JSON, PNG
  artwork, ZIP catalogs and manifest. Explicit map spawning, stable actor source
  identity, PNG sprite metadata and a retail-GUI bypass support this module.
  Launch with `npm run start:workshop`; item transfer remains unfinished.
- Verified workshop private nonempty inspection, observer privacy, native
  movement/Inspect/Pause input, door traversal, paused checkpoint restoration and
  stop/reload/restart lifecycle with a nonexistent retail-data path. The Bates
  regression also passed. Validation passed 218 Node tests, 38 UI tests with
  269 assertions and production build; both visible game runs captured no
  application errors or failed requests and reaped every recorded host PID.
  Module checkpoints remain outside the example, in ignored local storage.
- Added server-controlled local pause/resume with an explicit host capability.
  Mid-tile movement, pending approaches and client world animation freeze while
  the interface remains responsive; resume excludes paused wall time and
  preserves the original movement command. Idle paused checkpoints work, and
  fresh hosts begin running. Multiplayer pause rules remain unfinished.
- Verified native Pause/Resume in the real Bates scene: fractional position,
  animation and host progress remained frozen while rendering continued;
  observers matched and idle paused save/load succeeded. Validation passed
  206 Node tests, 32 UI tests with 196 assertions, production build and visible
  scene/session lifecycle checks, with no captured application errors or failed
  asset requests and every recorded host PID reaped. Added timeout and
  superseded-state recovery for delayed pause confirmation.
- Added strict local recovery of original MOB/prototype inventory ownership,
  producing instance-only owner lists and item parents with reciprocal checks,
  preserved sparse indices and ignored provenance manifests. Original item UI
  locations and quantities remain independent and unchanged.
- Added server-controlled container approach and read-only inspection. Contents
  arrive through a separate private owner acknowledgement and are excluded from
  public snapshots. Locked/unsupported/malformed targets reject explicitly;
  native map clicks and a Containers panel use the same authority path.
  Transfer, keys, lock picking, equipment and item persistence remain unfinished.
- Validated and installed local ownership overlays for 53 original MOBs and
  19 prototypes. The visible Bates run inspected an authentic empty dresser,
  preserved the locked chest, verified private contents against an observer and
  exercised native Inspect input. Validation passed 189 Node tests, 26 UI tests
  with 150 assertions, production build and visible scene/session lifecycle
  checks, with no captured application errors or failed asset requests and all
  recorded host PIDs reaped. Retail data and test evidence remain ignored.
- Added owner-only local checkpoint save/load for the controlled actor's position
  and managed door states. A versioned document binds the slot to loaded content
  and rules; validation completes before world state changes. Temporary-file
  writes and atomic replacement preserve the prior slot on precommit failure.
- Connected **Save checkpoint** and **Load checkpoint** controls to server
  intentions with busy/completion status and recoverable errors. Reload applies
  actor occupancy, collision and artwork through authoritative snapshots. This
  is one manual local slot; campaign, item, NPC, quest, RNG and world-time state
  are not saved, and fresh hosts do not automatically resume it.
- Verified position/door save, modification and restore in the real Bates scene
  with matching observer state, original texture/collision restoration and
  native **Save checkpoint** input. Final validation passed 140 Node tests,
  22 UI tests with 117 assertions, production build, startup/WebGL checks and
  visible scene/session lifecycle checks. No captured application errors or
  failed resource requests occurred; all recorded host PIDs were reaped.
- Recorded a read-only inventory ownership investigation: all 53 original Bates
  MOB records parse exactly, all 32 item parents resolve, and 13 container
  memberships reciprocate. The old converter omitted both directions. No
  proprietary records were added. Recovery tooling was added in the subsequent
  inspection slice described above; looting remains pending.
- Added server-owned approach/use for supported converted doors, identified by
  exact source-entry paths. The host revalidates targets, applies lock policy,
  rejects closing an occupied doorway, and replicates door state and collision.
- Connected native door clicks and a status/selection panel to the same use
  command. The renderer pins the committed original closed/open frame; transition
  animation, keys, lock picking and scripts remain pending. Read-only containers
  were added in the subsequent inspection slice described above.
- Preserved nested instance-only fields and explicit zero values when overlaying
  converted records onto prototypes, including initial door frames. Managed door
  collision now follows committed open/closed state even when a converted open
  door inherited `NoBlock`, without modifying the original flags.
- Verified a real Bates door through native opaque-art input, server-chosen
  approach, owner/observer state, open/closed texture frames, traversal and
  occupied-close rejection, then restored the scene. Combined validation passed
  115 Node tests, 18 UI tests with 87 assertions, the WebGL fixture and the visible
  scene/session lifecycle run, with no captured runtime errors or failed requests.
- Added the first local authoritative movement foundation. Desktop startup owns
  a headless Node child on an ephemeral loopback port, with private owner and
  observer tokens and a versioned command/snapshot protocol.
- Loaded collision and prototypes independently on the host; validated command
  shape, actor ownership, destinations, paths, busy state and replayed IDs.
  Movement uses a fixed one-second-per-tile server clock; the client interpolates
  snapshots for presentation. Original speed rules and world time remain pending.
- Added a standalone headless build/CLI, authenticated observer protocol checks
  and local child-process lifecycle tests. This checkpoint controls one actor;
  complete campaign persistence, combat, inventory, dialogue and campaign co-op remain unfinished.
- Verified server movement while rendering is paused, matching observer state,
  native floor input and real desktop reload with overlapping session requests.
  Session leases prevent abandoned starts and stale cleanup from affecting a new
  host. Validation passed 94 Node tests and 14 UI tests with 64 assertions.
- Added desktop session leases and startup-generation cancellation so abandoned
  reload/close requests cannot restart a host and stale component cleanup cannot
  stop its replacement. Added an optional real session/reload smoke mode.
- Added a local reference-game oracle with fingerprinted working copies, isolated
  Wine/Xvfb execution, input/capture evidence, matched image comparisons and
  Ghidra analysis/decompilation. Tool binaries and generated evidence stay private.
- Added a crop-aware PDF manual converter with physical-page anchors, searchable
  HTML/Markdown, shortcut tables and facsimiles for artwork and raster tables.
- Defined the renewed game pitch and 47-family feature roadmap: authoritative
  local-server singleplayer, campaign co-op, versioned mods, multiplatform clients
  and later measured persistent-world hosting. These are targets, not completed modes.
- Aligned legacy floor art and terrain blocking with object coordinates. The
  converter reverses entity X/Y but keeps original tile rows; loading now
  normalizes tile grids, sector paths and rectangular map dimensions together.
- Kept per-sector locations, sprites and occupants separate from cached asset
  JSON, preventing reloads from modifying another map instance's state.
- Removed forced wall/door transparency, honored converted object opacity and
  restored typed black ground artwork. Corrected the floor hotspot alignment
  and changed the canvas void background to black.
- Corrected object depth units and made equal-depth insertion independent of
  asynchronous atlas load order, with same-tile walls drawn before doors. Added
  asymmetric map, cache isolation, concurrent loading, opacity and actual WebGL
  pixel regressions.
- Enabled click-to-walk on rug Facades as well as ordinary floor tiles; verified
  native mouse movement and all 2,983 typed ground records in the local scene.
- Added validated SEC roof/light recovery into separate local overlays, retaining
  source archive hashes and the original constant ambient scheme provenance.
- Restored 72 Bates roof pieces with original hotspots, mirrored pieces,
  connected interior hiding, covered-art occlusion and transparent mouse hits.
- Added four original static light masks with ambient multiplication, camera
  alignment and resize handling. Original `DontLight` and blend effects retain
  their brightness and depth order; roof edge fading, light animation, shadows
  and original wall vertex gradients remain unfinished.
- Corrected characters, props and doors to use one light color sampled at their
  original ground position, instead of projecting floor illumination up their
  artwork. Samples follow movement, retain portal-side offsets and use original
  integer color multiplication. Ordinary objects now use cached sprite tints;
  walls retain the current filter approximation and fire effects stay unlit.

## 2026-10-11

- Resumed active development of the Electron/JavaScript OpenArcanum project.
- Published a source-only monorepo with the three preserved project histories;
  normalized author and committer identities to the maintainer's current Git
  configuration while preserving dates and contributor acknowledgement.
- Recovered the latest legacy working-tree source beyond the December 2019 commit.
  Its original development dates are unknown; this entry records its import.
- Applied GPL-3.0-or-later to project-authored source, corrected converter license
  metadata, retained upstream notices and documented contributor credits.
- Replaced the template README with implementation status, recovery instructions,
  historical articles, archived fundraising links and six video demonstrations.
- Removed game assets, application bundles, local dependency directories and the
  old OAuth credential from the entire published history.
- Replaced workstation-specific application paths with project-relative
  configuration and an optional data-directory environment override. Optional
  OAuth credentials now come from the environment. Removed unused local physics
  dependency references and the extracted-item inventory demonstration.
- Replaced the stale legacy lockfile with a current npm-workspace dependency lock.
- Migrated to Electron 44.7, Ember / Ember CLI 7.3, PixiJS 8.22, Viewport 6,
  Socket.IO 4 and Vite 8.3. Removed retired Electron compilation, native fibers,
  Git-branch packages and obsolete UI addons; retained Babel 7 for upstream
  Ember build-plugin compatibility.
- Added build-time Flow compilation, a direct Electron launcher, contained local
  asset protocols, portable preload configuration and an explicit missing-data
  screen. Migrated Ember templates, local GUI data loading and Pixi texture,
  viewport and shader APIs.
- Added engine, converter, protocol, UI and actual WebGL rendering regression
  checks, plus a current Node 24 build workflow. The synthetic renderer check
  verifies atlas and filtered sprite pixels without original game assets.
- Updated connection rejection handling for Socket.IO 4 and covered rejected
  handshakes with a packet-level regression test. Configured the CI runner's
  Electron user-namespace permissions without disabling Chromium's sandbox.
- Added an explicit SwiftShader mode for synthetic rendering checks on headless
  runners while retaining the default GPU rendering check for local development.
- Restored an explicit offline Bates Mansion Lev 2 scene with awaited sector,
  prototype, texture and controlled-actor loading; bypassed the unfinished server.
  Fixed sector archive coordinate ordering, duplicate source-ID preservation,
  prototype component identity and inventory-only art handling.
- Added animated click-to-walk movement with tile, wall and void rejection,
  occupancy updates and safe Walk-to-Stand atlas changes. Original gameplay rules
  and campaign systems remain unfinished.
- Gave offline simulation its own elapsed-frame timing, excluding startup time
  and retaining delayed movement updates; guarded movement preparation against
  stopped clients and kept the network scheduler separate.
- Unified the viewport and renderer's Pixi module instance so native pointer
  hit testing works; paused sprite updates during asynchronous animation changes
  to prevent the previous Walk frame leaking into a single-frame Stand atlas.
- Repaired legacy GUI callback binding, nested widget IDs, dynamic child creation,
  stylesheet loading and slot-only inventory drag initialization. Startup and
  later runtime failures now surface with their original error details.
- Added a local real-data scene smoke check with movement, native mouse input,
  delayed-error monitoring and optional private diagnostics. Kept converted game
  assets, reports and screenshots under the ignored local-data directory.
- Made the UI test command build its engine prerequisite so the real runtime
  integration tests work in a fresh source checkout without cached build output.
- Removed a subsequently discovered commented login block from affected published
  history, retaining a private backup and updating canonical history links.
- Documented known implementation gaps and the first offline playable checkpoint.
  A successful development build does not establish a playable game release.

## 2019-12-06

- **Electron / AGate:** Reworked AI evaluators and actions and client controls and startup; revised entities, world and render updates and exported distribution files. ([`594b8771`](https://github.com/dev-zetta/OpenArcanum/commit/594b8771665f2f2d6dafa89d8a65b8e3cd8fe761))

## 2019-07-12

- **Electron / AGate:** Revised server join and request handling and client command evaluation; reorganized render filters and shaders and entity-manager startup. ([`bbc10cf4`](https://github.com/dev-zetta/OpenArcanum/commit/bbc10cf490301cc0d4ce1b0e683a96a3ae32b90c))

## 2019-07-03

- **Electron / AGate:** Revised frame synchronization, movement and waypoints, entity updates, serialization and sprite and scene rendering. ([`ffb09bbe`](https://github.com/dev-zetta/OpenArcanum/commit/ffb09bbe9c45de116dbdf6591a392739b595f832))

## 2019-06-28

- **Electron / AGate:** Reworked entity management around components, pools, events and messaging. ([`d30b5494`](https://github.com/dev-zetta/OpenArcanum/commit/d30b54943adcbcdc11ff81a013fe10adff9f11da))

## 2019-06-23

- **Electron / AGate:** Introduced PIXI integration and revised Lance-derived client, server and network code. ([`1a7f5182`](https://github.com/dev-zetta/OpenArcanum/commit/1a7f5182b8852c157ec4a4ef2e40f5b8c330a754))

## 2019-06-14

- **Electron / AGate:** Integrated Lance networking and reorganized rendering and keyboard-control infrastructure. ([`232170ab`](https://github.com/dev-zetta/OpenArcanum/commit/232170ab5ee5cc31e8368cd6f3e793613339f571))

## 2019-06-12

- **Electron / AGate:** Reworked entity and component organization, IDs, player-selection logic and sector caching; revised client and server startup. ([`29b9d3b2`](https://github.com/dev-zetta/OpenArcanum/commit/29b9d3b2fbf621c3fecda85730136edbd34b0b1f))

## 2019-06-02

- **Electron / AGate:** Moved AGate into the @openarcanum/agate package, added Flow configuration and reorganized engine, components, prototypes and rendering code. ([`bccc3392`](https://github.com/dev-zetta/OpenArcanum/commit/bccc3392adfa2bfc1b3b550cc1eada4fd1dc65fd))

## 2018-11-26

- **Electron / AGate:** Added Realm database and model integration and entity-backed inventory examples; revised GUI, renderer and asset interfaces. ([`561b0349`](https://github.com/dev-zetta/OpenArcanum/commit/561b03499132a3d5a33227cd29601f1e387b3d07))
- **Asset database (historical data work; payload excluded):** Continued rule-table and schema cleanup, including factions, level names, item-effect descriptions and module MES tables. Historical converted-data work is excluded from public source publication. ([`5d8a8233`](https://github.com/dev-zetta/OpenArcanum/commit/5d8a8233990b515d7214a9368c6debe65674de3f), [`23729a04`](https://github.com/dev-zetta/OpenArcanum/commit/23729a04c886bf11271b615a227448519232229c))

## 2018-11-25

- **Asset database (historical data work; payload excluded):** Prepared schematic data and descriptions; reorganized rule-table names and added skill and spell tables. Historical converted-data work is excluded from public source publication. ([`5a484a00`](https://github.com/dev-zetta/OpenArcanum/commit/5a484a00a5b1f0add20167ae875024b2c1862ef3), [`25bb71f3`](https://github.com/dev-zetta/OpenArcanum/commit/25bb71f33e5f09e1e2064d568eabeb8d3c521753), [`103299de`](https://github.com/dev-zetta/OpenArcanum/commit/103299deae222e73c6cf23365b1e4ee1b2cfb2f5), [`dacf3482`](https://github.com/dev-zetta/OpenArcanum/commit/dacf34828f188010fb86d6701d3e72665e4fedca))

## 2018-11-24

- **Asset converter:** Added Windows-codepage decoding during reads. ([`26d6a42d`](https://github.com/dev-zetta/OpenArcanum/commit/26d6a42dc9475debe402a10ca5a7ffc9d32652d4))

## 2018-11-21

- **Asset database (historical data work; payload excluded):** Imported converted MES JSON, eight MP4 movies and interface graphics; renamed movie files. These historical game-derived data imports are excluded from public source publication. ([`6eecda2b`](https://github.com/dev-zetta/OpenArcanum/commit/6eecda2ba975e8ff0727b93c95b7ea96935bed3e), [`25a93084`](https://github.com/dev-zetta/OpenArcanum/commit/25a93084ee92be319ddf8cb33fa72531a71d8cce), [`c25befcb`](https://github.com/dev-zetta/OpenArcanum/commit/c25befcbdbada63681881e8f2bb8181341ec7d19), [`d378c47e`](https://github.com/dev-zetta/OpenArcanum/commit/d378c47e80866dd0c69598a889d2c65206ff3598))
- **Asset converter:** Enabled formatted JSON output. ([`00c14a66`](https://github.com/dev-zetta/OpenArcanum/commit/00c14a6613d719fb114bd83844c3300edcc64638))

## 2018-11-19

- **Asset converter:** Adjusted commit hooks and parser structure; added AI-parameter conversion. ([`893f3faf`](https://github.com/dev-zetta/OpenArcanum/commit/893f3faf9007e88c6c1599420c79347edc61b97e), [`b8001e93`](https://github.com/dev-zetta/OpenArcanum/commit/b8001e937dad2f7505be5f9f20c8e4a3757ceb3a), [`1a83136d`](https://github.com/dev-zetta/OpenArcanum/commit/1a83136d2cd473e2580cfb210d4f7183069f9cae), [`16c7f580`](https://github.com/dev-zetta/OpenArcanum/commit/16c7f5807d0fbab3b40a9a8141b91d656f6ea00f))

## 2018-11-18

- **Asset converter:** Added and refined newspaper, general-dialogue and anti-teleport data conversion; reorganized source resources and resolved paths; integrated branches and updated documentation and licensing. This day includes branch-only historical commits and a source-resource cherry-pick. ([`977d7137`](https://github.com/dev-zetta/OpenArcanum/commit/977d71370197e87a3a38d9c4c98e083a94b68125), [`43868171`](https://github.com/dev-zetta/OpenArcanum/commit/438681718417efa6b0b94976ff41c702e2a099e2), [`7e760f58`](https://github.com/dev-zetta/OpenArcanum/commit/7e760f58d6b951d529948c42212522923ef4210e), [`027c4f1e`](https://github.com/dev-zetta/OpenArcanum/commit/027c4f1ed196f43594ea659b346247ddc03a792e), [`e91039c1`](https://github.com/dev-zetta/OpenArcanum/commit/e91039c1e99a9de81a40029bb550bfafe7887387), [`43176c66`](https://github.com/dev-zetta/OpenArcanum/commit/43176c6606698f8dabf6192fb3a1f5d88bde47dd), [`d62865a1`](https://github.com/dev-zetta/OpenArcanum/commit/d62865a1e3dbbc92f73a5bf231a53b9ed019d05c), [`673bfda5`](https://github.com/dev-zetta/OpenArcanum/commit/673bfda565c79d4d5f7892143faa39514d396a03), [`ff9c9d67`](https://github.com/dev-zetta/OpenArcanum/commit/ff9c9d67e979fe1151eeab4527d887799b7e1211), [`8684ad4a`](https://github.com/dev-zetta/OpenArcanum/commit/8684ad4a314b998d57fa59026b9d09400e3fe233), [`18ac608a`](https://github.com/dev-zetta/OpenArcanum/commit/18ac608a407c993487486e77af9e9c2262ab57a2), [`19329a27`](https://github.com/dev-zetta/OpenArcanum/commit/19329a2797c832388e053d38fd36ef6dd9a5ac6f), [`d5bdc5b0`](https://github.com/dev-zetta/OpenArcanum/commit/d5bdc5b0912fa30917c8bfed354e56f51f3094d3), [`250ef30b`](https://github.com/dev-zetta/OpenArcanum/commit/250ef30bc0337c5c7ab3eab3c0618a76a5ce7d62), [`7bffd02c`](https://github.com/dev-zetta/OpenArcanum/commit/7bffd02c559351518bf890f86fd5449f08b15b66), [`dbc5a0d3`](https://github.com/dev-zetta/OpenArcanum/commit/dbc5a0d3bbe604f5453486537314fcef3b6db99d), [`a1f4564d`](https://github.com/dev-zetta/OpenArcanum/commit/a1f4564d9b207cf352be016ab986a5f508d6d903), [`a1e1816e`](https://github.com/dev-zetta/OpenArcanum/commit/a1e1816e791d4f6d7fe22a7349c5e7e43eb8e9ac), [`5d2f4644`](https://github.com/dev-zetta/OpenArcanum/commit/5d2f4644733704c341e163129184536e7963be17), [`3322a34c`](https://github.com/dev-zetta/OpenArcanum/commit/3322a34c6446b1b094910734f78c868861b7bc1d), [`bbe1cd32`](https://github.com/dev-zetta/OpenArcanum/commit/bbe1cd32b5532b5a15530bd2d75b36b8dcee2ca5))

## 2018-11-13

- **Electron / AGate:** Expanded UI prototypes with bottom panels, chat, debug and video windows; added Electron and integration helpers. ([`02b8c1e3`](https://github.com/dev-zetta/OpenArcanum/commit/02b8c1e3634591fb4f1c74907c919774416cd75e))

## 2018-11-12

- **Asset database (historical data work; payload excluded):** Created repository documentation and added its noncommercial license. Historical converted-data repository; its data is excluded from public source publication. ([`c22c3072`](https://github.com/dev-zetta/OpenArcanum/commit/c22c3072d45e04aabc9d1823231bbb95330cb137), [`4780c5ef`](https://github.com/dev-zetta/OpenArcanum/commit/4780c5ef9b6725c85e474aa66988f17833760062))

## 2018-11-05

- **Asset converter:** Reorganized the package and start script and renamed and upgraded package metadata. ([`78da6822`](https://github.com/dev-zetta/OpenArcanum/commit/78da682279ac91bd481ca6439ccb322652de0a71), [`7f50550c`](https://github.com/dev-zetta/OpenArcanum/commit/7f50550cb6c1d148b00fdada2e8231537150c29c))

## 2018-11-02

- **Asset converter:** Merged initial global-converter development into master. ([`4157ea2b`](https://github.com/dev-zetta/OpenArcanum/commit/4157ea2be506640d33fa114888e3f7cc73da3e2e))

## 2018-10-30

- **Electron / AGate:** Reworked GUI components into Ember pods and adjusted window integration. ([`540d849a`](https://github.com/dev-zetta/OpenArcanum/commit/540d849a0d4cf4a4cfc279f550881d40cfbb8cae))
- **Asset converter:** Fixed consolidated dialogue JSON output. ([`8424126a`](https://github.com/dev-zetta/OpenArcanum/commit/8424126abd293bc088e50d6487cebc656710b8c2))

## 2018-10-28

- **Electron / AGate:** Updated project dependencies and reorganized renderer, engine and GUI integration. ([`6c6df5e6`](https://github.com/dev-zetta/OpenArcanum/commit/6c6df5e6fbf18fabdee42e4cb024bd9d58319ab5))

## 2018-08-05

- **Asset converter:** Expanded spell parsing and general-dialogue parsing and documentation. ([`59c56dca`](https://github.com/dev-zetta/OpenArcanum/commit/59c56dca473bdea2aad48d11ea57d05e5a037702))

## 2018-04-08

- **Asset converter:** Added a spell data class and cost parsing, conversion resources and global spell-converter integration. This converts metadata rather than implementing spell gameplay. ([`c0fb7700`](https://github.com/dev-zetta/OpenArcanum/commit/c0fb770006380c84a1dd4b4d9a69c57b1ee76892), [`5a595a4e`](https://github.com/dev-zetta/OpenArcanum/commit/5a595a4ec5669e9395e9e155d10135e164cbfbd6), [`67d5da1a`](https://github.com/dev-zetta/OpenArcanum/commit/67d5da1a340569aba60fd95745a1838ef6850b7e))

## 2018-04-02

- **Asset converter:** Began SpellList data conversion. ([`70f33eb4`](https://github.com/dev-zetta/OpenArcanum/commit/70f33eb4c3dda66642d615eec3339543f9fa0314))

## 2018-03-29

- **Asset converter:** Adjusted file-processing ordering. ([`f3db8bb9`](https://github.com/dev-zetta/OpenArcanum/commit/f3db8bb9d8aa093be991ac966c11f69d3d7ba1a1))

## 2018-03-28

- **Asset converter:** Added modular global-converter organization. ([`581c9f55`](https://github.com/dev-zetta/OpenArcanum/commit/581c9f55dc871a38e3ff0eb3d5e8a335b11a8527))

## 2018-03-27

- **Asset converter:** Created the initial converter repository. ([`f725845b`](https://github.com/dev-zetta/OpenArcanum/commit/f725845b8d908166b3f6f6b70914c13fbf4ff97c))

## 2018-03-03

- **Electron / AGate:** Reorganized AGate, map, assets and shared utilities; added dice support. ([`16de1139`](https://github.com/dev-zetta/OpenArcanum/commit/16de1139bef172eeaada03a8e449ccc93d134523))

## 2018-02-27

- **Electron / AGate:** Added attack-selection and animation scaffolding, spatial indexing and a combat-system skeleton. This snapshot did not implement complete combat resolution. ([`1a06c603`](https://github.com/dev-zetta/OpenArcanum/commit/1a06c603c897d04332c36dcb8ef4618126ced244))

## 2018-02-24

- **Electron / AGate:** Added movement paths, NPC and AI evaluator foundations and waypoint actions. ([`b735947f`](https://github.com/dev-zetta/OpenArcanum/commit/b735947f5191a14aaec5d285e688bf7aadd2f136))

## 2018-02-19

- **Electron / AGate:** Reworked asset and entity foundations; added entity components, waypoint and pathfinding code. ([`000258d2`](https://github.com/dev-zetta/OpenArcanum/commit/000258d2e672a7fcf33c405c4e1eb211d48c5cdf))

## 2018-02-14

- **Electron / AGate:** Iterated on lighting, projection and entity rendering. ([`bcd2b4ab`](https://github.com/dev-zetta/OpenArcanum/commit/bcd2b4abec23fae1c8d5f175ac3e9d297196ffe8))

## 2018-02-11

- **Electron / AGate:** Revised scene, sprite and isometric rendering and introduced lighting helpers. ([`f2042cf0`](https://github.com/dev-zetta/OpenArcanum/commit/f2042cf0822f3c13948b4c935b89fb7b8d0f5acd))

## 2018-02-08

- **Electron / AGate:** Added book, map and schematic-window prototypes and GUI grouping and property controls. ([`13a3b1e0`](https://github.com/dev-zetta/OpenArcanum/commit/13a3b1e0f3243e0fa30d02b1a58449eadb9fc7f1))

## 2018-02-04

- **Electron / AGate:** Added character, dialogue, inventory and spell-window prototypes; extended GUI dragging and events. ([`c089d27f`](https://github.com/dev-zetta/OpenArcanum/commit/c089d27f4f89df25d043e8618bc7eb516f0fa308))

## 2018-01-28

- **Electron / AGate:** Added GUI management and initial button, checkbox, gauge, inventory, spinner, widget and window components. ([`9a77dda4`](https://github.com/dev-zetta/OpenArcanum/commit/9a77dda4d5197becfc9df799044f29e5a27a3c83))

## 2018-01-24

- **Electron / AGate:** Revised isometric rendering and added map, location, sector and worker infrastructure. ([`8a73259b`](https://github.com/dev-zetta/OpenArcanum/commit/8a73259b43860908d92059325d26561d8c7d69ad))

## 2018-01-15

- **Electron / AGate:** Introduced isometric plugin integration and reorganized client scene and sprite code. ([`424f2dce`](https://github.com/dev-zetta/OpenArcanum/commit/424f2dce4eed9c4a7075664e3551efcd3067e66b))

## 2018-01-06

- **Electron / AGate:** Added initial AGate client, server and asset code and Phaser-based rendering experiments. ([`0759f07e`](https://github.com/dev-zetta/OpenArcanum/commit/0759f07e360b2167ea09adb89a7ae20a3bf5e1c4))

## 2017-12-27

- **Electron / AGate:** Adjusted initial application, styling and build configuration. ([`019984b2`](https://github.com/dev-zetta/OpenArcanum/commit/019984b2afaf0be1e32b79ad0cd73751364503a3))

## 2017-12-23

- **Electron / AGate:** Generated the initial Ember CLI 2.18.0-beta.2 application scaffold. ([`9c29e40d`](https://github.com/dev-zetta/OpenArcanum/commit/9c29e40d075e61da1c9fda25381b94499e3ceaa1))
