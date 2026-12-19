# Local reference game and reverse-engineering workflow

The **oracle** is the locally running original game, plus repeatable setup,
inputs, captures and observations. It is a source of evidence for OpenArcanum's
rules and presentation. It does not automatically decide whether a behavior is
correct, and it is not an Oracle database or Java product.

## Local installation

The October 12, 2026 workstation setup uses these private installations:

| Tool           | Installed version                         | Verification                                                                                                                              |
| -------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Wine           | 11.0 Staging, Fedora `11.0-3.fc44`, WoW64 | Official Fedora packages; all 57 downloaded RPM signatures passed. PE32 command prompt and Notepad executed.                              |
| Xvfb / xdotool | 21.1.24 / 3.20211022.1                    | Private authenticated X display, input and screenshot smoke passed.                                                                       |
| Ghidra         | 12.1.4                                    | Official release ZIP size and SHA-256 matched GitHub release metadata. Supplied PE import, analysis and entry-point decompilation passed. |
| JDK            | Eclipse Temurin 21.0.12.1+1               | Official release archive size and SHA-256 verified. Used by this Ghidra installation only.                                                |

Sources: [Fedora Wine](https://packages.fedoraproject.org/pkgs/wine/wine-core/fedora-44.html),
[Ghidra release](https://github.com/NationalSecurityAgency/ghidra/releases/tag/Ghidra_12.1.4_build),
[Temurin release](https://github.com/adoptium/temurin21-binaries/releases/tag/jdk-21.0.12.1%2B1).
Ghidra's bundled release instructions specify JDK 21; a host JRE alone is insufficient.

Everything lives under ignored `local-data/tools/` and `local-data/reference/`.
No sudo, system package installation or system Java change is required. The
Wine bootstrap currently targets **Fedora 44 x86_64** and uses installed native
libraries; it is not a portable Wine distribution. Other hosts need an adapted
bootstrap. The engine's Windows/Linux/macOS targets are separate from this
Linux reference harness.

From the repository root:

```sh
bash scripts/oracle/install-wine.sh
python3 scripts/oracle/install-ghidra.py
scripts/oracle/wine.sh --version
scripts/oracle/ghidra.sh                 # opens Ghidra's GUI
```

Releases are pinned for reproducibility. Updating them is a deliberate tool
change, followed by a new execution/capture check. Provenance records under
`local-data/tools/{wine,ghidra,jdk}/` retain source URLs, versions and digests;
Wine also retains signature logs and package-level metadata. Interrupted Ghidra
extractions are preserved and retried through a staging directory.

The runner needs Python 3.12+, Pillow, `cp`, `xauth`, `xdpyinfo`, and ImageMagick
`import`. The manual converter needs Python 3.11+ and Poppler's `pdfinfo`,
`pdftotext` and `pdftoppm`. These dependencies are present on the tested host.

## Preserve and identify the supplied game

```sh
python3 scripts/oracle/oracle.py init --source ../Arcanum
python3 scripts/oracle/oracle.py verify-source
```

Initialization hashes every original file, creates an independent working copy
at `local-data/reference/oracle/game/`, and verifies the copy before changing
its configuration. It refuses an implicit overwrite. Reflinks may share storage,
but are copy-on-write; hard links are not used. Saves and configuration generated
by Wine belong to the working copy. The original source remains untouched.

The supplied installation contains **4,305 files** and three executable variants.
Its `Version.txt` reports 1.0.7.4 while its readme reports 1.0.6.4. Executable and
loose-file dates also differ. Treat it as a fingerprinted **user-supplied build**,
not an independently verified pristine retail release. Select a declared
compatibility profile before interpreting a difference as an engine bug.

Only the working-copy configuration is normalized: brightness 0, object lighting
on, shadows off, splash 0. `working-copy.json` records these values and executable
hashes; `source-manifest.json` records the original inventory. Also record any
later in-game option changes with a scenario. A post-run `verify-source` checks
that the original still matches the baseline.

## Launch, observe and capture

```sh
python3 scripts/oracle/oracle.py launch
python3 scripts/oracle/oracle.py capture menu --note 'Main menu after intro'
python3 scripts/oracle/oracle.py input --key Escape
python3 scripts/oracle/oracle.py input --key s
python3 scripts/oracle/oracle.py capture single-player
python3 scripts/oracle/oracle.py input --click 405 160
python3 scripts/oracle/oracle.py stop
python3 scripts/oracle/oracle.py verify-source
```

Observe the frame before choosing the next action; loading and movie duration
are not fixed waits. `s` opens Single Player from the main menu, and `n` opens
the new-game choice from its submenu. Input accepts xdotool key names/chords.
Clicks use 800×600 reference coordinates and hold the button long enough for
the original's frame-polled input. Matching Xvfb and Wine desktop dimensions
corrected cursor alignment; Single Player and New Game clicks were verified.
Check the resulting capture rather
than treating successful input submission as proof of a game action.

For relative-pointer games the private-display input tool also accepts bounded
movement and a click without an absolute pointer warp:

```sh
node scripts/with-local-tmp.mts python3 scripts/oracle/oracle.py input --move-relative -10 160
node scripts/with-local-tmp.mts python3 scripts/oracle/oracle.py input --click-current
```

Each movement is limited to ±800 horizontally and ±600 vertically. The options
are mutually exclusive with key/absolute-click commands and require the same
live, authenticated oracle session. The default `x11` backend uses xdotool.
The first 2026-11-07 X11 attempt reached character selection but did not advance
it reliably. Preserve that failed attempt when comparing later results.

### Native input for the original software cursor

Use `--backend win32` when the original's relative cursor does not follow X11
pointer warps. Observe the frame, send a small relative movement, then inspect
the cursor before clicking:

```sh
node scripts/with-local-tmp.mts python3 scripts/oracle/oracle.py input --backend win32 --key Escape
node scripts/with-local-tmp.mts python3 scripts/oracle/oracle.py capture menu
node scripts/with-local-tmp.mts python3 scripts/oracle/oracle.py input --backend win32 --move-relative 0 -70
node scripts/with-local-tmp.mts python3 scripts/oracle/oracle.py capture hover
node scripts/with-local-tmp.mts python3 scripts/oracle/oracle.py input --backend win32 --click-current
```

Relative deltas are input units, not screenshot pixels. Medium deltas moved the
software cursor about twice as far in the observed Wine configuration. The
example is not a universal calibration. Absolute `--click X Y` is rejected by
this backend. Keys support letters, digits, F1–F12, arrows, Escape, Return, space
and Tab; key chords are not supported. A supported key name does not imply that
the current game screen binds it to an action.

`scripts/oracle/win_input.py` generates a small owned PE64 helper without a
native compiler. It joins the recorded `OpenArcanumOracle` Wine desktop and
uses normal User32 input, without changing game memory or the supplied EXE.
Its 40-byte x64 `INPUT` records follow Microsoft's
[INPUT layout](https://learn.microsoft.com/en-us/windows/win32/api/winuser/ns-winuser-input)
and [SendInput contract](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput).
The matching `Arcanum.exe` window must be foreground before an action starts.
Clicks and keys always attempt their paired release, including when the press
itself changes focus. Requests containing an unmatched press/release reject.

Each request creates an exclusive directory in `local-tmp/scratch/oracle-input/`
with `input.exe`, `result.bin`, `request.json` and a Wine log. The helper claims
its result file with `CREATE_NEW` before sending input, so replaying that helper
cannot inject it twice. The runner requires an actual native receipt: status0
means every event was queued; status2 refuses a missing/nonforeground game
window; status3 reports incomplete queue insertion. Router exit0 alone is not
success. Timeouts and missing receipts require investigation before another
action. Screenshots establish the observed game response separately.

On 2026-11-07, native input advanced character selection, completed Virgil's
introductory dialogue, recruited him and created a genuine F7 quicksave. The
final paired-release helper then passed a clean restart, both movie skips,
Single Player and Last Save, reaching the Crash Site with “Game Loaded
Successfully.” A missing-window request returned status2 with `queued:false`.
A temporary diagnostic `MouseWarpOverride` value was removed before the clean
restart; native input requires no such override. The latest focused run passes
23 Python oracle/input tests. This establishes reference input and save/reload;
it does not establish a matched original-versus-engine Door interaction.

Private evidence: `local-data/test-results/2026-11-07-npc-native-portal-wall3150-qa.json`,
captures ending `portal-wall-final-single` and `portal-wall-final-gameplay`, and
`local-tmp/scratch/npc-native-portal-wall-root-2026-11-07/live3152/`.
The UI-created save is backed up separately under `oracle-save3147/` in that
scratch root. Do not overwrite it when preparing the next comparison scene.

The verified launch sequence reached the crash site with predefined character
Merwin Tumblebrook and Virgil's opening dialogue. Captures are retained under
`local-data/reference/oracle/captures/`; the local `smoke-report.json` records
the evidence and remaining limits. This proves a reference-game startup path,
not a complete campaign run.

The default is `Arcanum.exe -no3d -doublebuffer` inside an 800×600 Wine virtual
desktop on its own 800×600 Xvfb display. A private Xauthority cookie protects the
display, and X TCP listening is disabled. Captures never read the user's desktop.
This is process/display separation, not a VM or filesystem security sandbox;
Wine still runs with the current user's filesystem permissions.

`--exe Arcanum-w.exe` and `--exe Arcanum_window.exe` select supplied variants and
record their own hashes. They are not interchangeable reference profiles.
The supplied primary executable's `-window` mode produced a blank client in the
tested virtual desktop; it is not the default. Audio fidelity, all executable
variants and full campaign stability have not been validated.

Each PNG gets JSON metadata with UTC time, SHA-256, dimensions, executable hash,
launch flags and session identity. Input goes to `actions.jsonl`. `wine.log` and
`xvfb.log` contain launch diagnostics. The Wine log retains errors and warnings
except high-volume DirectDraw/performance warnings; it does not enable trace
logging. Initial prefix setup produced OLE/setup/driver diagnostics. The final
gameplay launch logged a `wineboot` error for `winemenubuilder.exe`, which is
deliberately disabled to prevent desktop integration; no additional error-tagged
messages appeared during the observed startup and opening dialogue. A successful
frame is not a claim of an error-free Wine log. Loose-file lookup
warnings can be ordinary archive fallbacks; investigate observable failures.

`stop` kills and waits for only the dedicated Wine prefix, then terminates the
recorded Xvfb only if PID, start time, UID and command arguments still match.
It also works after a display crash. An existing session record must be cleaned
up before relaunch; no blanket `pkill wine` is used. Logs survive a stop but are
replaced on the next launch; retain a scenario's logs in a new private folder if
they need to accompany its captures.

## Compare matched scenes

Capture OpenArcanum separately with its existing local smoke command:

```sh
npm run smoke:game -- --show \
  --game-smoke-report=local-data/test-results/game.json \
  --game-screenshot=local-data/test-results/game.png
python3 scripts/oracle/oracle.py compare \
  local-data/reference/oracle/captures/REFERENCE.png \
  local-data/test-results/game.png \
  --reference-box 0 0 640 400 --implementation-box 0 0 640 400
```

Replace filenames and crop rectangles with observed, corresponding regions.
The comparator refuses unequal dimensions instead of rescaling original art.
It saves both crops, a difference image, source hashes, threshold, changed-pixel
fraction and mean RGB error. Differences above the default per-channel threshold
of 8 count as changed. These are visual aids, not a gameplay verdict.

Match map, actor position, camera, zoom, roof state, lighting, time, graphics
options and UI crop. Animated fire, cursor position and gamma can dominate a
pixel score. No matched Bates original-versus-OpenArcanum save/camera baseline
has been established yet; the existing engine smoke and reference launch are
separate checkpoints.

For each rules scenario, record an ID, manual page, executable/content hashes,
save/character setup, options, action sequence, expected observations, actual
outcome and known deviations. Prefer owned synthetic fixtures in public CI;
keep original saves, art, manual text and captured content private. Server-state
assertions must accompany client screenshots as authority moves to the server.

## Analyze executable copies with Ghidra

```sh
python3 scripts/oracle/oracle.py ghidra
scripts/oracle/ghidra.sh
```

The headless command imports the working-copy executable into an ignored Ghidra
project and runs `ExportOracleSummary.java`. It produces a program summary and
entry-point C pseudocode under `local-data/reference/oracle/analysis/`. Repeated
successful runs reuse the report; interrupted/failed attempts retain diagnostics
and can retry in a fresh project. Open the reported `.gpr` in the GUI for further
analysis; GUI settings, Java preferences, cache and temporary files stay local.

The primary supplied binary was identified as x86 little-endian PE32, Windows
compiler profile, image base `0x00400000`. Automatic analysis found **4,620
functions** and decompiled entry `0x00589f33`. Ghidra reported an invalid debug
directory pointer and an unrelated decompilation-flow warning; analysis and the
entry-point smoke still succeeded. Automatic function boundaries and recovered
names are leads, not verified behavior or proof that every function decompiles.

Start investigations from a reproducible observation and relevant imported
data/strings. Record executable hash, address/RVA, input structure, callers and
supporting traces before assigning meaning to a routine. Keep recovered code in
private analysis outputs; implement independently authored rules and document
observations in source. This workflow does not modify the original executable.

## Read and regenerate the manual

```sh
python3 scripts/oracle/convert-manual.py ../manual.pdf
# Reuse page images only when source hash, count and DPI still match:
python3 scripts/oracle/convert-manual.py ../manual.pdf --reuse-facsimiles
```

Open [searchable HTML](../local-data/reference/manual/manual.html) or
[Markdown](../local-data/reference/manual/manual.md). Both link one-based
**physical PDF pages** through `page-001` … `page-187`; printed page labels can
differ. The [pitch](GAME_PITCH.md) and [roadmap](FEATURE_ROADMAP.md) use these
physical-page references.

This supplied PDF includes rotated printer spreads and crop boxes. Raw
`pdftotext` repeats hidden neighboring content, so the converter uses visible
word geometry before reflowing paragraphs. The conversion retained 51,490
visible PDF words across 187 pages, reconstructed 34 shortcut rows and preserved
all 187 original-page images. Raster spell tables, illustrations and decorative
drop capitals remain in facsimiles; no guessed OCR is inserted. An extraction
manifest records source/output hashes, page counts and text accounting. The
source PDF is never modified. Static HTML structure and source/image samples
were checked; live browser interaction has not been verified.

Converted manual content and its page images remain ignored local reference
material. Only the reusable conversion script and our authored design documents
belong to the source publication.

## Harness checks

```sh
python3 -m unittest discover -s scripts/oracle -p 'test_*.py'
python3 -m py_compile scripts/oracle/*.py
for oracle_script in scripts/oracle/*.sh; do bash -n "$oracle_script" || break; done
```

These checks complement real Wine execution, captured reference screens and
Ghidra import/decompilation. They do not establish campaign compatibility or
complete reverse-engineering coverage.

## Shrouded Hills reference save, 2026-11-07

The native Win32 input backend has now advanced the original game from the
Crash Site to Shrouded Hills using normal gameplay. Town-map waypoints,
encounters, altar/exit dialogue and world-map travel are witnessed. F7 reports
Save completed in town beside the well with Virgil. At this stage the working
copy's Last Save loaded Shrouded Hills; the later Temple save below is now
current. No game-memory, executable or
saved-pose edits were used.

Three separately hashed four-file save stages remain private: the initial
Merwin/Virgil save (`oracle-save3147`), the post-tutorial save (`oracle-exit3154`)
and the town save (`oracle-town3154`). The latter two are under
`local-tmp/scratch/npc-native-portal-arrival-root-2026-11-07/`; the initial stage
is under the preceding `npc-native-portal-wall-root-2026-11-07/` directory.
Preserve these baselines before making later normal in-game saves.

The audit verifies 76 native input receipts against the current helper source,
74 capture hashes,147 terminal UI receipts and all three save manifests. The
session is stopped, both recorded Wine/Xvfb PIDs are absent, and no live session
file remains. One Wine error-tagged line concerns the disabled winemenubuilder;
the complete log is retained. This is a reusable reference setup, without a
matched Door comparison or campaign-completeness claim.

Private audit:
`local-data/test-results/2026-11-07-npc-native-portal-arrival3160-oracle.json`.
The final `verify-source` check passes for all 4,305 supplied original files.

## Temple Door reference save, 2026-11-07

Normal Win32 input loaded the preserved Shrouded Hills town save, cleared the
town-map waypoint and walked to the church with Virgil. A capture identifies
the hovered object as Temple Door. Clicking it entered the Temple interior;
F7 reported Save completed both before entry and inside. The working copy's
**current Last Save is the Temple interior**, not the earlier town scene.
No game-memory, executable or saved-pose edits were used.

The two new four-file save stages are preserved separately as
`oracle-temple-before3176/` and `oracle-temple-interior3176/` under
`local-tmp/scratch/npc-native-portal-approach-root-2026-11-07/`, each with a hashed
manifest. Earlier tutorial and town baselines remain untouched. The session's
logs and action stream are archived in `oracle-session3176/` alongside them.

Audit3193 verifies 31 native input requests against the current helper, 29 capture
hashes, 56 successful UI receipts and both save stages. One unsupported Home-key
request was refused before native input. The session is stopped and its
Wine/Xvfb processes have ended. One Wine error-tagged line concerns the disabled
winemenubuilder; the full log is retained. This is a player/map-transition
reference, separate from the server NPC ordinary-Door task. It establishes no
matched NPC interaction, animation timing or pixel parity.

Private audit:
`local-data/test-results/2026-11-07-npc-native-portal-oracle3193.json`.
