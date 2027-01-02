# OpenArcanum

An independent, open-source engine reimplementation of **Arcanum: Of Steamworks and Magick Obscura**, built as a **server-authoritative, multiplayer-first** desktop engine in **TypeScript 7**, **Electron**, **PixiJS v8 (WebGPU with automatic WebGL fallback)**, and **Ember**.

> **Status (`v1.0.0-rc.2`, active development resumed October 11, 2026):** Source-only repository. Original retail game assets are not included — bring your own copy of _Arcanum 1.0.7.4_ for retail content, or launch the bundled open-source workshops with zero retail files.

---

## Key Capabilities

- **Modern WebGPU Renderer:** PixiJS v8 (`8.23.0`) on Electron `45.7` preferring hardware WebGPU (with dual WGSL/GLSL custom filters for dynamic lighting, wall/roof occlusion, and wading, plus automatic WebGL fallback).
- **Multiplayer-First Authority Core:** Singleplayer loopback, Electron listen-host co-op, and display-free headless dedicated server (`openarcanum-server`) all share one authoritative `AuthorityServer` (Protocol v52) with multi-slot checkpoints.
- **Retail `.oamod` & Troika Sprite UI:** Self-contained importer for _Arcanum 1.0.7.4_ maps, sectors, ART atlases, audio, 2,399 scripts, 709 dialogues, spells, and schematics, paired with Troika bitmap-font sprite HUD chrome and PC Lens portholes.
- **Original-Game Parity Tooling:** Validated against the original `Arcanum.exe` using headless **Ghidra 12.1.4**, an isolated 800×600 **Wine 11.0 Visual Oracle**, and live 20-screen WebGPU visual playtest captures.

---

## Latest 2026 Devlog Videos

Watch recent gameplay, WebGPU rendering, authentic Troika sprite UI, and multiplayer co-op progress on the **[OpenArcanum / ArcanumAlive YouTube Channel](https://www.youtube.com/channel/UCSAM9XprqBk-v-L7htD4JkA)**:

| [![OpenArcanum Devlog #5](https://img.youtube.com/vi/GuTYA7IBOoM/hqdefault.jpg)](https://www.youtube.com/watch?v=GuTYA7IBOoM) | [![OpenArcanum Devlog #4](https://img.youtube.com/vi/ISesg9b30o0/hqdefault.jpg)](https://www.youtube.com/watch?v=ISesg9b30o0) | [![OpenArcanum Devlog #3](https://img.youtube.com/vi/ru2LhHqi4ws/hqdefault.jpg)](https://www.youtube.com/watch?v=ru2LhHqi4ws) |
| :---: | :---: | :---: |
| **[Devlog #5 — 30-Player Co-op, Dwarven Tech & Maps](https://www.youtube.com/watch?v=GuTYA7IBOoM)**<br><sub>Authoritative UDP party hub, live party chat, schematics, local/world maps & 1080p video options</sub> | **[Devlog #4 — WebGPU Spells & Turn-Based Combat](https://www.youtube.com/watch?v=ISesg9b30o0)**<br><sub>Necromantic Harm, maintained Agility of Fire aura, hybrid real-time / AP combat & spatial loot</sub> | **[Devlog #3 — Restored Troika Sprite UI & `.oamod`](https://www.youtube.com/watch?v=ru2LhHqi4ws)**<br><sub>Classic wooden menus, bitmap fonts, live PC Lens portholes & authoritative hero carry-over</sub> |

- **Earlier 2026 episodes:** [Devlog #2 — Equipment, Dialogue & Temple Save/Restart Persistence](https://www.youtube.com/watch?v=QmlKgT9ZMHg) · [Devlog #1 — Herbology Crafting, Persuasion & Sogg Follower AI](https://www.youtube.com/watch?v=Ek2bYFH8EZo)

---

## Quick Start

Requires **Node.js 24 LTS** (`>=24.11.0 <25`) and **npm 11+**. All workspace packages (`@openarcanum/agate`, `@openarcanum/asset-converter`, `@openarcanum/original-formats`) install from the root lockfile.

```sh
npm ci
npm run build
```

### Run without retail assets (bundled workshops)

```sh
npm run start:workshop    # Inventory, containers, keys, ground items, quest & checkpoints
npm run start:perception  # Isolated line-of-sight, wall/door occlusion & NPC investigation
npm run start:combat      # Melee/Dodge skills, combat, recovery & checkpoint rewind
```

### Run with your own Arcanum 1.0.7.4 installation

Original game assets are **not** included in this repository. Place converted data or `.oamod` modules in ignored `local-data/` (or set `OPENARCANUM_DATA_PATH`):

```sh
npm run import:retail     # Convert local Arcanum 1.0.7.4 data into local-data/
npm run start:oamod       # Launch Electron with retail .oamod module
```

### Run the headless dedicated server (no display required)

```sh
node @openarcanum/agate/dist/authority.cjs --data-path ./local-data \
  --map-id 'Bates Mansion Lev 2' --port 0
```

---

## Verification & Visual Testing

Use `npm run local -- <command>` for ad hoc commands so scratch and temporary files stay in disk-backed `local-tmp/` instead of RAM-backed `/tmp`.

```sh
npm run typecheck                     # Strict TypeScript 7 checks across all 12 targets
npm test                              # Engine, converter & authority protocol unit tests
npm run test:ui                       # 189 QUnit UI tests inside Electron (rebuilds dev UI)
npm run build                         # Restore production UI after test:ui
npm run smoke                         # Electron startup & GPU feature status check
npm run smoke:renderer                # Hardware WebGPU + SwiftShader WebGL shader/pixel smoke
npm run smoke:oamod                   # Retail .oamod + Troika HUD + world parity smoke
npm run smoke:game                    # Bates Mansion + townmap + doors + checkpoints + pause
npm run smoke:workshop                # Full bundled workshop loop
npm run verify:beta2-campaign         # 11-stage 2-player co-op campaign verification
npm run benchmark:coop                # 4-player + observer authority tick latency gate (<= 50 ms p95)
```

For live visual gameplay QA (captures 20 full-screen WebGPU PNGs across launcher, chargen, HUD, combat, modals, and world map):

```sh
node scripts/with-local-tmp.mts node scripts/launch/retail-oamod-launch.cts \
  --smoke-game --smoke-rc1-hud \
  --game-screenshot=local-data/research/visual-audit
```

---

## Visual Parity & Synchronized Video + MicroProfiler Tooling

- **`800×600` Original-Engine (`Arcanum.exe` 1.0.7.4) Parity Suite:** Run `node scripts/with-local-tmp.mts node scripts/playtest/playtest.mts parity-suite --out-dir oracle-scorecard` to capture matched `800×600` WebGPU screens and generate 3-panel pixel-diff triptychs against verified Wine Oracle captures (**`87.64%`** average UI chrome match across 10 live in-game screens: `pause` `97.23%`, `inventory` `91.30%`, `character` `88.67%`, `hud` `87.35%`, `spells-drum` `86.53%`, `logbook` `86.47%`, `spells` `86.29%`, `schematics` `85.77%`, `saves` `85.57%`, `tech` `81.38%`, plus pre-game `mainmenu` `97.63%`).
- **Synchronized Gameplay Video (`.mp4`) + 3-Lane MicroProfiler:** Toggle **`● REC`** on the bottom Dev Toolbar (or use `playtest.mts record-start` / `record-stop` / `record-analyze --extract-spikes`) to stream live composited WebGPU + `#gui` frames directly into `ffmpeg` alongside clock-aligned `renderer`, `authority`, and `host` MicroProfiler traces, mapping every frame/tick spike to its exact video timestamp and extractable keyframe PNG.

---

## Documentation Structure

Browse the full **[Documentation Index](docs/README.md)** or jump straight to key guides:

| Category                         | Key Documents                                                                                                                                                                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vision & Milestones**          | [Game Pitch](docs/GAME_PITCH.md) · [Feature Roadmap](docs/FEATURE_ROADMAP.md) · [First Beta](docs/FIRST_BETA.md) · [RC1 Checklist](docs/RELEASE_CANDIDATE_1.md)                                                                               |
| **Development & Stack**          | [Development Guide](docs/DEVELOPMENT.md) · [Dependencies](docs/DEPENDENCIES.md) · [MicroProfiler](docs/MICROPROFILER.md) · [Modding & `.oamod`](docs/MODDING_FORMAT.md)                                                                       |
| **Parity & Reverse Engineering** | [Wine + Ghidra Oracle](docs/ORACLE.md) · [Original Formats Audit](docs/re/ORIGINAL_FORMATS.md) · [ART Import](docs/ART_IMPORT.md)                                                                                                                |
| **Core Gameplay**                | [Combat](docs/COMBAT.md) · [Magick / Item Spells](docs/re/ORIGINAL_ITEM_SPELLS.md) · [Tech Disciplines](docs/TECHNICAL_DISCIPLINES.md) · [AI Architecture](docs/AI.md) · [Dialogue & Quests](docs/DIALOGUE_QUESTS.md) · [Barter](docs/BARTER.md) |
| **History & Governance**         | [Project History](docs/HISTORY.md) · [Changelog](CHANGELOG.md) · [Authors](AUTHORS.md) · [Third-Party Notices](THIRD_PARTY_NOTICES.md)                                                                                                        |

---

## Repository Layout & Tech Stack

**Stack:** TypeScript `7.0.2` · Electron `45.7.0` · PixiJS `8.23.0` (WebGPU / WebGL2) · Ember `7.5.0` · Vite `8.4.4` · Node `24 LTS` (exact versions pinned in [package.json](package.json)).

| Path                             | Purpose                                                                                              |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `app/`                           | Ember application, Troika sprite HUD bridge, bitmap fonts, and UI components                         |
| `ember-electron/`                | Electron main/preload, secure `serve://`/`asset://` protocols, and smoke harnesses                   |
| `@openarcanum/agate/`            | AGate engine: WebGPU/WebGL PixiJS renderer, authoritative server, AI, combat, scripting              |
| `@openarcanum/asset-converter/`  | Retail Arcanum 1.0.7.4 DAT/ART/MES/SEC/SCR/DLG converter and `.oamod` packager                       |
| `@openarcanum/original-formats/` | Shared bounded binary readers for original Arcanum file formats                                      |
| `@openarcanum/asset-db/scripts/` | Authored TypeScript client GUI window definitions                                                    |
| `scripts/oracle/`                | Local Wine 11.0 + Ghidra 12.1.4 original-game parity harness                                         |
| `examples/`                      | Open-source bundled workshops (`inventory`, `perception`, `combat`, `travel`, `economy`, `creation`) |
| `docs/`                          | Architecture notes, original-game parity specs, milestones, and [full docs index](docs/README.md)    |

---

## History and Archival Links

OpenArcanum began with Gabriel Max's **Object Pascal / DirectDraw** prototype in **late 2008**, followed by a **C++ / Qt / Lua / OpenGL** engine in **2009** within the _ArcanumAlive_ project. Development resumed in **2017**, with the **JavaScript / Electron** rewrite publicly announced in **January 2018**. Active development resumed on **October 11, 2026**, migrating the entire codebase to **TypeScript 7**, unifying the monorepo, adding a server-authoritative multiplayer core, and moving rendering to **PixiJS v8 WebGPU**.

See [docs/HISTORY.md](docs/HISTORY.md) for the full source provenance and monorepo import history, and the [author's 2017 retrospective](https://forums.arcanumclub.org/topic/11952-the-openarcanum-continues-after-5-year-break/) for the early _ArcanumAlive_ stages.

### Articles and development posts

| Date       | Article                                                                                                                                                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2010-10-14 | [A few interesting things — Free Gamer](https://freegamer.blogspot.com/2010/10/few-interesting-things.html?m=0): independent coverage of ArcanumAlive / OpenArcanum and its Linux port.                    |
| 2011-05-14 | [Arcanum Co-Op, Engine Conversions, and more! — GOG](https://www.gog.com/forum/arcanum_of_steamworks_and_magick_obscura/arcanum_co_op_engine_conversions_and_more/page1): contemporary community overview. |
| 2017-07-14 | [The OpenArcanum continues after 5 year break — Arcanum Club](https://forums.arcanumclub.org/topic/11952-the-openarcanum-continues-after-5-year-break/): author retrospective and return to development.   |
| 2018-01-29 | [OpenArcanum Project - This year! — Terra-Arcanum](https://terra-arcanum.com/forums/threads/openarcanum-project-this-year.23213/): JavaScript rewrite announcement, updated February 4.                    |
| 2018-11-21 | [OpenArcanum - A new UI on the way — Arcanum Club](https://forums.arcanumclub.org/topic/12031-openarcanum-a-new-ui-on-the-way/): second UI iteration.                                                      |

### Historical demos

| Date / date basis            | Video                                                                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 2009-06-12, title            | [ArcanumAlive Preview - 12.6.2009](https://www.youtube.com/watch?v=40OmKwXGO28)                                                         |
| July 2009, author timeline   | [MultiArcanum - Preview video 1](https://www.youtube.com/watch?v=HTpTD2GOHUM) — related multiplayer campaign work.                      |
| 2009-11-29, title            | [OpenArcanum - Preview 29.11.2009](https://www.youtube.com/watch?v=Vw9Pwz13QjA)                                                         |
| August 2012, author timeline | [Arcanum Multiplayer - Testing new features of MatchMaker2](https://www.youtube.com/watch?v=p_jJqyIzcUA) — related multiplayer tooling. |
| 2018-02-02, YouTube metadata | [OpenArcanum - Web UI tech preview](https://www.youtube.com/watch?v=JR0XN1dRaoU)                                                        |
| 2018-11-14, YouTube metadata | [OpenArcanum - UI v2 Preview](https://www.youtube.com/watch?v=y4hRS9s3w1Q)                                                              |

### Archival fundraising and websites

The following pages are historical references, not a current fundraising announcement:

- [FundRazr: OpenArcanum - A steampunk RPG game revival](https://fundrazr.com/campaigns/21KG59), credited to Libor Gabriel Max, with a [February 12, 2018 development update](https://fundrazr.com/stories/aDCXb8).
- [Gabriel Max's OpenArcanum Patreon page](https://www.patreon.com/gabriel_max/about), historically linked as [patreon.com/libor_max](https://www.patreon.com/libor_max).
- [ArcanumAlive website](http://arcanum.game-alive.com/), [original development forum](http://arcanum.game-alive.com/forums/viewforum.php?f=19), [Facebook page](https://www.facebook.com/ArcanumAlive/), and [restoration of Sierra's Arcanum website](http://arcanum1.game-alive.com/).

---

## License and Credits

Project-authored source is licensed under the **GNU General Public License, version 3 or any later version** (`GPL-3.0-or-later`); see [LICENSE](LICENSE). Third-party components retain their own licenses and notices; see [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md).

OpenArcanum was created by **Gabriel Max** (historically posting as _Crypton_ within _ArcanumAlive_). Additional contributors and upstream acknowledgments are listed in [AUTHORS](AUTHORS.md). _Arcanum: Of Steamworks and Magick Obscura_ and its original game content belong to their respective owners.
