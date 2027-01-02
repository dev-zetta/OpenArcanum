# Electron shell

The desktop source entry point is `ember-electron/main.cts`; TypeScript 7 emits
`dist-electron/main.cjs`. It uses Electron directly;
the former Ember Electron, Electron Compile, and Forge 5 launch chain is removed.
The root dependency is Electron 45.7.0, the stable release verified on 2026-12-14
against [Electron's release listing](https://releases.electronjs.org/release/v45.7.0).

Run from the repository root:

```sh
npm ci
npm start
```

`npm start` checks owned source and builds the engine, Ember UI, Electron host,
converter and authored GUI before launching. `npm run build:desktop` rebuilds
only the host. To launch an existing build with Node 24, use
`npm run start:built`; append `-- --devtools`
to open Chromium's developer tools. A normal launch opens a 1280 by 900 window.
Project npm scripts and the direct Electron launcher automatically use the ignored,
disk-backed `local-tmp/scratch/` directory and the project's memory limits.

The built UI is served from `dist` at `serve://app/`. The `asset://` protocol
serves converted local files beneath the `dataPath` resolved by
`config/project.cts`; set `OPENARCANUM_DATA_PATH` to select another local directory.
Relative paths in the configuration resolve from the repository root. Original
Arcanum archives still need conversion into the layout understood by this
prototype; selecting a game installation is not an import operation.

`npm run build:config` generates conventional `config/*.js` files and the Ember
build entry from checked TypeScript sources. These compatibility files are
ignored; edit `.cts` configuration and `ember-cli-build.mts`. Authored GUI sources
compile separately into `@openarcanum/asset-db/compiled-scripts/`.

Protocol paths cannot escape their roots through traversal or symlinks. Asset
lookups accept unambiguous case-insensitive matches to accommodate Windows asset
names and Chromium's URL host normalization. Missing assets return HTTP 404.
Only extensionless UI history routes fall back to `dist/index.html`.

## Renderer isolation

The Electron renderer runs with `nodeIntegration: false`,
`contextIsolation: true`, `sandbox: true`, and `webSecurity: true`. The page
has no `requireNode` bridge, no direct filesystem access, and no Node globals.
`@openarcanum/agate/dist/browser.mjs` bundles the client engine for Chromium
with browser shims for `Buffer`, `node:crypto` (SHA-256), `node:path`, and
`node:util`, and statically bundles the authored GUI definitions.

`preload.cts` runs inside Chromium's preload sandbox (requiring only
`electron`) and uses `contextBridge.exposeInMainWorld` to expose a frozen,
narrow `window.openArcanumDesktop` API backed by main-process IPC handlers
restricted to the main `serve://app/` frame:

- Local data-readiness checks (`openarcanum:data-status`) evaluated in the main
  process against its resolved `ProjectConfig`.
- Read-only local asset and ZIP-archive access (`openarcanum:asset-*`) confined
  strictly to `config.dataPath` via `MainAssetHost` (blocking traversal,
  external paths, symlink escapes, and writes).
- Client presentation script execution (`openarcanum:client-script-*`) hosted
  in the main process via `ClientScriptHost` against `config.scriptManifestPath`.
- Local authority lifecycle (`openarcanum:local-server-*`), MicroProfiler
  remote control/export (`openarcanum:microprofiler-*`), and read-only renderer
  PID diagnostics (`openarcanum:renderer-runtime`).

External window creation, webviews, navigation outside the application URL, and
other permission requests remain blocked. Recording uses the current
`getDisplayMedia` API: only the main application frame can request video of its
own application window, following a user gesture. Microphone and system audio
are not granted. The smoke check does not start recording. Deprecated engine
modal helpers require an explicitly configured host provider; see
[legacy adapters](../docs/LEGACY_ADAPTERS.md). Their presence does not enable
the old modal workflow in the playable game.

## Renderer smoke check

After building, run:

```sh
npm run smoke -- --smoke-timeout=15000 --smoke-report=local-tmp/logs/openarcanum-smoke.json
npm run local -- node --test --test-isolation=none ember-electron/tests/protocol-files.test.cts
```

The smoke run loads the actual built Ember application in a hidden window and
waits for its `[data-app-ready]` marker. It reports the optional
`[data-assets-state]` marker, the presence of AGate, uncaught renderer/main errors,
renderer console messages, and failed local protocol requests. The explicit
missing-data application screen can pass; game simulation and original campaign
completeness are not covered by this check. Renderer errors, process crashes,
load failures, and readiness timeouts produce exit code 1. The machine must have
a working graphical display (or an externally configured virtual display).

The result is printed as one `OPENARCANUM_SMOKE` JSON line, optionally saved to
the report file. A temporary Electron profile prevents the smoke check from
depending on a developer's existing browser storage. `test-main.cts` remains a
small compatibility entry point that enables this same smoke mode.

`npm run smoke:original-region` is an optional local-original-data check for a
verified Shrouded Hills sector and its Panarii temple. Select the private overlay
with `OPENARCANUM_DATA_PATH`, its compiled script manifest with
`OPENARCANUM_SCRIPT_MANIFEST`, and `OPENARCANUM_DEVELOPMENT_MAP=Arcanum1-024-fixed`.
Append `-- --show --game-lifecycle --game-smoke-report=local-tmp/logs/original-region.json`
for native input and host cleanup checks. It verifies 8,192 ground cells across
the two maps, 782 Facades, 601 static objects, 56 mobile records, four held items
outside loaded terrain, exact Sogg/armor identities, original entrance/return
scripts and checkpoint continuity. It needs the separately validated converted
overlay; it does not establish original dialogue, recruitment or campaign parity.

## Ember/QUnit tests

`npm run test:ui` builds the development UI (including `tests/index.html`) and
launches `node scripts/launch/electron-launch.cts --ui-test`. This mode loads the real
QUnit suite at `serve://app/tests/index.html` and waits for completion rather than
the application readiness marker. The test helper hooks QUnit in the page world
and reports assertion failures and final counts through
`window.openArcanumDesktop.reportUiTestsDone(...)`.

Use `--ui-test-timeout=60000` to change the timeout and
`--ui-test-report=local-tmp/logs/openarcanum-ui-tests.json` to save the JSON report. The
`OPENARCANUM_UI_TEST` result has exit code 1 for failed assertions, empty suites,
unhandled errors, and timeouts. Both automated modes disable recording.

Protocol handling follows Electron's current
[protocol API](https://www.electronjs.org/docs/latest/api/protocol).
