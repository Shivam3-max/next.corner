#!/bin/bash
# Opens both apps on the live site and takes a picture of each.
mkdir -p shots
adb shell settings put secure show_ime_with_hard_keyboard 1
for v in shopper partner; do
  id=in.nextcorner.$([ $v = shopper ] && echo shop || echo partner)
  adb install -r apk/nextcorner-$v-test.apk
  adb logcat -c; adb shell monkey -p $id -c android.intent.category.LAUNCHER 1; sleep 30
  adb exec-out screencap -p > shots/$v-1-open.png
  adb shell input tap 540 1050; sleep 3; adb exec-out screencap -p > shots/$v-2-typing.png
  adb shell pidof $id || { echo "$v closed by itself"; adb logcat -d -b crash | tail -60; exit 1; }
  adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime" | tail -20
  adb shell svc wifi disable; adb shell svc data disable; adb shell am force-stop $id; adb shell monkey -p $id -c android.intent.category.LAUNCHER 1; sleep 12
  adb exec-out screencap -p > shots/$v-3-offline.png
  adb shell svc wifi enable; adb shell svc data enable; sleep 8
done
