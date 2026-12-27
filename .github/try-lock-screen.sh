#!/usr/bin/env bash
# Temporary: only the lock screen of a run, with a PIN like on a real phone.
set -uo pipefail
APP=com.doonutguy.mouscless
mkdir -p screenshots
adb install mouscless.apk > /dev/null || exit 1
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant "$APP" "android.permission.$p"; done
adb shell cmd location set-location-enabled true
adb shell locksettings set-pin 1234
adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep 15
step=0
move() {
  for _ in $(seq "$1"); do
    step=$((step + 1))
    adb emu geo fix 2.35 "$(awk "BEGIN { print 48.85 + $step * 0.00005 }")" 35 12 10 > /dev/null
    sleep 1
  done
}
move 3
adb shell am start -a android.intent.action.VIEW -d 'mouscless://track?kind=run' "$APP" > /dev/null
screen() { adb exec-out uiautomator dump /dev/tty 2>/dev/null; }
for _ in $(seq 40); do move 2; screen | grep -qF 'GPS is ready' && break; done
read -r wide high < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
adb shell input tap $((wide / 2)) $((high * 925 / 1000))
move 30
adb shell input keyevent SLEEP
move 30
adb shell input keyevent WAKEUP
sleep 2
bash .github/check-lock-screen.sh; result=$?
adb shell wm dismiss-keyguard
sleep 2
adb shell input text 1234
adb shell input keyevent ENTER
sleep 2
adb shell locksettings clear --old 1234
adb exec-out screencap -p > screenshots/open.png
adb shell input tap $((wide / 2)) $((high * 925 / 1000))
sleep 4
screen | grep -qF 'How hard was it?' || { echo '::error::Not paused after unlocking'; result=1; }
adb shell cmd notification list | grep -q "$APP|4817" && { echo '::error::Still on the lock screen after the pause'; result=1; }
adb exec-out screencap -p > screenshots/light.png
adb shell cmd notification list
adb logcat -d -v time | grep -E "$APP|AndroidRuntime|NotificationService|RemoteViews" | tail -80 | cut -c1-300
say() { sed 's/%/%25/g' | awk '{ printf "%s%%0A", $0 }'; }
echo "::notice title=crash::$(adb logcat -d -b crash | tail -25 | cut -c1-200 | say)"
echo "::notice title=active::$(adb shell cmd notification list | say)$(adb logcat -d | grep -iE 'foreground|RunDisplay|channel' | grep -i mouscless | tail -12 | cut -c1-200 | say)"
exit $result
