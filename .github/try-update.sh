#!/usr/bin/env bash
# Temporary: does a diary of 0.10.0 open after the update to 0.11.0, on Android itself?
set -uo pipefail
APP=com.doonutguy.mouscless
DATA=/data/data/$APP/files/SQLite
screen() { adb exec-out uiautomator dump /dev/tty 2>/dev/null; }
seen() { screen | grep -oE 'text="[^"]+"' | head -14 | tr '\n' ' ' | sed 's/%/%25/g'; }
files() { adb shell ls -laZ "$DATA" | tr -d '\r' | sed 's/%/%25/g' | awk '{ printf "%s%%0A", $0 }'; }
count() { rm -rf got; adb pull "$DATA" got > /dev/null; sqlite3 got/mouscless.db "SELECT 'schema ' || (SELECT user_version FROM pragma_user_version) || ', meals ' || (SELECT COUNT(*) FROM food_entries) || ', weights ' || (SELECT COUNT(*) FROM measurements)" 2>&1; sqlite3 got/mouscless.db 'PRAGMA journal_mode; PRAGMA integrity_check' | tr '\n' ' '; }
open() { adb shell am force-stop "$APP"; sleep 1; adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep "$1"; }
tell() { echo "::notice title=$1::version $(adb shell dumpsys package $APP | grep -m1 versionName | tr -d ' \r'), $(count)%0A$(seen)%0A$(files)"; }
adb root > /dev/null; sleep 3; adb wait-for-device
adb install old/published.apk > /dev/null || exit 1
open 15
tell '1 old, own diary'
adb shell am force-stop "$APP"
adb push diary.db /data/local/tmp/diary.db > /dev/null
adb shell "rm -f $DATA/mouscless.db-*; cat /data/local/tmp/diary.db > $DATA/mouscless.db"
open 15
tell '2 old, a full year'
adb install -r new/published.apk > /dev/null || exit 1
open 20
tell '3 updated to new'
open 12
tell '4 opened again'
# The way the measuring script did it before.
adb uninstall "$APP" > /dev/null
adb install new/published.apk > /dev/null
open 12
adb shell am force-stop "$APP"
owner=$(adb shell stat -c %u "/data/data/$APP" | tr -d '\r')
adb shell rm -f "$DATA/mouscless.db*"
adb push diary.db "$DATA/mouscless.db" > /dev/null
adb shell chown "$owner:$owner" "$DATA/mouscless.db"
adb shell restorecon -R "$DATA"
open 12
tell '5 the old way of the script'
