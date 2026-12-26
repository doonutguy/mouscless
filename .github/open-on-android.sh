#!/usr/bin/env bash
# Installs the app on the running simulated phone, opens it, and walks to the
# food log. Fails when a screen doesn't show up or the app stops.
set -uo pipefail
APP=com.doonutguy.mouscless
mkdir -p screenshots

screen() { adb exec-out uiautomator dump /dev/tty 2>/dev/null; }

fail() {
  adb exec-out screencap -p > screenshots/failed.png
  crash=$(adb logcat -d -b crash | tail -25 | tr '\n' '~' | sed 's/%/%25/g; s/~/%0A/g')
  seen=$(screen | grep -oE '(text|content-desc)="[^"]+"' | tr '\n' ' ' | cut -c1-600)
  echo "::error title=$1::On screen: $seen%0A$crash"
  exit 1
}

wait_for() {
  for _ in $(seq 30); do
    if screen | grep -qF "$1"; then echo "Found: $1"; return; fi
    sleep 2
  done
  fail "Never saw '$1'"
}

# Taps the middle of the last thing on screen with this text or description.
tap() {
  read -r x1 y1 x2 y2 < <(screen | grep -oE '<node [^>]*>' | grep -E "(text|content-desc)=\"[^\"]*$1" | tail -1 |
    grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -n "${y2:-}" ] || fail "Nothing to tap called '$1'"
  adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
}

adb install android/app/build/outputs/apk/release/app-release.apk || fail 'Install failed'
adb shell pm grant "$APP" android.permission.CAMERA
# On a busy build machine the simulated phone's own home screen can hang, and its
# "isn't responding" box would cover the app. If our app hangs or crashes, the
# text below never shows up, so that still fails.
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null
adb logcat -c
adb shell monkey -p "$APP" -c android.intent.category.LAUNCHER 1 > /dev/null

wait_for 'Training today'
adb exec-out screencap -p > screenshots/today.png
tap 'Food'
wait_for 'Calories eaten'
tap 'Add food'
wait_for 'Search your foods'
wait_for 'Almonds'
adb exec-out screencap -p > screenshots/add-food.png
tap 'Scan a barcode'
wait_for 'Point the camera'
sleep 5
adb exec-out screencap -p > screenshots/scan.png
tap 'Back to foods'
wait_for 'Almonds'
tap 'Almonds'
wait_for 'Add to today'
tap 'Add to today'
wait_for 'Is that everything you ate?'
adb exec-out screencap -p > screenshots/food.png

adb shell pidof "$APP" > /dev/null || fail 'The app stopped'
echo '::notice title=Opened on Android::The app opened, and a food was saved on Android 15.'
