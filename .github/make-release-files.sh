#!/usr/bin/env bash
# Puts the files the Update button needs in release/: the install file, a small
# patch for each older install file given, and update.json, which describes them.
# src/lib/update.ts reads it.
# Usage: make-release-files.sh <apk> <build number> <notes, one per line> [<old build>=<old apk>...]
set -euo pipefail
apk=$1 build=$2 notes=$3
shift 3
rm -rf release
mkdir release
cp "$apk" release/mouscless.apk
# All at once, because each takes most of a minute.
made=()
for old in "$@"; do
  python3 .github/make-patch.py "${old#*=}" "$apk" "release/from-${old%%=*}.patch" &
  made+=($!)
done
# A patch that fails must not be left out quietly.
for one in ${made[@]+"${made[@]}"}; do wait "$one"; done
patches=$(for old in "$@"; do
  jq -n --argjson from "${old%%=*}" --argjson size "$(stat -c %s "release/from-${old%%=*}.patch")" '{$from, $size}'
done | jq -s .)
jq -n --argjson build "$build" --arg version "$(jq -r .expo.version app.json)" \
  --argjson size "$(stat -c %s "$apk")" --arg sha256 "$(sha256sum "$apk" | cut -d' ' -f1)" --arg notes "$notes" --argjson patches "$patches" \
  '{$build, $version, $size, $sha256, notes: ($notes | split("\n") | map(select(. != ""))), $patches}' > release/update.json
cat release/update.json
