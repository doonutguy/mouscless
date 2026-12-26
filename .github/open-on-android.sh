#!/usr/bin/env bash
# Installs the app on the running simulated phone, opens it, checks in, and walks
# to the food log. Then updates the app with its own button and checks the food is still
# there. Fails when a screen doesn't show up or the app stops.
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

adb install mouscless.apk || fail 'Install failed'
adb shell pm grant "$APP" android.permission.CAMERA
# On a real phone Android asks for this once, with a switch in its settings.
adb shell appops set "$APP" REQUEST_INSTALL_PACKAGES allow
# On a busy build machine the simulated phone's own home screen can hang, and its
# "isn't responding" box would cover the app. If our app hangs or crashes, the
# text below never shows up, so that still fails.
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null
adb logcat -c
open_app() { adb shell monkey -p "$APP" -c android.intent.category.LAUNCHER 1 > /dev/null; }
installed() { adb shell dumpsys package "$APP" | grep -oE 'versionCode=[0-9]+' | head -1 | cut -d= -f2; }
open_app

wait_for 'Predator score'
adb exec-out screencap -p > screenshots/today.png
tap 'Check in'
wait_for 'How full is your battery'
tap 'Energy 7'
tap 'Save'
wait_for 'Checked in'
adb exec-out screencap -p > screenshots/checked-in.png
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

tap 'What can I cook'
wait_for 'I have this'
tap 'Chicken breast'
tap 'Show recipes'
wait_for 'Chicken rice bowl'
adb exec-out screencap -p > screenshots/recipes.png
adb shell input keyevent BACK
wait_for 'Is that everything you ate?'
tap 'Today'
wait_for 'Ask your coach'
tap 'Ask your coach'
wait_for 'What should I eat now?'
adb exec-out screencap -p > screenshots/coach.png
adb shell input keyevent BACK

adb shell pidof "$APP" > /dev/null || fail 'The app stopped'

# The server isn't running yet, which is the same to the app as no internet.
tap 'Today'
wait_for 'Predator score'
tap 'About you'
wait_for 'Year of birth'
for _ in 1 2 3; do adb shell input swipe 500 1600 500 500 300; done
wait_for 'Check for updates'
tap 'Check for updates'
wait_for 'check right now'
adb exec-out screencap -p > screenshots/no-internet.png

python3 -m http.server 8000 --directory server > /dev/null 2>&1 &
server=$!
trap 'kill $server' EXIT
adb shell input keyevent BACK
wait_for 'is ready'
wait_for 'A test note'
adb exec-out screencap -p > screenshots/update.png
before=$(installed)
tap 'Update"'
wait_for 'packageinstaller'
sleep 2
adb exec-out screencap -p > screenshots/android-asks.png
tap 'Update'
for _ in $(seq 30); do [ "$(installed)" -gt "$before" ] && break; sleep 2; done
[ "$(installed)" -gt "$before" ] || fail "Still on build $before"

adb shell input keyevent HOME
open_app
wait_for 'Checked in'
tap 'Food'
wait_for 'Is that everything you ate?'
wait_for 'Almonds'
adb exec-out screencap -p > screenshots/after-update.png

adb shell pidof "$APP" > /dev/null || fail 'The app stopped after the update'
echo "::notice title=Opened and updated on Android::A food was saved, the app updated itself from build $before to $(installed), and the food was still there."
