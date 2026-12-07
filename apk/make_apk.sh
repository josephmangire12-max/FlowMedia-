#!/bin/sh
# Builds a debug APK. Needs: Node 18+, Java 17, Android SDK (Android Studio). Untested by the author.
set -e
cd "$(dirname "$0")"
[ -f config.apk.js ] || { echo "config.apk.js missing"; exit 1; }
grep -q YOUR-DOMAIN config.apk.js && { echo "Edit config.apk.js: replace YOUR-DOMAIN with your server first."; exit 1; }
mkdir -p www
cp ../index.html www/index.html
cp config.apk.js www/config.js
[ -f package.json ] || npm init -y >/dev/null
npm install @capacitor/core @capacitor/cli @capacitor/android
[ -d android ] || npx cap add android
npx cap sync android
python3 add_permissions.py
cd android && ./gradlew assembleDebug
echo
echo "APK: apk/android/app/build/outputs/apk/debug/app-debug.apk"
