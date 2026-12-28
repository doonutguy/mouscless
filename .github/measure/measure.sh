#!/usr/bin/env bash
# Measures how heavy the app is on the running simulated phone: work for the
# processor, memory, writes to storage and wake-ups. Not battery: only a real
# phone has one. Good for comparing two versions on the same machine.
# Usage: measure.sh <name> <apk> <diary>, with results in results/<name>.txt
set -uo pipefail
name=$1 apk=$2 diary=$3
APP=com.doonutguy.mouscless
DATA=/data/data/$APP/files/SQLite
mkdir -p results
out=results/$name.txt
: > "$out"
note() { echo "$1=$2" | tee -a "$out"; }
pid() { adb shell pidof "$APP" | tr -d '\r'; }
# Processor time so far, in milliseconds. One tick is 10 ms.
cpu() { adb shell cat "/proc/$1/stat" 2>/dev/null | awk '{ print ($14 + $15) * 10 }'; }
written() { adb shell cat "/proc/$1/io" 2>/dev/null | awk '/^write_bytes/ { print int($2 / 1024) }'; }
go_to() { adb shell am start -a android.intent.action.VIEW -d "mouscless://$1" "$APP" > /dev/null; }
middle() { sort -n | awk '{ a[NR] = $1 } END { print a[int((NR + 1) / 2)] }'; }
screen() { adb exec-out uiautomator dump /dev/tty 2>/dev/null; }
# What runs in the next so many seconds costs this much.
over() {
  p=$(pid) before=$(cpu "$p") wrote=$(written "$p")
  "${@:3}"
  note "$1_cpu_ms" $(($(cpu "$p") - before))
  note "$1_written_kb" $(($(written "$p") - wrote))
  note "$1_seconds" "$2"
}

adb root > /dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
adb shell am force-stop "$APP"
# The second version is installed over the first one, like on a real phone.
adb install -r "$apk" > /dev/null || exit 1
note apk_bytes "$(stat -c %s "$apk")"
adb shell settings put system screen_off_timeout 1800000
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant "$APP" "android.permission.$p"; done
adb shell ls "$DATA/mouscless.db" > /dev/null 2>&1 || { adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep 15; }
adb shell am force-stop "$APP"
# Written into the file that is there, so that it still belongs to the app.
adb push "$diary" /data/local/tmp/diary.db > /dev/null
adb shell "rm -f $DATA/mouscless.db-*; cat /data/local/tmp/diary.db > $DATA/mouscless.db"
adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep 15
screen | grep -qF 'Something broke' && { echo "::error::$name could not open the diary"; exit 1; }

# Opening the app, eight times.
: > starts; : > startcpu
for _ in $(seq 8); do
  adb shell am force-stop "$APP"; sleep 2
  adb shell am start -W -n "$APP/.MainActivity" | awk '/TotalTime/ { print $2 }' | tr -d '\r' >> starts
  sleep 12
  cpu "$(pid)" >> startcpu
done
note start_first_picture_ms "$(middle < starts)"
note start_cpu_ms "$(middle < startcpu)"
note memory_kb "$(adb shell dumpsys meminfo "$APP" | awk '/TOTAL PSS/ { print $3 }')"
over today_open 30 sleep 30

# Scrolling Today up and down.
adb shell dumpsys gfxinfo "$APP" reset > /dev/null
for _ in $(seq 6); do adb shell input swipe 500 1700 500 500 250; done
for _ in $(seq 6); do adb shell input swipe 500 500 500 1700 250; done
sleep 1
adb shell dumpsys gfxinfo "$APP" > gfx.txt
note scroll_janky "$(awk -F': ' '/^Janky frames:/ { print $2 }' gfx.txt)"
note scroll_90th "$(awk -F': ' '/^90th percentile:/ { print $2 }' gfx.txt)"

# A moving drawing with another screen on top of it.
adb shell settings put global transition_animation_scale 1
go_to exercise/freestyle; sleep 5
over drawing_seen 15 sleep 15
go_to settings; sleep 5
over drawing_covered 15 sleep 15
adb shell settings put global transition_animation_scale 0

# A run: 5 minutes with the screen on, so there is a line to draw, then 2 with it off.
adb shell cmd location set-location-enabled true
step=0
move() {
  end=$((SECONDS + $1))
  while [ $SECONDS -lt $end ]; do
    step=$((step + 1))
    adb emu geo fix 2.35 "$(awk "BEGIN { printf \"%.6f\", 48.85 + $step * 0.00003 }")" 35 12 6 > /dev/null
    sleep 1
  done
}
move 3
go_to 'track?kind=run'
for _ in $(seq 30); do move 2; screen | grep -qF 'GPS is ready' && break; done
read -r wide high < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
adb shell input tap $((wide / 2)) $((high * 925 / 1000))
move 180
over run_screen_on 120 move 120
adb exec-out screencap -p > "results/$name-run.png"
adb shell input keyevent SLEEP; sleep 5
over run_screen_off 120 move 120
adb shell input keyevent WAKEUP; adb shell wm dismiss-keyguard; sleep 2
adb shell am force-stop "$APP"
# How many positions were saved in all, about one a second. Zero means the run never started.
rm -rf saved; adb pull "$DATA" saved > /dev/null
points=$(sqlite3 saved/mouscless.db 'SELECT COUNT(*) FROM track_points')
note run_points "$points"
[ "${points:-0}" -gt 0 ] || echo "::warning::$name did not record the run, so its numbers for the run mean nothing"

# The widget's refresh, with the app closed. Without a widget on the home screen
# Android has no number for it, so this measures the start of the task alone.
adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep 12
adb shell input keyevent HOME; sleep 2; adb shell am kill "$APP"; sleep 2
adb shell am broadcast -n "$APP/.widget.Daily" -a android.appwidget.action.APPWIDGET_UPDATE --eia appWidgetIds 1 > /dev/null
sleep 12
p=$(pid)
[ -n "$p" ] && note widget_refresh_cpu_ms "$(cpu "$p")"
adb shell dumpsys package "$APP" | grep -m1 versionName
