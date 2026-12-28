#!/usr/bin/env bash
# Installs the app on the running simulated phone, opens it, checks in, and walks
# to the food log. Answers the home screen widget's questions. Then updates the app with its own
# button and checks the food and the widget are still there. Fails when a screen doesn't show up or the app stops.
set -uo pipefail
APP=com.doonutguy.mouscless
mkdir -p screenshots
# Room for the whole walk, so that a failure near its end can still be explained.
adb logcat -G 16M

screen() { adb exec-out uiautomator dump /dev/tty 2>/dev/null; }

# What Android itself wrote about the app, its widget and its background jobs. In the log of this step.
android_log() {
  echo '::group::Android log'
  adb logcat -d -v time | grep -E "$APP|PackageInstaller|TaskService|ReactNative|WM-|AppWidget|JobScheduler|AndroidRuntime|SQLite" |
    grep -vE "RuntimeInit uid 2000|I/artd|AccessibilityNodeInfoDumper|default boot image|lock profiling|uiautomator|Shutting down VM" | tail -250 | cut -c1-400
  echo '::endgroup::'
}

fail() {
  adb exec-out screencap -p > screenshots/failed.png
  crash=$(adb logcat -d -b crash | tail -25 | tr '\n' '~' | sed 's/%/%25/g; s/~/%0A/g')
  seen=$(screen | grep -oE '(text|content-desc)="[^"]+"' | tr '\n' ' ' | cut -c1-2500)
  android_log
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

# To the top of Today. The date is the first line there. A half-hidden button at
# the edge can't be tapped, so three swipes and hoping is not enough.
scroll_up() {
  for _ in $(seq 10); do
    seen=$(screen)
    # Once more after the date shows, for when only its lower edge does.
    adb shell input swipe 500 700 500 1700 300
    sleep 1
    grep -qF "text=\"$(adb shell date +%A | tr -d '\r') " <<< "$seen" && return
  done
  fail 'Could not get back to the top of Today'
}

# Taps the middle of the last thing on screen with this text or description.
# A second word limits it to things of that app.
tap() {
  read -r x1 y1 x2 y2 < <(screen | grep -oE '<node [^>]*>' | grep -F "${2:-}" | grep -E "(text|content-desc)=\"[^\"]*$1" | tail -1 |
    grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -n "${y2:-}" ] || fail "Nothing to tap called '$1'"
  adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
}

# Always around noon, whenever GitHub runs this. With work hours set, a day in the
# diary starts in the middle of the night, so food saved at 1:00 is then on tomorrow's page.
# Its network would set the clock back after a while, so the phone may not listen to that.
ahead=$((12 - 10#$(date -u +%H)))
adb shell settings put global auto_time_zone 0
adb shell cmd alarm set-timezone "Etc/GMT$(printf '%+d' $((-ahead)))"
check_noon() {
  [ "$(adb shell date +%H | tr -d '\r')" = "$(date -u -d "$ahead hours" +%H)" ] || fail 'The clock of the phone is not around noon'
}
check_noon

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
go_to() { adb shell am start -a android.intent.action.VIEW -d "mouscless://$1" "$APP" > /dev/null; }
open_app

# The how-to notes. After reading one, the rest are hidden, because they move
# everything below them down.
wait_for 'Today is your dashboard'
adb exec-out screencap -p > screenshots/how-to.png
tap 'Got it'
wait_for 'Your performance map'
tap 'All notes'
wait_for 'What works without internet'
adb exec-out screencap -p > screenshots/guide.png
for _ in 1 2 3 4 5 6; do adb shell input swipe 500 1700 500 500 200; done
scroll_to 'Hide them all'
tap 'Hide them all'
wait_for 'You have read or hidden them all'
adb shell input keyevent BACK

wait_for 'Performance'
if screen | grep -qF 'Got it'; then fail 'A hidden note came back'; fi
adb exec-out screencap -p > screenshots/today.png
# The performance map waits on both sides of the calories. When neither page can
# be found, the app moved without noticing it.
# The swipes are as slow as a calm thumb. In 20 tries, all 12 swipes of 300 ms or
# more arrived, but 2 of the 8 faster ones did nothing: the simulated phone then
# passes on too few touch points for Android to see a swipe.
page() {
  for _ in 1 2 3 4; do
    seen=$(screen)
    grep -qF 'sides tested' <<< "$seen" && echo map && return
    grep -qF 'How much should you eat' <<< "$seen" && echo calories && return
    sleep 1
  done
  echo lost
}
for way in '150 900 950 900' '950 900 150 900'; do
  # A busy simulated phone can still lose a whole swipe. Then the calories simply
  # stay, so swipe again. An app that lost its place fails at once.
  for try in 1 2 3; do
    adb shell input swipe $way 500
    sleep 2
    now=$(page)
    [ "$now" = calories ] || break
    echo "::notice title=Swipe::Swipe $try ($way) did nothing."
  done
  [ "$now" = map ] || fail "The swipe $way ended on: $now"
  adb exec-out screencap -p > screenshots/performance.png
  tap 'Calories"'
  sleep 2
  [ "$(page)" = calories ] || fail "The calories did not come back after the swipe $way"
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

# Packets, labels and home cooking, all without internet.
type_barcode() {
  tap 'Scan a barcode'
  wait_for 'Point the camera'
  tap 'Or type the number'
  adb shell input text "$1"
  adb shell input keyevent BACK
  sleep 1
  scroll_to 'Look it up'
  tap 'Look it up'
}
adb shell cmd connectivity airplane-mode enable
tap 'Add food'
wait_for 'Search your foods'
type_barcode 6194003804896
wait_for 'How much did you have?'
tap 'All of it'
wait_for 'text="162"'
adb exec-out screencap -p > screenshots/how-much.png
tap 'Add to today'
wait_for 'YoPro'

# A packet nobody knows. The camera sees no label here, so it has to say so. Then
# a photo of one has to give 61 calories and 9.1 g, not the numbers for the bottle.
adb push .github/label.jpg /sdcard/Download/label.jpg > /dev/null
# Android's file screen only shows files that Android has listed, and doesn't look again
# while it is open. Once in a while the first scan misses the file.
for _ in $(seq 10); do
  adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/label.jpg > /dev/null
  sleep 2
  adb shell content query --uri content://media/external/file --projection _display_name | grep -qF 'label.jpg' && listed=1 && break
done
[ -n "${listed:-}" ] || fail 'Android did not list the photo of the label'
tap 'Add food'
wait_for 'Search your foods'
type_barcode 2000000000008
wait_for 'This packet is new'
sleep 5
adb exec-out screencap -p > screenshots/read-label.png
tap 'Read the label'
scroll_to 'No calories found'
adb exec-out screencap -p > screenshots/no-label.png
scroll_to 'Use a photo'
adb shell input swipe 500 1500 500 1100 400
sleep 1
tap 'Use a photo'
wait_for 'label.jpg'
adb exec-out screencap -p > screenshots/pick-photo.png
# "label.jpg, 142 kB" is the photo. "Preview the file label.jpg" would only show it.
tap 'label.jpg, '
wait_for 'Read from the label'
wait_for 'text="61"'
wait_for 'text="9.1"'
adb exec-out screencap -p > screenshots/label-read.png
echo '::notice title=Label::Read 61 calories and 9.1 g protein from a photo, in airplane mode.'
adb shell input keyevent BACK
wait_for 'Is that everything you ate?'

tap 'Home cooking'
wait_for 'Couscous with lamb'
tap 'Couscous with lamb'
wait_for 'Your plate was'
tap 'Big'
tap 'More: Extra oil'
sleep 1
adb exec-out screencap -p > screenshots/home-cooking.png
tap 'Add to today'
wait_for 'Couscous with lamb, big, extra oil'
adb shell cmd connectivity airplane-mode disable

scroll_to 'What can I cook'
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
go_to exercise/deadlift
wait_for 'Main work: Lower back'
adb exec-out screencap -p > screenshots/exercise.png
scroll_to 'Bar over the middle'
# A film only moves when animations are on, and then the screen's text can't be read.
adb shell settings put global transition_animation_scale 1
go_to exercise/freestyle
sleep 4
adb exec-out screencap -p > screenshots/exercise-moving.png
adb shell pidof "$APP" > /dev/null || fail 'The app stopped while a film moved'
# A filmed exercise: two looks at the screen, a second apart, have to differ.
go_to exercise/dbrow
sleep 6
adb exec-out screencap > film-1.raw
sleep 1
adb exec-out screencap > film-2.raw
adb exec-out screencap -p > screenshots/exercise-film.png
moved=$(python3 - <<'PY'
import struct
a, b = (open(f'film-{n}.raw', 'rb').read() for n in (1, 2))
width, height = struct.unpack('<II', a[:8])
pixels = width * height * 4
a, b = a[-pixels:], b[-pixels:]
# Not the top and bottom edge, where the clock and the buttons are.
print(sum(abs(a[i] - b[i]) > 24 for i in range(pixels // 10 // 4 * 4, pixels * 9 // 10, 16)))
PY
)
adb logcat -d | grep -m 3 -E 'ExoPlaybackException|MediaCodecVideoRenderer.*(rror|xception)' && fail 'A film could not be played'
[ "$moved" -gt 500 ] || fail "The film stood still ($moved)"
echo "::notice title=3D film::It played on the simulated phone: $moved sampled points changed within a second."
adb shell settings put global transition_animation_scale 0
adb shell input keyevent BACK
go_to music
# Far enough down that the buttons above it are in view, below the how-to note.
scroll_to 'about 165 beats'
tap 'Paste link'
wait_for 'No Spotify playlist was copied'
adb exec-out screencap -p > screenshots/music.png
# The simulated phone has no Spotify, so this checks that Spotify's library answers.
scroll_to 'Copy fingerprint'
adb exec-out screencap -p > screenshots/music-setup.png
scroll_to 'Connect"'
tap 'Client ID'
adb shell input text 0123456789abcdef0123456789abcdef
adb shell input keyevent BACK
sleep 1
scroll_to 'Connect"'
tap 'Connect"'
wait_for 'Spotify app is not on this phone'
adb exec-out screencap -p > screenshots/music-no-spotify.png
adb shell input keyevent BACK
# A stand-in for a scale's app puts 82.4 kg in Health Connect. It has to show up.
adb install fake-scale.apk || fail 'The fake scale did not install'
adb shell pm grant com.example.fakescale android.permission.health.WRITE_WEIGHT || fail "Can't allow the fake scale"
adb shell am start -n com.example.fakescale/.MainActivity > /dev/null
wait_for 'Weigh-in saved'
go_to devices
wait_for 'Read now'
tap 'Read now'
wait_for '82.4'
if screen | grep -qE 'did not (answer|work)'; then fail 'Health Connect could not be read'; fi
adb exec-out screencap -p > screenshots/devices.png
go_to body
wait_for '82.4'
adb exec-out screencap -p > screenshots/weight-from-scale.png
echo '::notice title=Scale::A weigh-in from another app reached Body through Health Connect.'
go_to devices
wait_for 'Find a sensor'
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
wait_for 'GPS is ready'
tap 'Start'
move 30
adb exec-out screencap -p > screenshots/run.png
# Without a PIN the simulated phone has no lock screen.
adb shell locksettings set-pin 1234
adb shell input keyevent SLEEP
move 30
adb shell input keyevent WAKEUP
sleep 2
bash .github/check-lock-screen.sh || fail 'The run is not on the lock screen'
adb shell wm dismiss-keyguard
sleep 2
adb shell input text 1234
adb shell input keyevent ENTER
sleep 2
adb shell locksettings clear --old 1234
sleep 3
# The running clock keeps the screen busy, so its text can't be read until the pause.
read -r wide high < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
adb shell input tap $((wide / 2)) $((high * 925 / 1000))
wait_for 'How hard was it?'
adb shell cmd notification list | grep -q "$APP|4817" && fail 'The run is still on the lock screen after the pause'
adb exec-out screencap -p > screenshots/run-paused.png
metres=$(screen | grep -oE '"[0-9]+\.[0-9]{2} km"' | head -1 | tr -d '". km')
[ "$((10#${metres:-0}))" -ge 25 ] && [ "$((10#$metres))" -le 45 ] || fail "The run should be about 0.33 km, not '$metres' hundredths"
tap 'Save'
wait_for 'Today'
scroll_to 'Training today'
scroll_to 'text="Run'
adb exec-out screencap -p > screenshots/today-with-run.png
echo "::notice title=GPS::A simulated run with the screen off halfway measured 0.$((10#$metres)) km."

# The calendar of trained days: today's run is on it, and a finger can pick another day.
go_to progress
wait_for 'Days trained'
scroll_to 'Trained for'
adb exec-out screencap -p > screenshots/progress.png
tap 'Calendar: '
wait_for 'Before your diary began'
echo '::notice title=Progress::The calendar shows the run, and a tap picks another day.'

# One typed line becomes a workout, and one tap does it again. The rest bell then
# rings with the app killed, and its button saves the set without opening the app.
go_to quick
wait_for 'Too lazy to type'
sleep 2
adb shell input text 'push-ups%s2x8'
wait_for 'What I understood'
adb exec-out screencap -p > screenshots/quick-log.png
tap 'Save"'
sleep 2
go_to train
scroll_to 'Do it again: Push-up'
adb shell input swipe 500 1500 500 1100 400
sleep 1
tap 'Do it again: Push-up'
wait_for 'Same as last time'
tap 'Push-up'
wait_for 'Save set'
tap 'Save set'
sleep 4
adb exec-out screencap -p > screenshots/rest-clock.png
adb shell input keyevent HOME
sleep 1
adb shell am kill "$APP"
sleep 85
adb shell cmd statusbar expand-notifications
wait_for 'Rest is over'
adb exec-out screencap -p > screenshots/rest-bell.png
tap 'Did it'
wait_for 'That was the last set'
adb exec-out screencap -p > screenshots/rest-bell-last.png
adb shell cmd statusbar collapse
echo '::notice title=Rest bell::It rang with the app killed, and its button saved the set.'

# The voice and the clock of a routine. A moving clock can't be read, so this only looks for a crash.
go_to follow/desk
wait_for 'Put the phone where'
tap 'Play"'
sleep 6
adb exec-out screencap -p > screenshots/follow.png
adb shell pidof "$APP" > /dev/null || fail 'The app stopped while playing a routine'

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
# The hourly refresh must wait for the phone to be awake. A waking alarm says walarm.
adb shell dumpsys alarm | grep -A4 "Alarm{.*$APP" > alarms.txt
grep -qF '*alarm*:android.appwidget.action.APPWIDGET_UPDATE' alarms.txt || fail 'The widget has no hourly refresh'
if grep -qF '*walarm*:android.appwidget' alarms.txt; then fail 'The widget wakes a sleeping phone'; fi
adb shell am kill "$APP"
tap 'Slept 7 hours'
# One run in 16 lost this tap, and nobody knows yet where. A person taps again, and
# that has to work. The log of the lost one is kept, to find the cause.
sleep 20
if ! screen | grep -qF '3 of 4 done'; then
  echo '::warning title=Lost tap::The first tap on the widget did nothing. The Android log is in this step.'
  android_log
  adb exec-out screencap -p > screenshots/widget-lost-tap.png
  tap 'Slept 7 hours'
fi
# The weight is already in, from the scale. A tap on its name goes back to it.
wait_for '3 of 4 done'
adb shell am kill "$APP"
tap 'Weight, done'
wait_for 'Fix it'
adb exec-out screencap -p > screenshots/widget-weight.png
adb shell am kill "$APP"
tap 'Fix it'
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
# It can sit half under the edge of the screen.
adb shell input swipe 500 1500 500 1100 400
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
# Android first unpacks the file and then opens its question. In between, our own
# screen can be in front for a moment. A tap on our Update button then lands next
# to the question and closes it, so only Android's own button will do.
for _ in $(seq 30); do
  screen | grep -oE '<node [^>]*>' | grep -F packageinstaller | grep -qE '(text|content-desc)="[^"]*Update' && break
  sleep 1
done
sleep 1
adb exec-out screencap -p > screenshots/android-asks.png
tap 'Update' packageinstaller
for _ in $(seq 30); do [ "$(installed)" -gt "$before" ] && break; sleep 2; done
[ "$(installed)" -gt "$before" ] || fail "Still on build $before"
# Only the small patch was downloaded, and the phone made the install file from it.
grep -q "GET .*/from-$before.patch .* 200" server.log || fail 'The patch was not used'
if grep -q 'GET .*mouscless.apk' server.log; then fail 'The whole app was downloaded too'; fi
echo "::notice title=Small update::$(stat -c %s "server/releases/download/build-$(installed)/from-$before.patch") bytes instead of $(stat -c %s "server/releases/download/build-$(installed)/mouscless.apk")."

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

# The same build with a new signing key, signed the way releases are. Android has to accept
# it and keep the diary, and after that refuse the old key.
adb install -r new-key.apk || fail 'The new signing key was refused'
go_to food
wait_for 'Almonds'
go_to body
wait_for 'text="80'
adb exec-out screencap -p > screenshots/after-new-key.png
old=$(adb install -r "server/releases/download/build-$(installed)/mouscless.apk" 2>&1) && fail 'The old signing key still works'
grep -q 'INSTALL_FAILED_UPDATE_INCOMPATIBLE' <<< "$old" || fail "The old key was refused for another reason: $old"
echo '::notice title=Signing key::A build with a new key was installed over the old one and the diary stayed. After that the old key was refused.'

# Work hours and a reminder. Last, because they move the start of the diary day.
check_noon
go_to work-hours
wait_for 'When do you work?'
tap 'Start'
adb shell input text 0900
tap 'End'
adb shell input text 1700
sleep 1
tap 'Save'
wait_for 'Your work hours'
go_to sleep
wait_for 'Your next sleep'
adb exec-out screencap -p > screenshots/sleep.png
scroll_to 'Drill sergeant'
# It can sit half under the edge of the screen.
adb shell input swipe 500 1500 500 1100 400
sleep 1
tap 'Drill sergeant'
sleep 5
adb exec-out screencap -p > screenshots/reminders.png
adb shell dumpsys alarm | grep -q "NOTIFICATION_EVENT" || fail 'No reminder was planned'

# The phone is lost. First two files go outside the app. The simulated phone has no
# Google Drive, so they go to Downloads, through the same screen of Android. Then all
# of the app's data is wiped, like on a new phone, and the backup has to bring it back.
save_file() {
  tap "$1"
  wait_for 'com.google.android.documentsui'
  wait_for "$2"
  sleep 2
  adb exec-out screencap -p > "screenshots/$3"
  if screen | grep -qF 'text="SAVE"'; then tap 'SAVE"'; else tap 'Save"'; fi
}
go_to backup
wait_for 'Automatic backup'
adb exec-out screencap -p > screenshots/backup.png
save_file 'Choose the place' 'mouscless-backup' backup-android-asks.png
wait_for 'Saved: Today'
wait_for 'it goes down with the phone'
scroll_to 'Make the spreadsheet'
adb shell input swipe 500 1500 500 1100 400
sleep 1
save_file 'Make the spreadsheet' 'mouscless-numbers' numbers-android-asks.png
for _ in $(seq 20); do [ "$(screen | grep -oF 'Saved: Today' | wc -l)" -ge 2 ] && break; sleep 1; done
adb exec-out screencap -p > screenshots/backup-saved.png
adb pull /sdcard/Download/mouscless-backup.json.gz . > /dev/null || fail 'The backup is not in Downloads'
adb pull /sdcard/Download/mouscless-numbers.xlsx . > /dev/null || fail 'The spreadsheet is not in Downloads'
zcat mouscless-backup.json.gz | jq -e '.tables.food_entries | length > 2' > /dev/null || fail 'The backup misses the food'
unzip -tq mouscless-numbers.xlsx || fail 'The spreadsheet is damaged'
unzip -p mouscless-numbers.xlsx 'xl/worksheets/*' | grep -qF 'Almonds' || fail 'The spreadsheet misses the food'
echo "::notice title=Backup files::The backup is $(stat -c %s mouscless-backup.json.gz) bytes, the spreadsheet $(stat -c %s mouscless-numbers.xlsx)."
adb shell pm clear "$APP" > /dev/null
open_app
wait_for 'Today is your dashboard'
scroll_to 'I have a backup'
adb shell input swipe 500 1500 500 1100 400
sleep 1
tap 'I have a backup'
wait_for 'Never lose your diary'
# With its quotes, because the how-to note above talks about this button too.
scroll_to 'content-desc="Pick my backup"'
adb shell input swipe 500 1500 500 1100 400
sleep 1
tap 'Pick my backup"'
wait_for 'text="mouscless-backup.json.gz"'
adb exec-out screencap -p > screenshots/pick-backup.png
# The name under the picture. The picture itself would only preview the file.
tap 'mouscless-backup.json.gz"'
scroll_to 'Replace all'
adb shell input swipe 500 1500 500 1200 400
sleep 1
adb exec-out screencap -p > screenshots/restore-asks.png
tap 'Replace all'
scroll_to 'Your diary is back'
adb exec-out screencap -p > screenshots/restored.png
# The hidden notes are hidden again, and the app goes on with the same file.
if screen | grep -qF 'Got it'; then fail 'The backup forgot which notes were hidden'; fi
for _ in 1 2 3; do adb shell input swipe 500 700 500 1700 300; done
wait_for 'Saved: Today'
tap 'Save now'
sleep 8
if screen | grep -qE 'did not work|Choose the place again'; then fail 'The restored app can not save to the same file'; fi
wait_for 'Saved: Today'
go_to food
wait_for 'Almonds'
go_to body
wait_for 'text="80'
adb exec-out screencap -p > screenshots/after-restore.png
echo '::notice title=Lost phone::All data of the app was wiped, and the backup brought the food and the weight back.'

adb shell pidof "$APP" > /dev/null || fail 'The app stopped after the update'
echo "::notice title=Opened and updated on Android::A food was saved, the app updated itself from build $before to $(installed), and the food was still there."
