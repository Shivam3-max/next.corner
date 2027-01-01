#!/bin/bash
# Opens both apps on the live site, takes pictures, and keeps the phone's log so a crash can be explained.
mkdir -p shots; bad=0
adb shell settings put secure show_ime_with_hard_keyboard 1
# A slow cloud emulator often shows "Pixel Launcher isn't responding" on top of everything.
adb shell settings put global hide_error_dialogs 1
adb shell pm disable-user --user 0 com.google.android.apps.nexuslauncher
sleep 20
for v in shopper partner; do
  id=in.nextcorner.$([ $v = shopper ] && echo shop || echo partner)
  adb install -r apk/nextcorner-$v-test.apk
  act=$(adb shell cmd package resolve-activity --brief $id | tail -1 | tr -d '\r')
  adb logcat -c; adb shell am start -W -n "$act"; sleep 30
  adb exec-out screencap -p > shots/$v-1-open.png
  adb shell input tap 480 940; sleep 5; adb exec-out screencap -p > shots/$v-2-typing.png
  adb logcat -d > shots/$v-log.txt
  if ! adb shell pidof $id; then echo "::error::$v closed by itself"; grep -E "AndroidRuntime|FATAL|ReactNativeJS|DEBUG  " shots/$v-log.txt | tail -60; bad=1; continue; fi
  grep -E "ReactNativeJS|AndroidRuntime" shots/$v-log.txt | tail -20
  adb shell svc wifi disable; adb shell svc data disable; adb shell am force-stop $id; adb shell am start -W -n "$act"; sleep 12
  adb exec-out screencap -p > shots/$v-3-offline.png
  adb shell svc wifi enable; adb shell svc data enable; sleep 8
done
exit $bad
