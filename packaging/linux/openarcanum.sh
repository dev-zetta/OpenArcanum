#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail
umask 077

prefix=$(dirname -- "$(realpath -- "$0")")
electron="$prefix/runtime/electron"
app="$prefix/runtime/resources/app"

data="${XDG_DATA_HOME:-$HOME/.local/share}/openarcanum"
cache="${XDG_CACHE_HOME:-$HOME/.cache}/openarcanum"
mkdir -p -- "$data" "$cache/tmp"
export TMPDIR
TMPDIR=$(realpath -- "$cache/tmp")
export TMP="$TMPDIR" TEMP="$TMPDIR"
export NODE_OPTIONS='--max-old-space-size=512 --max-semi-space-size=8'
unset NODE_PATH ELECTRON_RUN_AS_NODE

read -r soft hard < <(awk '$1 == "Max" && $2 == "data" && $3 == "size" { print $4, $5 }' /proc/self/limits)
data_limit=8589934592
for limit in "$soft" "$hard"; do
  if [[ "$limit" != unlimited ]] && (( limit < data_limit )); then data_limit=$limit; fi
done
bounded=(prlimit "--data=$data_limit:$data_limit" --core=0:0 --)

case "${1:-}" in
  --help|-h)
    printf '%s\n' 'OpenArcanum Linux alpha' \
      '  openarcanum import --game DIRECTORY [--out NEW_DIRECTORY] [--melee-content DIRECTORY --dagger-content DIRECTORY]' \
      '  openarcanum [Electron options]' '  openarcanum --workshop'
    exit 0
    ;;
  import)
    shift
    args=("$@")
    default_out=(--out "$data/shrouded-hills")
    for arg in "${args[@]}"; do
      if [[ "$arg" == --out || "$arg" == --out=* ]]; then default_out=(); break; fi
    done
    export ELECTRON_RUN_AS_NODE=1
    exec "${bounded[@]}" "$electron" "$app/scripts/import-alpha-world.mjs" "${args[@]}" "${default_out[@]}"
    ;;
  --workshop)
    shift
    export OPENARCANUM_MODULE=inventory-workshop
    ;;
esac

export OPENARCANUM_ALPHA_SAVE_DIR="${OPENARCANUM_ALPHA_SAVE_DIR:-$data/saves}"
if [[ -z "${OPENARCANUM_MODULE:-}" ]]; then
  if [[ -z "${OPENARCANUM_DATA_PATH:-}" ]]; then
    export OPENARCANUM_DATA_PATH="$data/shrouded-hills/world"
    if [[ -f "$data/shrouded-hills/melee-world/alpha-world-manifest.json" ]]; then
      OPENARCANUM_DATA_PATH="$data/shrouded-hills/melee-world"
    fi
  fi
  if [[ ! -f "$OPENARCANUM_DATA_PATH/alpha-world-manifest.json" ]]; then
    printf '%s\n' 'Import your local game first with openarcanum import --game DIRECTORY.' >&2
    exit 1
  fi
  if [[ "$OPENARCANUM_DATA_PATH" != /* ]]; then OPENARCANUM_DATA_PATH="$PWD/$OPENARCANUM_DATA_PATH"; fi
  set -- --source-pc-walk "$@"
fi

exec "${bounded[@]}" "$electron" '--js-flags=--max-old-space-size=512 --max-semi-space-size=8' "$@"
