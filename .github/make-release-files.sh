#!/usr/bin/env bash
# Puts the two files the Update button needs in release/: the install file, and
# update.json, which describes it. src/lib/update.ts reads it.
# Usage: make-release-files.sh <apk> <build number> <notes, one per line>
set -euo pipefail
mkdir -p release
cp "$1" release/mouscless.apk
jq -n --argjson build "$2" --arg version "$(jq -r .expo.version app.json)" \
  --argjson size "$(stat -c %s "$1")" --arg sha256 "$(sha256sum "$1" | cut -d' ' -f1)" --arg notes "$3" \
  '{$build, $version, $size, $sha256, notes: ($notes | split("\n") | map(select(. != "")))}' > release/update.json
cat release/update.json
