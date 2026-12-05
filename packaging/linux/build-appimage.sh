#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail

if (( $# < 1 || $# > 2 )); then
  printf '%s\n' 'Usage: bash packaging/linux/build-appimage.sh OUTPUT_DIRECTORY [GIT_REF]' >&2
  exit 2
fi

output=$(realpath -m -- "$1")
ref=${2:-HEAD}
root=$(git -C "$(dirname -- "$0")" rev-parse --show-toplevel)
git -C "$root" rev-parse --verify "$ref^{tree}" >/dev/null
mkdir -p -- "$(dirname -- "$output")"
mkdir -- "$output"

# Only archived source enters Docker, even when building from a checkout with
# installed game data, converted assets, saved games, and development tools.
git -C "$root" archive --format=tar "$ref" | docker buildx build \
  --platform linux/amd64 --target artifacts --file packaging/linux/Dockerfile \
  --output "$output" -

(cd "$output" && sha256sum --check SHA256SUMS)
