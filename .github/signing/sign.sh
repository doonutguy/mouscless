#!/usr/bin/env bash
# Signs an install file with the app's private key, and stops when the result
# isn't signed by exactly that key. The key comes from SIGNING_KEY: a PKCS12 file
# in base64, kept as a secret on GitHub and by halim. It must never be in the repository.
#
# Next to this script are the three files that anyone may see:
#   old.keystore  the test key the first versions were signed with
#   handover      the old key's signature that the new key takes over
#   fingerprint   the SHA-256 of the new key's certificate
# Usage: SIGNING_KEY=... sign.sh <apk> <signed apk> [<folder with other files than these>]
set -euo pipefail
files=${3:-$(dirname "$0")}
signer=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)/apksigner
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
chmod 700 "$work"
# A copied text can carry line breaks along.
tr -d '[:space:]' <<< "$SIGNING_KEY" | base64 -d > "$work/key.p12" || { echo '::error title=Signing key::The secret SIGNING_KEY is not the text it should be. Copy it again, all of it.'; exit 1; }
# The password adds nothing, because it would lie next to the key.
"$signer" sign --lineage "$files/handover" --rotation-min-sdk-version 28 --out "$2" \
  --ks "$files/old.keystore" --ks-pass pass:android \
  --next-signer --ks "$work/key.p12" --ks-type PKCS12 --ks-pass pass:mouscless "$1" ||
  { echo '::error title=Signing key::The file could not be signed. Is SIGNING_KEY complete?'; exit 1; }
# What a phone with Android 9 or newer sees.
found=$("$signer" verify --min-sdk-version 28 --print-certs "$2" | grep -oE 'SHA-256 digest: [0-9a-f]{64}' | head -1 | cut -d' ' -f3)
[ "$found" = "$(cat "$files/fingerprint")" ] || { echo "::error title=Signing key::Signed by $found, which is not the app's key."; exit 1; }
echo "Signed by the app's own key, $found"
