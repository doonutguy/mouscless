#!/usr/bin/env bash
# Makes a new signing key in a folder: key.txt is the secret, and the other files
# are the ones sign.sh needs. The phone test makes one to throw away.
# Usage: make-key.sh <folder>
set -euo pipefail
umask 077
here=$(dirname "$0")
signer=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)/apksigner
mkdir -p "$1"
cp "$here/old.keystore" "$1/old.keystore"
keytool -genkeypair -keystore "$1/key.p12" -storetype PKCS12 -storepass mouscless -alias mouscless \
  -dname CN=Mouscless -keyalg EC -groupname secp256r1 -sigalg SHA256withECDSA -validity 36500 2> /dev/null
# The old key hands over the diary. It can never install an update again (rollback).
# It has to keep "permission": the app has a permission of its own, and without
# this Android refuses the new version, because that name belongs to the old key.
"$signer" rotate --out "$1/handover" --old-signer --ks "$1/old.keystore" --ks-pass pass:android \
  --set-installed-data true --set-shared-uid false --set-permission true --set-rollback false --set-auth false \
  --new-signer --ks "$1/key.p12" --ks-type PKCS12 --ks-pass pass:mouscless
keytool -exportcert -keystore "$1/key.p12" -storepass mouscless -alias mouscless 2> /dev/null | sha256sum | cut -d' ' -f1 > "$1/fingerprint"
base64 -w0 "$1/key.p12" > "$1/key.txt"
rm "$1/key.p12"
