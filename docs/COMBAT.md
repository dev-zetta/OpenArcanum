# Authoritative melee combat

This is an opt-in, real-time **owned encounter** implementation. Run
`npm run start:combat` for the Combat workshop without retail game assets.
The retail campaign, turn-based combat and all original critical injuries are
unfinished. The owned encounter is a testable engine feature, not campaign
compatibility.

## Playing the encounter

The player starts at `(3,5)`, the armory at `(2,3)` and the opponent at `(9,5)`.
Approach and inspect the armory, take the items, equip a weapon and armor, and
choose **Draw weapons**. Approach the opponent and use the Combat panel's
**Attack** control. Attacks currently require cardinal adjacency. The opponent
uses the same authoritative strike service through Utility selection and a
pursuit/strike behavior tree. Its three-tile sight range leaves the armory safe
at startup. An attack is one intention; repeat it after recovery. **Cancel**
works before impact. Walking, equipment changes and interactions are blocked
during the player's attack; reading state, pause and checkpoints remain usable.

HP and fatigue are separate. HP at or below zero means death; fatigue at or
below zero means unconsciousness. Unconscious actors remain solid; dead bodies do not block movement. Original traversal at `0x44041C` checks death rather than unconsciousness. An unconscious hostile can be finished.
Victory awards the authored encounter's XP once, in the same transaction as
its combat completion. Defeat permits loading a checkpoint. These rules do not
provide resurrection, healing spells, recruitment or a campaign respawn flow.

## Authority and persistence

`shared/combat/Combat.ts` defines frozen authored rules and the numeric kernel.
`AuthorityCombat` owns health/fatigue damage, pending attacks, critical effects,
recovery timers, action IDs and the deterministic random stream. It uses the
saved script game clock (eight game milliseconds per wall millisecond), even
when the player stands still. Impact occurs at an authored action frame's
server timestamp. Client sprite callbacks have no permission to deal damage.

The server accepts exact owner-only `combat`, `attack` and `cancel-attack`
intentions. Mutating intentions carry an expected revision; replayed, stale,
foreign, unsupported and out-of-range requests cannot change combat state.
The public projection contains actor IDs, life, HP/fatigue, presentation poses
and action timing. Skills, resistance, RNG state, equipment IDs, AI scoring and
progression history stay private. Executable scripts remain trusted local mods.

Checkpoint schema **13**, rules **v18**, saves combat state alongside ownership,
equipment, character progression, scripts and AI. Restore prepares and validates
the entire candidate before applying it. A successful load changes the combat
presentation epoch, preventing an old animation or request from being reused.
Restoring already unconscious or dead actors selects the final body pose
immediately, including while paused; new life transitions still animate their
collapse.
Saving during windup preserves its unconsumed impact and random stream; saving
after impact preserves its consumed state. Old checkpoint schemas are rejected.
Protocol **3** adds the optional combat projection only to opted-in worlds.

## Original evidence and explicit adaptations

The supplied original executable is the reference where it differs from the
community C port. Private decompilation and assembly remain in `local-data`.
Original headers and the C port are investigation aids, rather than proof of
retail behavior. Addresses below refer to the supplied executable fingerprint
recorded in [ORACLE](ORACLE.md).

- Effective melee skill is constrained by its key-stat table. Melee
  effectiveness is `5 * effectiveSkill + 25`, plus reviewed exceptional-stat
  adjustments. It can exceed 95.
- **Dodge is `2 * effectiveSkill` in this executable**, capped at 95 with
  applicable adjustments. The switch target at `0x4C6333` uses
  `LEA ESI,[EAX+EAX]`; the community port's multiplier of 5 disagrees.
- Skill success uses a separate 1–100 roll plus difficulty. Armor class adds
  `trunc(effectiveness * trunc(AC / 2) / 100)` to difficulty. Each point of
  effective weapon Strength shortfall adds 5 (`0x4C8430`). A successful Dodge
  cancels the hit and its critical result (`0x4B3170`).
- Strength damage bonus affects normal and fatigue ranges; original pre-Strength
  maxima cap the adjusted ranges (`0x465F70`). Normal resistance reduces normal
  damage and its three-quarter-scaled value reduces fatigue damage.
- HP/FT equal derived maxima minus accumulated damage. HP <= 0 is dead
  (`0x45D8D0`); FT <= 0 is unconscious for the supported non-undead profile
  (`0x45D800`).
- Attack cadence uses original speed interpolation (`0x437990`) and attack
  factors (`0x432700`) with declared frame counts/action frames. Real-time attacks
  do **not** pay a flat two-fatigue cost; that rule belongs to turn-based
  overreach (`0x4B7CD0`).
- Critical chance uses the original independent roll: hit
  `trunc(effectiveness / 20)`, miss `max(2,trunc((100-effectiveness)/7))`.
  Critical misses can retarget the attacker and enter the critical-effect
  pipeline. No test profile silently disables critical chances.

Critical outcomes are procedural in the original (`0x4B5F40`, `0x4B6410`),
not tables recovered from `crit.mes`; that file contains chart/body labels.
The engine currently declares **`criticalEffects.profile = owned-mundane`**:
ordered additional-damage rolls, stun, knockdown and knockout. These authored
outcomes are explicit adaptations. Full retail scars, crippled limbs,
blindness, disarming, equipment destruction, training-dependent critical
counterattacks and effect interactions need additional ledgers and rules.
The session's saved xorshift random stream is deterministic; it does not claim
the original process-global RNG sequence.

Player stats and worn gear come from the existing neutral progression and
mundane equipment ledgers. NPC stats are immutable authored content. The
workshop's skill values, resistance, item definitions and 100-XP reward are
owned design choices. Missing converted retail metadata is never treated as
zero or used to opt retail NPCs into combat automatically.

## Remaining combat work

Ranged attacks, ammo, projectiles, spells and technology, turn-based action
points, training and skill purchases, aimed attacks, original injury states,
full damage/resistance channels, retail combat script hooks and XP rules,
neutral factions/hostility, party combat and original encounter import remain
subsequent milestones. Multiple clients cannot yet control separate characters.

## Validation boundary

Focused tests cover the original numeric witnesses, negative HP/fatigue,
invocation and world isolation, action-frame execution once, critical failures,
fatigue recovery and unconscious collision, permission changes before impact,
movement gates, static combat NPCs, stale intentions, rollback and checkpoint
replay. Owned content tests regenerate every file and inspect all 626 PNG sheets
and 2,395 nonempty frames.

The native Linux scenario uses actual UI input for five attribute purchases,
armory transfer, equipment, draw, attack/cancel, pause and checkpoints. It
witnesses deterministic RNG/damage replay, equipped victory, once-only 100 XP,
restoration of the untouched initial state, player death, a visible corpse and
defeat recovery through Load. An independent observer checks the public
projection and absence of private rules/RNG/gear. Session teardown reaps the
owned server children. This seeded native run witnessed conscious/dead states;
unconsciousness and its recovery are covered by the kernel and UI tests, with
owned artwork checked structurally. No native original-game combat comparison
is claimed.
