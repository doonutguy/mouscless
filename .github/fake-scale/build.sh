#!/usr/bin/env bash
# Builds fake-scale.apk with only the Android tools, which GitHub's machines have.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$PWD
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
jar=$ANDROID_HOME/platforms/android-35/android.jar
[ -f "$jar" ] || jar=$(ls "$ANDROID_HOME"/platforms/android-*/android.jar | sort -V | tail -1)
work=$(mktemp -d)
cd "$work"
"$tools/aapt2" link -I "$jar" --manifest "$here/AndroidManifest.xml" -o app.apk
javac --release 17 -cp "$jar" -d classes "$here/MainActivity.java"
"$tools/d8" --lib "$jar" --min-api 34 --output . $(find classes -name '*.class')
zip -q app.apk classes.dex
"$tools/zipalign" -f 4 app.apk aligned.apk
keytool -genkeypair -keystore key.jks -storepass android -alias a -dname CN=test -keyalg RSA -validity 30 2> /dev/null
"$tools/apksigner" sign --ks key.jks --ks-pass pass:android --out "$out/fake-scale.apk" aligned.apk
