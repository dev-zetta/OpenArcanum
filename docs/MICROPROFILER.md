# MicroProfiler

Open the panel with **Ctrl+F6** in the Electron client. Opening starts a rolling capture. **Ctrl+P** freezes or resumes it, **Escape** closes it, and closing releases the capture buffers. The panel is independent of the game's pause control.

Use **2 s**, **5 s**, **10 s**, or **30 s** to clear the existing window, record a fixed interval, and freeze it automatically. Click a bar on the frame graph to zoom to that renderer frame or authority tick. The timeline also supports pointer zoom, drag to pan, and double-click to fit. Filter by lane, category, or search text. **Timers** lists inclusive and exclusive duration, calls, p95, and maximum. **Counters** shows recent values and trends. **Diagnostics** runs automated architectural and GPU pipeline checks (`sustained-gpu-upload-bandwidth`, `excessive-render-passes`, `high-bind-group-churn`, `texture-atlas-fragmentation`, `excessive-active-scene-nodes`, `shadowed-scene-resources`, `vsync-masked-headroom`, `heavy-lifecycle-stall`). **Logs** shows selected runtime events.

**Save HTML + Trace** saves a frozen capture under the directory you select. Open the HTML in a browser for the offline viewer, or import the Trace JSON into [Perfetto](https://perfetto.dev/docs/getting-started/other-formats#chrome-json-format). Reports contain diagnostics and timing with bounded, redacted event fields. Review the file before sharing. No data is uploaded by the profiler.

## Reading slow ticks

- **Tick wall time** is elapsed time from accepting an authority tick through completion.
- **Tick step work** sums time spent inside the synchronous steps of that tick. **Between-step wait** includes scheduling and any other work between those steps. Keep these separate from CPU samples and from Electron renderer frame intervals.
- **Start interval** measures accepted tick cadence. **Coalesced callback** marks timer callbacks that found the previous tick still running.
- **Scene update** and **Pixi draw submission** measure renderer work on the CPU. **Draw GPU duration** comes from a non-blocking hardware GPU pass timer (`attachUniversalGpuDiagnostics` in `@zetta-app/microprofiler` v0.3.0: WebGPU `timestamp-query` ring buffers on Dawn/Vulkan/D3D12/Metal, or WebGL2 `EXT_disjoint_timer_query_webgl2`).
- **GPU pipeline & upload counters** (`GPU upload bytes`, `GPU texture upload bytes`, `GPU buffer upload bytes`, `GPU draw calls`, `GPU render passes`, `GPU bind groups`, `GPU pipeline switches`, `GPU live textures`, `GPU small textures`) and post-load **Scene resource counters** (`Scene total nodes`, `Scene active nodes`, `Scene disabled nodes`, `Scene textures`, `Scene estimated VRAM`) are intercepted automatically across WebGPU (`GPUDevice` + `GPUQueue.writeTexture`/`writeBuffer`/`copyExternalImageToTexture`) and WebGL2.
- **Uncapped headroom benchmarking:** Display VSync (60/75/120 Hz) masks sub-budget draw-call and offscreen filter RTT waste. Pass `--uncapped` (or `OPENARCANUM_UNCAPPED=1`) to `scripts/launch/electron-launch.cts` or `scripts/playtest/playtest.mts launch --uncapped` to launch Chromium with `--disable-frame-rate-limit --disable-gpu-vsync`, and verify captures with `npm run analyze:profile -- <trace.json> --require-uncapped --fail-on-findings`.
- **Authority snapshot** flow markers link publication to an accepted client snapshot. Consider clock uncertainty when comparing close events in separate processes.
- **Refresh work** measures the panel's update and drawing work once per refresh. It is a separate metric from gameplay timings and from instrumentation cost when the panel is closed.

Each lane has a rolling 30-second window and a fixed ring with a maximum of 65,536 events. The panel marks a lane incomplete when it fails to answer in 500 ms. Export can recover a late freeze from the same authority process. An authority process restart requires a new capture to align the new process. The worker transport accepts dedicated MessagePorts for actual game workers. The current runtime dispatches no gameplay worker jobs. Report generation runs in a short-lived Node worker after the gameplay capture is frozen.

## Standalone authority

Use the normal authority arguments with a profile output directory. Optional delay and duration are in seconds. Capture defaults to ten seconds, starts after readiness, and is capped at 30 seconds. A graceful shutdown during recording writes a partial pair. Delay and duration apply only when an output directory is supplied.

```sh
npm run local -- node @openarcanum/agate/dist/authority.cjs \
  --data-path examples/travel-workshop/data --map-id 'Travel camp' \
  --profile-output local-data/test-results/profile --profile-duration 10
npm run analyze:profile -- "local-data/test-results/profile/CAPTURE_DIRECTORY/capture.trace.json"
```

Pass `--json` to the analyzer to keep the worst ticks and renderer intervals, dominant timers, counter peaks, and capture completeness in a machine-readable receipt.

## Alpha replay

The existing native desktop benchmark can run with the panel closed or with `--microprofiler`. The latter captures the same route and saves trace pairs for Walk, melee, temple travel, and the fresh-process checkpoint load next to its receipt. Run the MicroProfiler and V8 sampling (`--profile`) in separate invocations. Use the repository launcher and the existing caps for both.

```sh
npm run benchmark:alpha-desktop -- --campaign --melee --melee-seed 92 \
  --travel-restart --microprofiler --xvfb \
  --data local-data/test-results/2026-11-27-alpha-dialogue-equipment/melee-world \
  --out local-data/test-results/microprofiler/live.json
```

### Shrouded Hills verification

The full Electron replay on 2026-11-28 completed dagger pickup and equipment, dialogue, melee, the temple round trip, and the checkpoint reload in a fresh Electron and authority process. The Walk, melee, travel, and load captures contained all three lanes with no dropped events. The final offline HTML opened in an isolated Electron window that made zero network requests. The standalone workshop produced one timed export pair and one early-shutdown pair in separate runs.

Both runs used the same imported world and build, a 512 MiB old generation, an 8 MiB semi-space setting, and the existing 8 GiB process data ceiling. Both processed 912 motion drafts, landed the same seeded hit, and completed the route with zero recorded errors.

| Authority measurement    | Panel closed | Panel live |
| ------------------------ | -----------: | ---------: |
| Native Walk p95          |       601 ms |     670 ms |
| Active tick p95          |       674 ms |     703 ms |
| Active ticks above 50 ms |   203 of 203 | 202 of 202 |

This pair records observed wall time. Additional runs are needed to isolate the profiler's effect on the full route. Six focused cases passed, including the real worker, late authority replies, and capture clears during an open span. The virtual 30-minute recorder test measured under 0.001 ms p95 with recording off and 0.007 ms p95 with 30 recorded scopes per step. On the live route, panel refresh p95 ranged from 1.8 to 4.5 ms across four windows, above the 0.75 ms target. The final exports produced no observed renderer long tasks.

Private receipts and trace pairs are in `local-data/test-results/2026-11-28-microprofiler/`. The two route receipts are `closed.json` and `overview.json`.

In the Walk trace, the largest measured authority spans were the PC Walk draft and snapshot publication. Exclusive time inside the PC Walk draft was about 12.5 seconds over the capture window. Ownership validation accounted for another 5.3 seconds across its scopes. The renderer and authority lanes run in separate processes, so their span totals cannot be added to infer tick duration.

## Source

The recorder, transports, clock synchronization, logger, trace exporter, offline viewer, and generic analyzer were adapted from SBGame commit `5420af8e01ed9d92434735961dcd9be8a635cccd`. The imported portions are GPL-3.0-only and copyright their respective SBGame contributors. The OpenArcanum desktop integration and game instrumentation use the project's GPL-3.0-or-later terms.
