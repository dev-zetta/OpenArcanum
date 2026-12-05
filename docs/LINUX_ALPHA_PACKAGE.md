# OpenArcanum Linux alpha

The Fedora x86_64 RPM packages the pinned Electron runtime, the OpenArcanum
client and local authority, an offline importer, and the owned inventory
workshop. Start the game with the installed `openarcanum` launcher. It uses
512 MiB of old-space, an 8 MiB V8 semi-space, and an 8 GiB per-process data
ceiling. The scenario starts in Shrouded Hills and covers the dagger,
William Radcliffe, Sogg Mead Mug, and Panarii Temple travel and restart.

## Build and install

Build from a checkout with the locked dependencies and Fedora's `rpm-build`
package installed. The packager uses Electron's documented `resources/app`
layout and RPM's relocatable prefix support. [Electron application packaging](https://www.electronjs.org/docs/latest/tutorial/application-distribution#with-prebuilt-binaries) · [RPM relocatable packages](https://rpm-software-management.github.io/rpm/manual/relocatable.html)

```sh
npm run build
npm run package:linux-alpha -- --out local-data/linux-alpha
(cd local-data/linux-alpha && sha256sum --check SHA256SUMS)
alpha_rpm=$(realpath local-data/linux-alpha/*.rpm)
alpha_root=$(mktemp -d "$PWD/local-tmp/scratch/openarcanum-alpha-XXXXXXXX")
```

This produces an unsigned private alpha RPM. Its default prefix is
`/opt/openarcanum`. The local qualification uses a separate RPM database and a
new user-owned prefix. It leaves the host RPM database alone. `--nodeps` applies
to the empty test database. The test host must already supply the native
libraries listed by `rpm -qpR`.

```sh
rpm --dbpath "$alpha_root/rpmdb" --initdb
rpm -K --nosignature "$alpha_rpm"
rpm --dbpath "$alpha_root/rpmdb" --nodeps --nosignature \
  --relocate "/opt/openarcanum=$alpha_root/install" -i "$alpha_rpm"
rpm --dbpath "$alpha_root/rpmdb" --nodeps --nouser --nogroup -V openarcanum-alpha
```

## Import and launch

Use the supported local Arcanum 1.0.7.4 installation. The installed importer
rebuilds the town, temple, and route scripts offline. The full scenario also
uses the two reviewed local inputs from the existing melee and dagger presets.
The RPM contains no copies of those inputs or the original game resources.
[Supported game data](ALPHA_SOURCE_IMPORT.md#run-the-dialogue-dagger-and-temple-route)

```sh
export XDG_DATA_HOME="$alpha_root/data" XDG_CACHE_HOME="$alpha_root/cache"
export XDG_CONFIG_HOME="$alpha_root/config" XDG_STATE_HOME="$alpha_root/state"
"$alpha_root/install/openarcanum" import --game "$arcanum" \
  --melee-content "$melee_content" --dagger-content "$dagger_content"
"$alpha_root/install/openarcanum"
```

Choose **Start local map**. Ask Sogg to wait after recruiting him, enter the
temple, pause, and save. Close the application, start it again, and load the
checkpoint before leaving the temple. `openarcanum --workshop` starts the
owned inventory example. The launcher keeps imported worlds and checkpoints
under `${XDG_DATA_HOME:-$HOME/.local/share}/openarcanum` and temporary files
under `${XDG_CACHE_HOME:-$HOME/.cache}/openarcanum/tmp`.

Run the installed desktop check from the source checkout. It drives the
installed app through the normal route, checks the packaged authority and
renderer memory limits, and launches a second Electron process to load the
checkpoint. Pass `--xvfb` for a private X11 display with software rendering.

```sh
node scripts/with-local-tmp.mts node --max-old-space-size=512 --max-semi-space-size=8 \
  scripts/verify-alpha-package-desktop.mts --launcher "$alpha_root/install/openarcanum" \
  --data "$alpha_root/data/openarcanum/shrouded-hills/melee-world" \
  --out local-data/linux-alpha-desktop --save-dir "$alpha_root/data/openarcanum/saves" --xvfb
```

## Uninstall

Run `rpm --dbpath "$alpha_root/rpmdb" --nodeps -e openarcanum-alpha` for the
isolated install. The package manager removes the installed application.
Imported worlds, checkpoints, and the original installation are outside the
package prefix and survive uninstall.

## Verified on Fedora 45 x86_64

On December 5, 2026, the unsigned RPM installed into an empty prefix and
RPM database on the development host. The offline importer ran with neither
Node nor npm on its `PATH`. It produced 8,932 base-world files and 12,504
campaign files. The campaign manifest SHA-256 matched the earlier native and
headless runs.

The installed Electron app picked up and equipped the dagger, completed
William Radcliffe's dialogue, and landed an unseeded attack at strike frame 3.
It verified Sogg's initial refusal, bought one point of Charisma, recruited
him, and asked him to wait. Both the original session and a fresh Electron
and authority process returned to Shrouded Hills after the temple checkpoint.
The reload preserved the equipped dagger, William's encounter state and
Sogg's waiting placement. The replay checked the configured memory caps on
the launcher, authority and renderer in both sessions.

RPM erase removed the isolated installation and its package registration.
All 21,436 imported files, the saved checkpoint, the original executable and
the six input archives passed byte-for-byte integrity checks afterward.
The local evidence under `local-data/test-results/2026-12-05-linux-alpha/`
includes `package/SHA256SUMS`, `import-receipt.json`, `desktop/receipt.json`,
and `qualification.json`.

## Scope

This package targets the private Shrouded Hills alpha on Fedora x86_64.
The package still needs qualification on a separate clean machine. The
current desktop uses a Node-enabled renderer. Renderer isolation and the
responsiveness targets remain public release gates. [First alpha milestones](FIRST_ALPHA.md#remaining-release-gates)
