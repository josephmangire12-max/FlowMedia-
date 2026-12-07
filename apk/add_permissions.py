#!/usr/bin/env python3
"""Adds camera / microphone permissions to the Capacitor Android project (run after `npx cap add android`)."""
import sys
p = "android/app/src/main/AndroidManifest.xml"
x = open(p, encoding="utf-8").read()
want = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.CAMERA" />',
    '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '<uses-feature android:name="android.hardware.camera" android:required="false" />',
]
add = [w for w in want if w.split('"')[1] not in x]
if not add:
    print("permissions already present"); sys.exit(0)
x = x.replace("</manifest>", "    " + "\n    ".join(add) + "\n</manifest>")
open(p, "w", encoding="utf-8").write(x)
print("added:", len(add), "lines")
