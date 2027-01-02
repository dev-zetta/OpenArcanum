# Local execution

- Use `local-tmp/` for process scratch, temporary fixtures and transient logs.
  `/tmp` is a RAM-backed tmpfs on this host. Do not put test worlds, bundles,
  extraction output or diagnostic logs there.
- Launch commands with `node scripts/with-local-tmp.mts <command> ...`, or
  `npm run local -- <command> ...`. This sets `TMPDIR`, `TMP`, `TEMP` and Java's
  `java.io.tmpdir` for the command and all descendants. For example:
  `npm run local -- npm test` and `npm run local -- npm run build`.
- Root and workspace npm scripts route every command through this launcher;
  direct Electron launches re-enter it too. Keep that automatic routing when
  adding scripts. Other ad hoc commands still need the explicit launcher.
- Store transient logs in `local-tmp/logs/`. Keep durable verification receipts
  in the existing ignored `local-data/test-results/` or `local-data/research/`.
- Run memory-intensive builds, full test suites, Electron sessions and Ghidra
  exports sequentially. Do not start another heavy job while one is live.
- The launcher caps Node heaps at 2 GiB and Linux writable anonymous allocations
  at 8 GiB per process using `prlimit`, inherited by descendants, with core dumps
  disabled. These are per-process limits, not an aggregate job limit. Do not
  bypass them or retry an allocation failure without investigating the cause.
  Local server children strip inherited preload/debug settings but must retain
  an explicit heap cap, including a smaller cap selected for diagnostics.
  They also cap the young generation at 8 MiB and preserve a smaller numeric
  ceiling selected by the parent. Arbitrary inherited Node options stay stripped.
  The 2026-10-16 OOM killed a `MainThread` child with about 87 GiB anonymous RSS;
  moving scratch files alone does not prevent that failure.
- Diagnose focused test failures one file or named case at a time. Start with
  a 512 MiB Node heap and a 1 GiB data limit inside the launcher, plus a short
  timeout; stop on failure and inspect the local log before another run.
- Run client test files that bundle `ClientEngine` in separate fresh Node
  processes, sequentially. Combining several of these fixtures with
  `--test-isolation=none` exhausted the capped esbuild process on 2026-10-20;
  the same files pass individually at the existing limits. Keep those limits
  and release each file's bundles by ending its process.
- Run `authority-original-nearby-actors.test.cts` one named case per fresh
  process with `--test-name-pattern`. The combined ten-case run on 2026-10-21
  reached the 1 GiB data cap after nine passes (observed VmData 1048248 KiB),
  while all ten cases passed separately without raising the limits. Preserve
  the same 512 MiB heap and 8 MiB semi-space limits; the failed combined run
  is diagnostic evidence, not a complete test pass.
- Also run the source current-AID, Editor admission and PC/NPC motion fixture
  files in separate fresh Node processes. Combining five source fixture bundles
  with `--test-isolation=none` hit the same 1 GiB data cap on 2026-10-20. The
  isolated idle-checkpoint file passed unchanged at 512 MiB/8 MiB and 1 GiB data;
  its observed Node VmData peaked at 712272 KiB. Keep the caps and end each
  process to release its bundle and fixture graphs.
- Run `authority-runtime-references.test.cts` one named case per fresh Node
  process too. Its combined run on 2026-11-10 terminated with a semi-space
  allocation failure at the focused limits. Six selected cases, including the
  first failing case, passed separately with unchanged limits. Keep the failed
  combined run as diagnostic evidence; it is not a complete test pass.
- Run `original-pc-motion-content.test.cts` one named case per fresh process
  with `--test-name-pattern`. Its combined run on 2026-11-09 aborted with a
  NewSpace allocation failure after 24 passes under the focused limits. All
  37 cases passed separately with the same 512 MiB heap, 8 MiB semi-space and
  1 GiB data limit. Preserve the incomplete run as diagnostic evidence.
- Run `authority-source-ground-planning-image.test.cts` one named case per
  fresh process too. Its combined run on 2026-10-23 accumulated many genuine
  map fixtures and reached the 1 GiB data cap (VmData 1048300 KiB), despite a
  roughly 255 MiB live heap. Preserve the 512 MiB heap, 8 MiB semi-space and
  1 GiB data limits; do not retry the combined file with larger caps.
- Run `authority-source-ground-order.test.cts` one named case per fresh process
  as well. Its 57-case combined run on 2026-10-23 reached the same data limit
  after 53 passes (`std::bad_alloc`; last sampled VmData 1035600 KiB). The
  preceding successful run already sampled 1036700 KiB. Keep the same limits
  and end each fixture process before starting the next case.
- Run `authority-spatial-journal.test.cts` one named case per fresh process.
  Its combined run on 2026-11-26 failed on young-object promotion under the
  focused limits. All 19 cases passed individually at the same limits.
- For larger import diagnostics, also constrain the young generation with
  `--max-semi-space-size=8`. On this host, Node's default young-generation
  reservation can exhaust the 1 GiB data limit while RSS and live heap are
  much smaller. Inspect `VmData` and V8 heap statistics before changing limits;
  release already-recorded audit graphs instead of retaining duplicate worlds.
- Full original-data scenes use the launcher's existing 8 GiB data ceiling;
  keep a smaller 512 MiB heap when sufficient. The 2026-10-27 ammunition scene
  exceeded the focused 1 GiB data ceiling in both the old and new engine before
  constructing the ammunition owner. Node reserved about 512 MiB of mostly
  nonresident writable JIT address space. The complete 3,420-entity load/restore
  passed at 512 MiB heap/8 MiB semi-space under the standard data ceiling, with
  about 633 MiB sampled RSS. Keep focused tests at their existing 1 GiB limit.
- Long original-data clock loops must yield an event-loop job between frames
  (for example `await new Promise(resolve => setImmediate(resolve))`), matching
  production ticks. A 600-frame synchronous loop on 2026-11-04 retained WeakRef
  planning keep-alives and exhausted 512 MiB. The same 600 frames pass with job
  boundaries under the unchanged cap. Do not increase limits to hide this.
- Run `authority-source-technical-degrees.test.cts` one named scenario per fresh
  process with `--test-name-pattern`. Its combined2026-11-14 run exhausted the
  512 MiB test heap after repeated genuine checkpoint graphs. Keep the existing
  heap, semi-space and data caps; retain the combined failure as diagnostic
  evidence and verify discipline, mixed, manual and restore cases independently.
- Live Source frames use `advanceSimulationAsync`, which also yields real
  event-loop jobs between fully committed common animation boundaries. Keep
  the same clock and lane order; do not yield inside a transaction. The
  2026-11-06 replay exhausted 512 MiB when 29 native boundaries shared one job,
  and completed them under the same cap with committed-boundary yields.
  Await async frames in real-scene harnesses. Mutation commands, pause and
  checkpoints must wait for an active frame; shutdown must close its generator
  before disposing its World. Synchronous helpers remain for bounded tests.
- Never pass pooled entities, components, managers, sectors or maps directly to
  equality assertions. Their linked graphs can make assertion diagnostics
  exhaust memory. Assert reference identity as a boolean with a short message;
  compare bounded scalar projections when checking structure.
- Inspect `local-data/test-results/2026-10-16-memory-diagnostic/report.json`
  before resuming the interrupted source-member test. Its empty log and a
  `timeout` process preceding the OOM victim make that test suspect, but the
  victim's exact command is unconfirmed. Any diagnostic rerun must be isolated,
  bounded by the launcher and `timeout --kill-after=5s`, with small log output.
- Preserve required operating-system IPC paths such as `/tmp/.X11-unix`;
  they are not scratch data to relocate.
- Do not delete or move unrelated `/tmp` contents or active process files.

# Live Visual Gameplay Testing & Parity Loop

- **Never rely on headless tests alone** when changing gameplay, UI/HUD,
  rendering, lighting, occlusion, animations, dialogue, combat, or input.
  Unit tests and headless smokes verify state transitions, not visual fidelity.
- **Capture and visually inspect live WebGPU frames every time:**
  - Run `node scripts/with-local-tmp.mts node scripts/launch/retail-oamod-launch.cts --smoke-game --smoke-rc1-hud --game-screenshot=local-data/research/<date>-<topic>`
    (or the targeted `--smoke-*` scenario with `--game-screenshot=...` and
    `--show` for native pointer/keyboard input).
  - Open and **visually inspect** the captured PNGs (world, lighting, sprite
    anchors/z-order, HUD chrome, bitmap fonts, portraits, modals, combat,
    dialogue, and overlays) to catch visual defects before declaring done.
  - Keep all captured PNGs and audit notes inside ignored
    `local-data/research/<date>-<topic>/`.

# UI Localization (i18n) Parity

- **Never hardcode user-facing UI strings:** Every new or edited label, button,
  tab, modal title, help text, or cyclic option value in Ember templates
  (`app/pods/**/*.hbs`) or GUI renderers (`app/lib/gui-bridge/**`) must go
  through `t(...)` / `translateOptionValue(...)` in `app/lib/i18n.ts` and react
  immediately to `onLocaleChange(...)` (keeping canonical English values
  internally where gameplay or persistence logic compares them).
- **Keep all 24 EU locales complete:** Whenever adding a key to
  `app/lib/locales/en.json`, add matching translations to all 24
  `app/lib/locales/*.json` files and verify `ember-electron/tests/ui-locales-completeness.test.cts`.
- **Visually verify live language switching:** When modifying menus, Options,
  or HUD text, switch the language live to a non-English locale with diacritics
  (e.g., `Čeština`) and inspect the rendered screenshot for immediate updates,
  font glyph rendering, and zero text clipping or overflow.
- **Validate against the original game side-by-side:** For every UI surface,
  visual effect, or gameplay mechanic being implemented or fixed, capture the
  matching state in the Wine 11.0 Oracle (`scripts/oracle/oracle.py capture` /
  `compare`) and cross-check rules/coordinates in Ghidra 12.1.4.

# Original-Game Parity Validation (Ghidra + Wine Oracle)

- Whenever implementing, auditing, or claiming completeness for Arcanum UI
  windows, widgets, coordinates, states, menus, or gameplay mechanics, always
  validate against the locally installed original game using **both**:
  1. **Ghidra 12.1.4** (`scripts/oracle/ghidra.sh --headless`) against the
     pre-analyzed project at
     `local-data/reference/oracle/ghidra-projects/Arcanum-a07f9ac1bb5a.gpr`
     (pass `-noanalysis` for fast queries/decompilation).
  2. **Wine 11.0 Oracle** (`scripts/oracle/oracle.py`) running the fingerprinted
     working copy of `Arcanum.exe` in an isolated 800×600 Xvfb desktop, using
     `--backend win32` for native cursor/key input and `capture` / `compare`
     for side-by-side visual verification.
- Never claim UI or mechanics completeness from OpenArcanum screenshots or
  converted `.oamod` sprites alone. Record executable SHA-256, Ghidra function
  addresses/XREFs, and Wine capture filenames/hashes as evidence in
  `local-data/research/<date>-<topic>/`.
- If Ghidra or Wine are ever missing on a host, install them locally inside
  ignored `local-data/tools/` (never system-wide) via:
  - `python3 scripts/oracle/install-ghidra.py`
  - `bash scripts/oracle/install-wine.sh`
  - `python3 scripts/oracle/oracle.py init --source ../Arcanum`
- Never commit decompiled retail C, Ghidra project databases, Wine saves, or
  captured retail screenshots; keep all private evidence under ignored
  `local-data/reference/` and `local-data/research/`.
- Always run `python3 scripts/oracle/oracle.py stop` and
  `python3 scripts/oracle/oracle.py verify-source` after a Wine oracle session.
- See `docs/ORACLE.md`, the workspace skills
  `../.agents/skills/arcanum-oracle-audit/SKILL.md` and
  `../.agents/skills/openarcanum-smoke-verify/SKILL.md` (including the
  data-to-pixels rule and `npm run verify:retail-invariants` live gate), and the
  local stdio MCP server `scripts/oracle/oracle-mcp-server.mts`.
