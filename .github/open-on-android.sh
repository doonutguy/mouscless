#!/usr/bin/env bash
# Installs the app on the running simulated phone, opens it, checks in, and walks
# to the food log. Answers the home screen widget's questions. Then updates the app with its own
# button and checks the food and the widget are still there. Fails when a screen doesn't show up or the app stops.
set -uo pipefail
APP=com.doonutguy.mouscless
mkdir -p screenshots

screen() { adb exec-out uiautomator dump /dev/tty 2>/dev/null; }

fail() {
  adb exec-out screencap -p > screenshots/failed.png
  crash=$(adb logcat -d -b crash | tail -25 | tr '\n' '~' | sed 's/%/%25/g; s/~/%0A/g')
  seen=$(screen | grep -oE '(text|content-desc)="[^"]+"' | tr '\n' ' ' | cut -c1-600)
  asked=$(cat server.log 2>/dev/null | tail -5 | tr '\n' '~' | sed 's/%/%25/g; s/~/%0A/g')
  echo "::error title=$1::On screen: $seen%0A$crash%0AUpdate server: $asked"
  exit 1
}

wait_for() {
  for _ in $(seq 30); do
    if screen | grep -qF "$1"; then echo "Found: $1"; return; fi
    sleep 2
  done
  fail "Never saw '$1'"
}

# Like wait_for, but looks further down the screen too.
scroll_to() {
  for _ in $(seq 8); do
    if screen | grep -qF "$1"; then echo "Found: $1"; return; fi
    adb shell input swipe 500 1500 500 900 400
    sleep 1
  done
  fail "Never saw '$1', even after scrolling"
}

scroll_up() { for _ in 1 2 3; do adb shell input swipe 500 700 500 1700 200; done; sleep 1; }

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

wait_for 'Performance'
adb exec-out screencap -p > screenshots/today.png
# The performance map waits on both sides of the calories.
for way in '150 900 950 900' '950 900 150 900'; do
  adb shell input swipe $way 200
  sleep 1
  wait_for 'sides tested'
  adb exec-out screencap -p > screenshots/performance.png
  scroll_up
  tap 'Calories'
  sleep 1
  if screen | grep -qF 'sides tested'; then fail 'The map did not make room for the calories'; fi
done
scroll_to 'Check in'
tap 'Check in'
wait_for 'How full is your battery'
tap 'Energy 7'
tap 'Save'
wait_for 'Today'
scroll_to 'Checked in'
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
scroll_to 'Ask your coach'
tap 'Ask your coach'
wait_for 'Ask me about training'
tap 'How do I do a pull-up?'
wait_for 'Hang with your hands'
adb exec-out screencap -p > screenshots/coach.png
adb shell input keyevent BACK

# The simulated phone has no Claude app, so this checks that the copy still works.
scroll_to 'Send my day to Claude'
tap 'Send my day to Claude'
wait_for 'What do you want to ask?'
scroll_to 'Almonds'
adb exec-out screencap -p > screenshots/report.png
tap 'Copy and open Claude'
sleep 5
open_app
wait_for 'Copied'
adb exec-out screencap -p > screenshots/report-copied.png
adb shell input keyevent BACK
wait_for 'Ask your coach'

adb shell pidof "$APP" > /dev/null || fail 'The app stopped'

# Devices. The simulated phone has no watch, so this checks that Health Connect
# answers and that Bluetooth can search without a crash.
for p in health.READ_STEPS health.READ_SLEEP health.READ_HEART_RATE health.READ_RESTING_HEART_RATE \
  health.READ_WEIGHT health.READ_EXERCISE health.READ_DISTANCE BLUETOOTH_SCAN BLUETOOTH_CONNECT \
  ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do
  adb shell pm grant "$APP" "android.permission.$p" || fail "Can't allow $p"
done
go_to() { adb shell am start -a android.intent.action.VIEW -d "mouscless://$1" "$APP" > /dev/null; }
go_to exercise/deadlift
wait_for 'Bar over the middle'
adb exec-out screencap -p > screenshots/exercise.png
# The drawing only moves when animations are on, and then the screen's text can't be read.
adb shell settings put global transition_animation_scale 1
go_to exercise/freestyle
sleep 4
adb exec-out screencap -p > screenshots/exercise-moving.png
adb shell pidof "$APP" > /dev/null || fail 'The app stopped while a drawing moved'
adb shell settings put global transition_animation_scale 0
adb shell input keyevent BACK
go_to devices
wait_for 'Read now'
tap 'Read now'
sleep 5
if screen | grep -qE 'did not (answer|work)'; then fail 'Health Connect could not be read'; fi
adb exec-out screencap -p > screenshots/devices.png
tap 'Find a sensor'
sleep 4
adb exec-out screencap -p > screenshots/find-sensor.png
adb shell pidof "$APP" > /dev/null || fail 'The app stopped while looking for sensors'
adb shell am force-stop "$APP"

# A run of about 330 metres. The screen is off for the second half.
adb shell cmd location set-location-enabled true
step=0
move() {
  for _ in $(seq "$1"); do
    step=$((step + 1))
    adb emu geo fix 2.35 "$(awk "BEGIN { print 48.85 + $step * 0.00005 }")" 35 12 10 > /dev/null
    sleep 1
  done
}
move 3
go_to 'track?kind=run'
wait_for 'Track it with GPS'
tap 'Start'
move 30
adb exec-out screencap -p > screenshots/run.png
adb shell input keyevent SLEEP
move 30
adb shell input keyevent WAKEUP
adb shell wm dismiss-keyguard
sleep 3
# The running clock keeps the screen busy, so its text can't be read until the pause.
read -r wide high < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
adb shell input tap $((wide / 2)) $((high * 925 / 1000))
wait_for 'How hard was it?'
adb exec-out screencap -p > screenshots/run-paused.png
metres=$(screen | grep -oE '"[0-9]+\.[0-9]{2} km"' | head -1 | tr -d '". km')
[ "$((10#${metres:-0}))" -ge 25 ] && [ "$((10#$metres))" -le 45 ] || fail "The run should be about 0.33 km, not '$metres' hundredths"
tap 'Save'
wait_for 'Today'
scroll_to 'Training today'
scroll_to 'text="Run'
adb exec-out screencap -p > screenshots/today-with-run.png
echo "::notice title=GPS::A simulated run with the screen off halfway measured 0.$((10#$metres)) km."

# The home screen widget. The app is killed first, so the taps have to work without it.
home() {
  adb shell input keyevent HOME
  sleep 2
  screen | grep -qF 'Open Mouscless' && return
  adb shell input swipe 950 1200 150 1200 200
  sleep 2
}
go_to settings
scroll_to 'Add the widget'
tap 'Add the widget'
sleep 4
adb exec-out screencap -p > screenshots/widget-android-asks.png
tap 'Add to home screen'
sleep 3
adb shell input keyevent BACK
home
wait_for 'Slept 7 hours'
adb exec-out screencap -p > screenshots/widget.png
adb shell am kill "$APP"
tap 'Slept 7 hours'
wait_for 'Type it'
wait_for '2 of 4 done'
adb exec-out screencap -p > screenshots/widget-weight.png
adb shell am kill "$APP"
tap 'Type it'
wait_for 'In the morning, after'
adb shell input text 80
sleep 1
adb exec-out screencap -p > screenshots/widget-weigh-in.png
tap 'Save'
wait_for 'Yes, all of it'
wait_for '3 of 4 done'
adb exec-out screencap -p > screenshots/widget-food.png
open_app
wait_for 'Performance'
scroll_to 'Checked in'
scroll_to 'text="80'
adb exec-out screencap -p > screenshots/today-after-widget.png

# The server isn't running yet, which is the same to the app as no internet.
tap 'Today'
scroll_up
wait_for 'Performance'
tap 'About you'
wait_for 'Year of birth'
scroll_to 'Check for updates'
# All the way down, so the button isn't half off the screen.
adb shell input swipe 500 1500 500 900 400
sleep 1
tap 'Check for updates'
scroll_to 'check right now'
adb exec-out screencap -p > screenshots/no-internet.png

python3 -u -m http.server 8000 --directory server > server.log 2>&1 &
server=$!
trap 'kill $server' EXIT
# The app only looks once when Today opens, so the server has to be ready first.
curl -sf --retry 20 --retry-delay 1 --retry-connrefused http://localhost:8000/releases/latest/download/update.json ||
  fail 'The update server did not start'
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

# Android's "App installed" box comes a moment after the new build is in, and
# would cover the app. So wait for it and use its Open button, like a person.
for _ in $(seq 15); do
  if screen | grep -qF 'App installed'; then
    tap 'Open"'
    break
  fi
  sleep 1
done
# For a phone that shows no box. It does nothing when the app is already open.
sleep 2
open_app
wait_for 'Performance'
scroll_to 'Checked in'
tap 'Food'
wait_for 'Is that everything you ate?'
wait_for 'Almonds'
adb exec-out screencap -p > screenshots/after-update.png

# The new build is the first to draw the widget now.
home
wait_for '3 of 4 done'
adb shell am kill "$APP"
tap 'Yes, all of it'
wait_for '4 of 4 done'
adb exec-out screencap -p > screenshots/widget-after-update.png

adb shell pidof "$APP" > /dev/null || fail 'The app stopped after the update'
echo "::notice title=Opened and updated on Android::A food was saved, the app updated itself from build $before to $(installed), and the food was still there."

# Temporary, to look at the pictures from the log.
pip install --break-system-packages -q pillow
python3 - <<'PY'
import base64, io
from PIL import Image
for n in ['widget', 'widget-weight', 'widget-weigh-in', 'widget-food', 'widget-after-update']:
    im = Image.open(f'screenshots/{n}.png').convert('RGB'); im.thumbnail((600, 1300))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=70)
    print('PICTURE', n, base64.b64encode(b.getvalue()).decode())
PY
