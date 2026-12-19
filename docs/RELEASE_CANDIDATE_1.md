# Release Candidate 1 scope and milestones (`v1.0.0-rc.1`)

Status on 2026-12-10. `v1.0.0-beta.2` (tag `v1.0.0-beta.2`) delivered the Protocol v51 `BetaGameplayRuntime`, Victorian `arcanum-hud`, `ClientAudioEngine`, read-only `RetailDatVirtualFs` / `RetailWorldMaterializer`, 99.77% `.scr` runtime, and `GeneralNpcAiAndTravelCoordinator`. [Second beta milestones](SECOND_BETA.md) · [Feature roadmap](FEATURE_ROADMAP.md)

## Goal: End-to-End Live Playable Singleplayer, Co-op & Streaming Retail World

`v1.0.0-rc.1` bridges every remaining offline/scripted subsystem into live desktop & dedicated-server gameplay across five phases (**D1–D5**):

### D1 — Live Client ↔ Server Co-op Events, Join Remote UI & Visible Party Avatars

- [x] Bump `AUTHORITY_PROTOCOL_VERSION` / `LOCAL_AUTHORITY_PROTOCOL_VERSION` to `52` and export live push & presence DTOs (`BetaRemoteActorPresence`, `BetaChatEnvelope`, `BetaKickedEvent`, `BetaSnapshotPushEvent`, `BetaFastTravelSnapshot`, `BetaWorldTargetInfo`).
- [x] Broadcast per-recipient filtered `authority:beta-snapshot` from `AuthorityServer` on beta mutations, tick transitions, and player join/leave, including live `partyActors` presence.
- [x] Subscribe `AuthorityClient`, `ClientEngine`, `game-render`, and `arcanum-hud` to `authority:beta-snapshot`, `authority:audio`, `authority:ending`, `authority:chat`, and `authority:kicked`; support `owner`/`player`/`observer` joins; add the in-app **Join Remote Co-op Server** UI; and render remote co-op party avatars on the PixiJS scene.

### D2 — Live Retail `.dat` Streaming Runtime & Persisted Native Folder Picker

- [x] Add `ember-electron/user-settings.cts` persisting validated `retailDirectory` in `userData/settings.json` with `--retail-dir` / `OPENARCANUM_RETAIL_DIR` precedence.
- [x] Mount read-only `RetailDatVirtualFs` / `RetailWorldMaterializer` inside `MainAssetHost`, Electron `asset://` protocol, `LocalServerHost`, and `AuthorityServer` / dedicated server CLI (`--retail-dir`).
- [x] Expose narrow, read/validate-only retail folder picker IPC (`selectRetailDirectory`, `getRetailStatus`, `clearRetailDirectory`) on the frozen preload bridge and surface it in the desktop startup launcher.

### D3 — Live `GeneralNpcAiAndTravelCoordinator`, Live `RetailScriptOpcodeRuntime` & 100.00% `.scr` Coverage

- [x] Wire `GeneralNpcAiAndTravelCoordinator` and `RetailScriptOpcodeRuntime` live inside `BetaGameplayRuntime` / `AuthorityServer` (`npc-attack`, `loot-corpse`, `fast-travel`, `resolve-encounter`, `run-retail-script`, tick-driven day/night NPC standpoints & stealth aggro, checkpoint persistence).
- [x] Implement the final 110 rare `.scr` action opcode instances to achieve **100.00%** (`48,240 / 48,240`) action opcode coverage across all 2,423 retail `.scr` files.

### D4 — Original Arcanum UX Polish, Hotkeys, Co-op Dialogue Modal & Visual Playtest

- [x] Wire authentic Arcanum keyboard hotkeys (`1–0`, `Space`, `Enter`, `C`, `S`, `T`, `W`, `R`, `L`, `P`, `F7`/`F8`, `Esc`), quickslot assignment from Spellbook/Schematics, live canvas-target HUD context bar, Co-op Dialogue Voting modal, and Train/Ship Fast Travel + Overland Encounter controls.
- [x] Run a live visual screenshot playtest verifying launcher, HUD vials/aptitude/hotbar, modals, and co-op dialogue rendering with zero clipping/overlap.

### D5 — Unified `v1.0.0-rc.1` Packaging, Cross-Platform CI Smoke & Release

- [x] Bundle `@openarcanum/original-formats` + `@openarcanum/asset-converter` in all 4 platform packages and unify `1.0.0-rc.1` naming across Linux AppImage, Windows x64, macOS arm64, and Linux Dedicated Server.
- [x] Add real packaged authority smoke tests to Windows x64 and macOS arm64 GitHub Actions workflows, pass 100% green CI across all workflows, and publish `v1.0.0-rc.1` GitHub prerelease.
