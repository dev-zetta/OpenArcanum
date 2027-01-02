# First beta scope and release milestones (`v1.0.0-beta.1`)

Status on 2026-12-09. The first alpha (`v1.0.0-alpha.1`, commit `b64b496`) is
released for Linux x86_64 with verified Electron renderer isolation, 50 ms Walk
authority tick p95, and clean Ubuntu 24.04.5 LTS qualification of the Shrouded
Hills route. [First alpha milestones](FIRST_ALPHA.md) · [Feature roadmap](FEATURE_ROADMAP.md) · [Game pitch](GAME_PITCH.md)

## Architectural commitment: multiplayer-first

OpenArcanum is a **server-authoritative, multiplayer-first engine** with local
singleplayer running the exact same headless `AuthorityServer` on loopback over
the versioned network protocol. Every Beta system is engineered multi-actor from
the ground up:

- **No single-actor `'0'` assumptions:** each connected player has an
  authenticated session, distinct controlled actor ID, private inventory,
  character sheet, journal, spellbook, townmap discovery, dialogue/trade
  session, and command deduplication window.
- **One simulation across all hosting modes:** singleplayer local loopback,
  Electron listen host, and display-free headless dedicated server
  (`openarcanum-server`) share the same rules, protocol, and multi-slot
  versioned checkpoint store.
- **Preserved budgets & trust boundaries:** maintain `<= 50 ms` authority tick
  p95, bounded process memory caps, and strict Electron renderer isolation
  (`nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`).

## Phase overview (B0 – B7)

| Phase  | Milestone                                                      | Primary deliverable & exit gate                                                                                                                                                                                                                                                                                                                                                                  |
| ------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **B0** | Multi-Player Authority Core & Dedicated/Listen Hosting         | Multi-actor player registry, direct/LAN admission, protocol & manifest-hash handshake, per-client `AuthorityInterestRegions`, multi-map concurrency, chat, disconnect/reconnect, display-free dedicated server CLI/config, and multi-slot named/quick/auto checkpoints. Two controlled clients + observer pass movement, racing transfers, chat, reconnect, and named-slot save/reload.          |
| **B1** | Donor-Free Full Retail Importer & Module Manifests             | Self-contained Arcanum 1.0.7.4 importer converting all maps/sectors, ART, audio, 2,399 SCRs, 709 DLGs, MES, spells, schematics, and world/town maps with zero `--melee-content`/`--dagger-content` donor folders; unified Source-Native ruleset; versioned `module.json` manifest loading & handshake.                                                                                           |
| **B2** | Character Creation, Skills, Training & Progression             | Live character creation (8 races, 12 gender combos, portraits, presets, all backgrounds, starting shop) for both singleplayer and multiplayer join; all 16 skills; Apprentice/Expert/Master training; player & follower auto-level schemes; Fate Points; blessings/curses/reputations/kill & injury history.                                                                                     |
| **B3** | Full Combat Suite (RT + TB, Ranged, Criticals, AI, Party)      | Turn-Based & Fast Turn-Based combat (AP scheduler, fatigue overreach, mode toggle); ranged combat (bows, firearms, thrown, projectiles, ammo); weapon/armor condition, breakage & Repair; critical tables, called shots, injuries & resurrection; unified NPC combat AI; multi-player proximity XP & full follower orders/equipment/skill substitution.                                          |
| **B4** | Magick (16 Colleges), Tech Crafting (8 Disciplines) & Aptitude | Unified Magick/Tech aptitude & interference rules; explicit 80-spell behavior matrix across all 16 colleges (targeting, fatigue, maintained slots, summons, scrolls, item mana, Identification, co-op Charm/Dominate guards); all 8 tech disciplines (56 degrees) + found schematics + atomic component crafting.                                                                                |
| **B5** | Economy, Stealth/Thieving/Traps, World Time & Overland Map     | Live town merchants (stock refresh, Haggle/Reaction pricing, Repair/Identify/Heal services) & Gambling; Lockpicking/jammed locks/keyrings, Prowling/Backstab, Pickpocketing/planting, Spot/Disarm/Trigger traps (zero unaware client leaks); calendar, Rest/Wait/inn beds & day/night NPC agendas (ready-checked in co-op); overland World Map & townmap notes/waypoints.                        |
| **B6** | Campaign Scripting, Co-op Quests & Full Desktop UX / Audio     | Broadened `ScriptEngine` & DLG corpus coverage with automated gap diagnostics; multi-player dialogue/quest rules (active speaker + party observers, shared world outcomes, optional branch vote, once-only rewards); continuous Crash Site → Shrouded Hills → Overland → Dernholm/Black Root/Tarant campaign verification; player-ready full desktop HUD/menus & complete music/SFX/voice audio. |
| **B7** | Cross-Platform Packaging, Performance Gates & Beta Release     | `<= 50 ms` authority tick p95 across singleplayer and 4-player co-op multi-map runs; clean-environment qualification on Linux AppImage, Windows x64, macOS, and headless dedicated server; published `v1.0.0-beta.1` GitHub prerelease with checksums and coverage matrix.                                                                                                                       |

## Beta TODO

### B0 — Multi-Player Authority Core & Dedicated/Listen Hosting

- [x] Add multi-slot named/quick/auto checkpoint storage (`MultiSlotCheckpointStore`) with atomic writes, strict slot-name validation, and backward-compatible default slot support.
- [x] Add dedicated server configuration, bind-host/port, password/admission policy, and graceful shutdown save options to the headless authority server entrypoint (`entry.ts` / `start:dedicated-server`).
- [x] Refactor `AuthorityServer` session management from singleton `ownerToken`/`this.player` into an authenticated multi-player session & controlled-actor registry (`MultiplayerSessionRegistry` + read-only observers), supporting direct/LAN join, manifest-hash handshake, disconnect/reconnect via resume tokens, kick/ban moderation, and per-player actor control.
- [x] Add server-relayed party/global chat commands and snapshots (`chat` command + `authority:chat` broadcast + bounded history on join).
- [x] Wire `AuthorityInterestRegions` and multi-map concurrency so multiple players across different maps receive bounded per-client snapshots and resolve racing ground-item pickup atomically.
- [x] Pass headless 2-client + 1-observer multiplayer integration tests (`multiplayer-authority-b0.test.cts` and `multi-slot-checkpoint-store.test.cts`, 68/68 passing alongside `authority-network.test.cts`).

### B1 — Donor-Free Full Retail Importer & Versioned Module Manifests

- [x] Build a donor-free Arcanum 1.0.7.4 full retail importer (`scripts/import/import-retail-world.mts` / `npm run import:retail`) indexing all 101,643 resources, 81 maps, 1,663 sectors, 45 jump points, 2,420 scripts, 711 dialogues, 223 spell definitions, 128 schematics, and 395 background records with zero `--melee-content`/`--dagger-content` donor directories.
- [x] Implement versioned `module.json` manifest loading, semver dependency/conflict/cycle validation, deterministic topological load ordering, and composite SHA-256 `manifestHash` calculation (`ModuleManifest.ts`, verified in `module-manifest-b1.test.cts` and auto-loaded by `AuthorityServer`).
- [x] Unify fragmented Alpha opt-in runtime profiles into `UnifiedRulesProfile.ts` (`source-native-unified-v1` / `owned-workshop-v1`) driven by `module.json`.

### B2 — Character Creation, Skills, Training & Progression

- [x] Integrate full character creation foundations (`CharacterBackgrounds.ts`: 18 iconic Arcanum backgrounds with race/gender eligibility and stat/skill/gold/aptitude/reaction deltas, 4 official presets, and atomic `StartingShopTransaction` budget/weight validation).
- [x] Complete all 16 skills training (`SkillTrainingAndSchemes.ts`: Apprentice/Expert/Master ordered tier progression, gold & mastery-quest gates, per-skill perks) and player/follower auto-level schemes (`applyAutoLevelScheme` enforcing attribute caps and governing stat thresholds).
- [x] Wire multi-actor Fate Points (`FateAndRecords.ts`: idempotent deed awards, queue/cancel/consume) and authoritative per-actor blessings, curses, reputations, kill counts, and persistent injury history with checkpoint snapshot/restore (`character-progression-b2.test.cts`).

### B3 — Full Combat Suite (RT + TB, Ranged, Criticals, AI, Party)

- [x] Implement Turn-Based and Fast Turn-Based combat (`TurnBasedCombatScheduler.ts`: initiative by Speed/Dexterity, AP spend, fatigue overreach & collapse, identical TB/Fast-TB outcomes, co-op host policy & idle turn timeout).
- [x] Wire ranged combat (`RangedAndDurabilityCombat.ts`: bows, firearms, thrown weapons, range/lighting/cover modifiers, Expert multi-arrow / Master zero-range / returning thrown perks, ammo checks) and weapon/armor wear, breakage, and Repair skill (Master Repair zero max-condition loss).
- [x] Complete critical success/failure tables, head/arm/leg called shots, poison ticks, medical `Heal` skill (Expert/Master scar curing), and multiplayer-safe resurrection rules (`CalledShotsCriticalsAndDeath.ts`).
- [x] Unify NPC combat AI decisioning (flee threshold, ranged/melee selection, multi-target priority) and multi-player party rules (`PartyCombatAndAiCoordinator.ts`: 20-tile proximity XP sharing, owner-scoped/delegated follower orders, and follower skill substitution; verified in `combat-suite-b3.test.cts`).

### B4 — Magick (16 Colleges), Tech Crafting (8 Disciplines) & Aptitude

- [x] Implement unified Magick/Technology aptitude (-100 to +100) and interference rules (`AptitudeAndInterference.ts`: magickal item power %, spell critical failure %, tech malfunction %, tech/magick healing scaling, and target spell resistance).
- [x] Build and verify the explicit 80-spell behavior matrix across all 16 colleges (`MagickCollegesMatrix.ts`: sequential learning, Willpower gates, fatigue costs, maintained slots & unconsciousness/exhaustion drop, scrolls, per-actor item identification, item mana pools, and multiplayer Charm/Dominate Will player-target guards).
- [x] Wire all 8 technological disciplines (56 learned schematics across degrees 1–7) plus found schematics and atomic component crafting (`TechDisciplinesAndCrafting.ts`; verified in `magick-tech-b4.test.cts`).

### B5 — Economy, Stealth/Thieving/Traps, World Time & Overland Map

- [x] Wire merchant barter, Haggle/Reaction pricing (Expert any-category, Master full base value), atomic stock transfers, paid Repair/Identify/Healing services, and Gambling for gold and unique items (`MerchantServicesAndGambling.ts`).
- [x] Complete Lockpicking (jammed locks, keyrings, Unlocking Cantrip), Prowling & Backstab (lighting/armor/Perception/unstealthed-follower exposure), Pickpocketing/planting, and per-actor hidden TrapRegistry (zero unspotted leaks to unaware clients, magickal trap Dispel requirement; `StealthThievingAndTraps.ts`).
- [x] Complete world calendar, hourly indoor/outdoor ambient light, shop hours, Rest/Wait/inn beds with co-op all-affected-players ready check & persistent-world continuous policy, and Overland World Map discovery fog & terrain travel (`WorldTimeAndOverlandTravel.ts`; verified in `economy-stealth-world-b5.test.cts`).

### B6 — Campaign Scripting Coverage, Co-op Quests & Full Desktop UX / Audio

- [x] Implement multi-player dialogue/quest semantics and campaign endings (`CoopDialogueAndQuestCoordinator.ts`: single active speaker per NPC with nearby party observers, low-Intelligence dialogue flag, optional major-branch party voting, clean disconnect lock release, shared world quests with atomic once-only rewards, per-actor rumors, and terminal campaign ending triggers/epilogue slides).
- [x] Verify Shrouded Hills campaign + multi-map co-op travel/dialogue/quest/audio foundations across singleplayer and 2-player co-op test suites (`campaign-coop-audio-b6.test.cts`, `multiplayer-authority-b0.test.cts`).
- [x] Add browser-safe multiplayer client session state (`MultiplayerClientSession.ts`: roster, deduplicated chat, multi-slot save listing, audio preferences) and category audio mixer + positional SFX + voiced-line interruption & missing-asset fallback (`AudioMixerPolicy.ts`).

### B7 — Cross-Platform Packaging, Performance Gates & Beta Release

- [x] Verify `<= 50 ms` authority tick p95 across singleplayer and 4-player co-op multi-map workloads under bounded process memory caps (`scripts/verify/benchmark-coop-4player.mts` / `npm run benchmark:coop`: 4 players + 1 observer across 2 maps, `p50=5.64 ms`, `p95=16.98 ms`, `max=17.19 ms`, `rss=210.5 MiB`).
- [x] Build and qualify clean-environment packaging scripts and CI workflows for Linux AppImage (`linux-appimage.yml`), Windows x64, macOS (`package-desktop-bundle.mts`), and display-free headless dedicated server (`package-dedicated-server.mts` / `beta-packages.yml`).
- [x] Publish `v1.0.0-beta.1` GitHub prerelease with packages, checksums, feature/spell/script coverage matrix, hosting guide, and known limitations.
