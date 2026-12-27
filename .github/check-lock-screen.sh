#!/usr/bin/env bash
# Checks that a run being recorded shows on the lock screen. The phone needs a PIN
# and must have just woken up.
# The clock on it never stands still, so Android can't say what is on the screen.
# This reads the picture instead, with tesseract.
set -uo pipefail
adb shell dumpsys window | grep -qE 'isKeyguardShowing=true|mDreamingLockscreen=true' ||
  { echo '::error::The phone is not locked'; exit 1; }
adb exec-out screencap -p > screenshots/run-lock-screen.png
adb shell dumpsys notification --noredact | grep -A60 'channel=run-display' | grep -E 'android.(title|text)=' | head -2
seen=$(tesseract screenshots/run-lock-screen.png - --psm 11 2>/dev/null | grep . | tr '\n' '|')
echo "::notice title=Lock screen::$seen"
for word in 'avg' 'max' 'time' '[0-9]\.[0-9]'; do
  grep -qiE "$word" <<< "$seen" || { echo "::error::No $word on the lock screen"; exit 1; }
done
