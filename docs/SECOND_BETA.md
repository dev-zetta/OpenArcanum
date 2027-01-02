# Second beta scope and release milestones (`v1.0.0-beta.2`)

Status on 2026-12-09. The first beta (`v1.0.0-beta.1`, tag `v1.0.0-beta.1`) shipped the multiplayer-first `AuthorityServer` foundation (B0), donor-free retail indexing & `module.json` manifests (B1), verified cross-platform packages (B7), and unit-tested gameplay modules (B2–B6). [First beta milestones](FIRST_BETA.md) · [Feature roadmap](FEATURE_ROADMAP.md)

## Goal: Live Playable Engine, Original Arcanum UI & Full Retail World

`v1.0.0-beta.2` bridges every tested Beta module into live singleplayer and co-op gameplay across five phases (**C1–C5**):

### C1 — Unified Multi-Actor Command Pipeline & Protocol v51

- [x] Bump `AUTHORITY_PROTOCOL_VERSION` / `LOCAL_AUTHORITY_PROTOCOL_VERSION` to `51` and export shared Protocol v51 Beta DTOs (`AuthorityProtocol.ts`).
- [x] Add per-actor authoritative RPG state storage (`ActorSessionStateStore.ts`) with atomic checkpoint serialization and backward-compatible pre-v51 migration.
- [x] Unify owner and guest player session resolution & command monotonicity in `AuthorityServer.ts` with multi-actor C1 integration tests (`actor-session-store-c1.test.cts`).

### C2 — Live Wiring of B2–B6 Gameplay Modules Into `AuthorityServer` & Checkpoints

- [x] Create `BetaGameplayRuntime.ts` owned by `AuthorityServer`, wiring B2 (backgrounds, presets, starting shop, 16-skill training, auto-level, Fate/records), B3 (RT/TB/Fast-TB combat scheduler, ranged/durability/Repair, called shots/criticals/Heal/resurrection, 20-tile party XP & AI), B4 (80 spells across 16 colleges, maintained slots, scrolls, identification, 8 tech disciplines/56 schematics & aptitude), B5 (merchant barter/services/gambling, lockpicking/prowling/pickpocketing/hidden traps anti-leak, world clock/co-op rest ready-check/overland travel), and B6 (co-op dialogue speaker/observer/vote, shared quests, campaign endings, structured `authority:audio` cues).
- [x] Persist and restore complete `betaGameplay` state per slot in `MultiSlotCheckpointStore` without breaking legacy Alpha/Beta.1 saves.
- [x] Pass live multi-player Socket.IO integration tests (`multiplayer-authority-c1-c2.test.cts`) covering all wired C2 commands across 2+ players and an observer.

### C3 — Authentic Original Arcanum UI, Multiplayer Lobby & Real WebAudio

- [x] Extend Electron main/preload (`local-server.cts`, `main.cts`, `preload.cts`, `desktop-contracts.cts`) for Co-op Listen-Host startup options and direct remote-server connect while preserving strict renderer isolation.
- [x] Build `ClientAudioEngine.ts` composing `WebSoundPlayback`, `AudioMixerPolicy` (category GainNodes + mute), positional stereo attenuation, and `VoiceLineController`.
- [x] Build framework-agnostic `ArcanumHudController.ts` and authentic original Arcanum UI components in Ember 7.3 + Vite 8 (`arcanum-hud` bottom bar with health/fatigue vials, aptitude dial, quickslot hotbar, RT/TB AP bar, character sheet/backgrounds/auto-level/Fate, 16-college 80-spell spellbook, 8-discipline tech schematics, merchant services/gambling, Overland World Map, multi-slot saves, party chat, audio mixer, epilogue slides) with full `npm run test:ui` passing.

### C4 — Streaming Retail `.dat` Runtime (All 81 Maps) & SCR/DLG Corpus Parity

- [x] Implement read-only `RetailDatVirtualFs.cts` over the 6 pinned Arcanum 1.0.7.4 `.dat` archives + loose overrides with bounded LRU caching (zero multi-GB file duplication, 101,643 resources indexed at ~9.5 MiB cache).
- [x] Implement on-demand `RetailWorldMaterializer.cts` converting all 81 maps / 1,663 sectors, `.mob`/`.pro` entities, `.jmp` exits, `.art` sprites, and `.mp3`/`.wav` audio on demand directly from `RetailDatVirtualFs`.
- [x] Add `scripts/verify/audit-retail-script-corpus.mts` (`npm run audit:retail-scripts`) auditing all 2,423 `.scr` scripts & 711 `.dlg` dialogues (55,458 lines) and implement campaign-critical opcodes in `RetailScriptOpcodeRuntime.ts`.

### C5 — Generalized NPC Combat/AI, Extended Full Campaign (Crash Site → The Void) & `v1.0.0-beta.2` Release

- [x] Generalize arbitrary-NPC combat (attack, ranged, spell damage, death, atomic corpse loot, 20-tile proximity XP), recurring `Heartbeat`/`event10` NPC AI agendas, Overland random encounters, and train/ship fast travel across any loaded map (`GeneralNpcAiAndTravelCoordinator.ts`).
- [x] Verify extended full-campaign progression (Crash Site → Shrouded Hills → Dernholm → Black Root → Tarant → Caladon → Isle of Despair → Quintarra → T'sen-Ang → Vendigroth → The Void → Epilogue Slides) in 2-player co-op + live retail `.dat` streaming (`scripts/verify/verify-beta2-campaign.mts`), plus `<= 50 ms` 4-player co-op benchmark under bounded memory caps.
- [x] Pass 100% green CI across Linux AppImage, Windows x64, macOS arm64, headless dedicated server, and full unit/UI/smoke suites, and publish `v1.0.0-beta.2` GitHub prerelease.
