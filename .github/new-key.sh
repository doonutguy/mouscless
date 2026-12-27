#!/usr/bin/env bash
# Signs an install file with a brand new key that the old key vouches for, so the
# phone test can see that a change of key keeps the diary. The new key is only for
# the test and is thrown away.
# Usage: new-key.sh <apk> <signed apk>
set -euo pipefail
signer=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)/apksigner
old=(--ks android/app/debug.keystore --ks-pass pass:android)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
keytool -genkeypair -keystore "$work/new.jks" -storepass only-a-test -alias new -dname CN=test -keyalg RSA -keysize 4096 -validity 30 2> /dev/null
new=(--ks "$work/new.jks" --ks-pass pass:only-a-test)
# The old key hands over the diary. It can never install an update again (rollback).
# It has to keep "permission": the app has a permission of its own, and without
# this Android refuses the new version, because that name belongs to the old key.
"$signer" rotate --out "$work/handover" --old-signer "${old[@]}" \
  --set-installed-data true --set-shared-uid false --set-permission true --set-rollback false --set-auth false \
  --new-signer "${new[@]}"
"$signer" sign --lineage "$work/handover" --rotation-min-sdk-version 28 --out "$2" "${old[@]}" --next-signer "${new[@]}" "$1"
"$signer" verify --verbose "$2" | head -8
