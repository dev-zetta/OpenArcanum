# OpenArcanum Linux alpha AppImage

The Linux x86_64 AppImage bundles the pinned Electron runtime, OpenArcanum,
the offline importer, and the owned inventory workshop. The launcher uses
512 MiB of V8 old-space, an 8 MiB semi-space, and an 8 GiB per-process data
ceiling. Players supply their original game data separately.

## Build locally with Docker

On Linux, use Git and Docker with Buildx and an x86_64 builder. Run this from
the source checkout with a new output directory.

```sh
bash packaging/linux/build-appimage.sh local-data/linux-alpha
```

The command archives `HEAD` as the build context. Pass a Git ref after the
output directory to build another revision. Docker builds the application from
the locked dependencies, packages it with pinned `appimagetool` and Type 2
runtime releases, and checks the AppImage checksum and both launcher and
importer help without FUSE. BuildKit exports the executable, `SHA256SUMS`,
and `build.json` with the package and payload hashes. [Docker artifact export](https://docs.docker.com/build/exporters/local-tar/) · [AppImage tooling](https://github.com/AppImage/appimagetool#usage)

## Build on GitHub Actions

The **Linux alpha AppImage** workflow runs on pushes to `main`, pull requests,
and manual dispatch. It uses the same Docker command and uploads a tar archive
containing the executable, checksums, and build metadata. Tar preserves the
AppImage's executable bit. Download the archive from a successful Actions run
and extract it before verifying `SHA256SUMS`. The workflow uploads run artifacts
for 14 days. [Workflow](../.github/workflows/linux-appimage.yml)

## Import and play

Use the supported local Arcanum 1.0.7.4 installation. The installed importer
rebuilds the town, temple, and route scripts offline. The full route also uses
the two reviewed local inputs from the melee and dagger presets. If you have
just the original installation, omit these arguments to import the base world.
[Supported game data](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

```sh
cd local-data/linux-alpha
sha256sum --check SHA256SUMS
image=$(realpath ./OpenArcanum-*-alpha-x86_64.AppImage)
"$image" import --game "$arcanum" --melee-content "$melee_content" --dagger-content "$dagger_content"
"$image"
```

On systems where FUSE mounting is unavailable, prefix each invocation with
`APPIMAGE_EXTRACT_AND_RUN=1`. For large temporary files, set `TMPDIR` to a
writable disk-backed directory before invoking the AppImage. The launcher stores
imports and checkpoints in `${XDG_DATA_HOME:-$HOME/.local/share}/openarcanum` and
uses `${XDG_CACHE_HOME:-$HOME/.cache}/openarcanum/tmp` for its subprocess scratch.
`"$image" --workshop` starts the owned inventory example. Removing the AppImage
file leaves player data in its XDG directory. [AppImage FUSE troubleshooting](https://docs.appimage.org/user-guide/troubleshooting/fuse.html)

Choose **Start local map**. Ask Sogg to wait after recruiting him, enter the
temple, pause, and save. Close the application, start it again, and load the
checkpoint before leaving the temple.

## Verify the installed route

Run this from the source checkout with the imported campaign world. It
extracts the exact AppImage into project-local scratch and verifies the
packaged authority and renderer. It completes the route, closes both
processes, and starts a second session to load the checkpoint. Pass `--xvfb`
for a private X11 display with software rendering.

```sh
node scripts/with-local-tmp.mts node --max-old-space-size=512 --max-semi-space-size=8 \
  scripts/verify/verify-alpha-package-desktop.mts --appimage "$image" \
  --data "${XDG_DATA_HOME:-$HOME/.local/share}/openarcanum/shrouded-hills/melee-world" \
  --out local-data/linux-alpha-desktop --xvfb
```

To verify the launcher's default paths, import with `XDG_DATA_HOME`,
`XDG_CACHE_HOME`, `XDG_CONFIG_HOME`, and `XDG_STATE_HOME` set to `data`,
`cache`, `config`, and `state` directories under a new scratch root. Keep the
default import destination. Run the verifier with `--profile-root` pointing
to that root in place of `--data`. The verifier uses the imported profile for
both launches and checks that the first launch has no existing checkpoint.

## Scope

The AppImage is an unsigned alpha for the Shrouded Hills route. The Docker
build and checksum passed on December 5, 2026. On Fedora 45 the same AppImage
imported the 12,504-file campaign without system Node or npm, completed the
route at the existing memory caps, and restored the temple checkpoint in
fresh Electron and authority processes. Removing the test copy preserved the
checkpoint, 21,436 imported files, and the original inputs. The receipts are
under `local-data/test-results/2026-12-05-linux-appimage/`.

On December 6, 2026, the GitHub-built AppImage from `8f4a49b` passed the same
campaign route on Fedora 45 using a fresh XDG profile and software rendering.
The packaged importer produced the same 12,504-file campaign. Fresh Electron
and authority processes loaded the temple checkpoint and returned to town
with the dagger, the encounter result, the dialogue progress, and Sogg's
waiting state intact. The launcher's memory caps stayed at 512 MiB old-space,
8 MiB semi-space, and 8 GiB data per process. Local evidence is under
`local-data/test-results/2026-12-06-github-appimage-47579428845/`.
[GitHub build and artifact](https://github.com/dev-zetta/OpenArcanum/actions/runs/47579428845)

The Electron renderer now runs with `nodeIntegration: false`,
`contextIsolation: true`, and `sandbox: true` behind a narrow `contextBridge`
preload and confined main-process IPC services. On December 9, 2026, the
GitHub-built isolated AppImage from `36e607f` (SHA-256
`cab0ea5687acbfcfc8a7688240f6507a5f28333d8b8fdce182729baa61f3ea70`) passed
clean-profile offline import and the full two-session Shrouded Hills campaign
save/reload verification on Fedora 45 under Xvfb with zero renderer errors,
verified renderer isolation (`compatibilityMode: false`, no `requireNode` or
Node `process`), and unchanged 512 MiB / 8 MiB / 8 GiB process caps. Local
evidence is under
`local-data/test-results/2026-12-09-github-appimage-48205897951/`.
[GitHub build and artifact](https://github.com/dev-zetta/OpenArcanum/actions/runs/48205897951) · [CI workflow run](https://github.com/dev-zetta/OpenArcanum/actions/runs/48205898053)

On December 9, 2026, the GitHub-built AppImage from `f325408` (SHA-256
`a3133678e0f8887f890ee4fe588c944f2daee51ed9e2d47cd6db313b8807566b`, archive
digest `sha256:f64bd741482eab899eedfcd3554a5ea1898b4cdfec90e81bc6dd0e3c2b9b0f7c`),
which includes the 50 ms Walk authority p95 optimizations, passed full
clean-environment qualification in an isolated Ubuntu 24.04.5 LTS LinuxKit VM
container (`--network=none`, unprivileged user `player`, zero system `node`,
`npm`, `npx`, `git`, `gcc`, `make`, or `python3`, fresh default XDG profile,
and read-only pinned Arcanum 1.0.7.4 + melee/dagger inputs). It verified
`SHA256SUMS`, `--help`/`import --help` via `APPIMAGE_EXTRACT_AND_RUN=1`,
offline import of 12,504 verified `melee-world` files and 8,932 base `world`
files (`melee-world` manifest SHA-256
`299f93a5933da5e420933c925fd369291a24ef7a54af8f3ceba5148a6a725eb1`), the full
two-session Shrouded Hills campaign save/reload under Xvfb with verified
renderer isolation (`compatibilityMode: false`, no `requireNode` or Node
`process`), zero renderer errors, and preserved 512 MiB / 8 MiB / 8 GiB process
caps. Removing the AppImage copy preserved the saved checkpoint
(`64d9a558630b53ac954cfb6b191afc3805bc43800b6bd6ea12efdde7e6737def`), all 21,440
imported files, and the read-only original inputs. Local evidence is under
`local-data/test-results/2026-12-09-clean-ubuntu24-appimage-48308042039/`.
[GitHub build and artifact](https://github.com/dev-zetta/OpenArcanum/actions/runs/48308042039) · [CI workflow run](https://github.com/dev-zetta/OpenArcanum/actions/runs/48308042114) · [First alpha milestones](FIRST_ALPHA.md#alpha-todo)
